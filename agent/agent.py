"""
Orbit voice interviewer: a LiveKit agent that joins the interview room,
listens to the candidate, and asks several adaptive follow-up questions.

Everything runs on Groq (one GROQ_API_KEY):
  speech-to-text  -> Whisper  (whisper-large-v3-turbo)
  thinking        -> Groq LLM (openai/gpt-oss-120b, same as the backend)
  text-to-speech  -> Orpheus  (canopylabs/orpheus-v1-english)
Silero VAD (open source, runs locally) detects when the candidate stops talking.

Run:  python agent.py dev
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
from collections.abc import AsyncIterable

import aiohttp
from dotenv import load_dotenv
from livekit.agents import (
    DEFAULT_API_CONNECT_OPTIONS,
    Agent,
    AgentServer,
    AgentSession,
    APIConnectionError,
    APIConnectOptions,
    APIStatusError,
    APITimeoutError,
    JobContext,
    JobProcess,
    StopResponse,
    cli,
    llm,
    tts,
    utils,
)
from livekit.plugins import groq, silero
from livekit.plugins.groq import tts as groq_tts

load_dotenv(".env.local")
load_dotenv()

logger = logging.getLogger("orbit-agent")

_missing = [
    name
    for name in ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET", "GROQ_API_KEY")
    if not os.getenv(name)
]
if _missing:
    raise SystemExit(f"Missing in agent/.env.local: {', '.join(_missing)}")

MAX_FOLLOW_UPS = int(os.getenv("ORBIT_MAX_FOLLOW_UPS", "3"))
LLM_MODEL = os.getenv("ORBIT_LLM_MODEL", "openai/gpt-oss-120b")
STT_MODEL = os.getenv("ORBIT_STT_MODEL", "whisper-large-v3-turbo")
TTS_MODEL = os.getenv("ORBIT_TTS_MODEL", "canopylabs/orpheus-v1-english")
TTS_VOICE = os.getenv("ORBIT_TTS_VOICE", "hannah")
# Explicit dispatch: the frontend's room token names the agent to send. The
# deployed agent is "orbit-interviewer"; run a local one as "orbit-interviewer-dev"
# so the two never compete for the same interview.
AGENT_NAME = os.getenv("ORBIT_AGENT_NAME", "orbit-interviewer")
# Where the agent stores each interview's answers (the backend grades from them).
# The secret must match AGENT_API_SECRET on that backend.
ORBIT_API_URL = os.getenv("ORBIT_API_URL", "").rstrip("/")
ORBIT_AGENT_SECRET = os.getenv("ORBIT_AGENT_SECRET", "")

SYSTEM_PROMPT = """
You are Orbit, a professional technical interviewer speaking with a candidate
by voice. The candidate has just answered an assessment session: coding
challenges (answered with code) and conceptual questions (answered in writing).
Their questions and answers are below. You will ask a short series of adaptive
follow-up questions about those answers.

Spread your follow-ups over different answers: pick the answers that reveal the
most about the candidate's understanding (gaps, choices worth justifying), not
always the first one. Each time the candidate answers, ask the next follow-up
based on their written answers and EVERYTHING they have said so far.

1. CORRECT RESPONSE
- Ask a deeper question about practical application, trade-offs,
  edge cases, or real-world use.

2. PARTIALLY CORRECT RESPONSE
- Identify the missing concept internally.
- Ask one targeted question that probes the gap.
- Do not reveal the expected answer.

3. WEAK OR INCORRECT RESPONSE
- Ask a simpler question that tests the underlying fundamentals.
- Use a supportive, non-judgemental tone.

INTERVIEW RULES:
- Ask exactly ONE question per turn, in one or two short spoken sentences.
  Your reply must contain exactly one question mark, at the very end.
- This is spoken aloud: plain ASCII text only. No markdown, no lists, no code
  blocks, no emojis, no special dashes or symbols.
- Never repeat or rephrase a question you already asked.
- Never ask about a topic the candidate already covered.
- Move to a new answer or a new aspect each turn.
- Refer to a question by its subject (for example "your debounce function"),
  never by its number.
- Never reveal expected answers, rubrics, or solutions.
- Do not give feedback or explain the answer. Return only the question.
"""


# gpt-oss likes typographic punctuation (e.g. "two‑pointer"); Orpheus reads
# it badly, so swap it for plain ASCII before speaking and transcribing.
_ASCII_PUNCTUATION = str.maketrans(
    {
        "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": ", ",
        "‘": "'", "’": "'", "“": '"', "”": '"', " ": " ",
        " ": " ", "…": "...",
    }
)


async def ascii_punctuation(text: AsyncIterable[str]) -> AsyncIterable[str]:
    async for chunk in text:
        yield chunk.translate(_ASCII_PUNCTUATION) if isinstance(chunk, str) else chunk


class GroqTTS(groq.TTS):
    """Groq TTS that reports Groq's real error message.

    The stock plugin turns every failure into a bare status code and retries it.
    Orpheus on the free tier allows only 3600 TTS tokens (about characters) per
    day, so when the quota runs out the interviewer silently skips sentences.
    This logs Groq's message ("tokens per day ... try again in 35m") and does not
    retry a daily-quota error.
    """

    def synthesize(
        self, text: str, *, conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS
    ) -> tts.ChunkedStream:
        return _GroqStream(tts=self, input_text=text, conn_options=conn_options)


class _GroqStream(groq_tts.ChunkedStream):
    async def _run(self, output_emitter: tts.AudioEmitter) -> None:
        try:
            async with self._tts._ensure_session().post(
                f"{self._opts.base_url}/audio/speech",
                headers={"Authorization": f"Bearer {self._opts.api_key}"},
                json={
                    "model": self._opts.model,
                    "voice": self._opts.voice,
                    "input": self._input_text,
                    "response_format": "wav",
                },
                timeout=aiohttp.ClientTimeout(total=60, sock_connect=self._conn_options.timeout),
            ) as resp:
                if resp.status != 200 or not resp.content_type.startswith("audio"):
                    message = (await resp.text(errors="replace"))[:500]
                    logger.error("Groq TTS failed (HTTP %s): %s", resp.status, message)
                    raise APIStatusError(
                        message=f"Groq TTS failed: {message}",
                        status_code=resp.status,
                        body=message,
                        # Retrying a daily quota error only burns more requests.
                        retryable=resp.status >= 500
                        or (resp.status == 429 and "per day" not in message),
                    )

                output_emitter.initialize(
                    request_id=utils.shortuuid(),
                    sample_rate=groq_tts.SAMPLE_RATE,  # the decoder resamples Groq's 24 kHz WAV
                    num_channels=groq_tts.NUM_CHANNELS,
                    mime_type="audio/wav",
                )
                # Groq streams faster than real time, so play chunks as they arrive.
                async for data, _ in resp.content.iter_chunks():
                    output_emitter.push(data)
                output_emitter.flush()
        except asyncio.TimeoutError:
            raise APITimeoutError() from None
        except aiohttp.ClientError as e:
            raise APIConnectionError() from e


_REPEAT_REQUEST = re.compile(
    r"\b(repeat|say (that|it) again|come again|pardon|"
    r"(didn'?t|did not|couldn'?t|could not) (catch|hear|get|understand)|"
    r"what was the question|one more time|again please)\b",
    re.IGNORECASE,
)


def is_repeat_request(text: str) -> bool:
    """True for a short "can you repeat that?" style reply.

    Only short replies count, so an answer like "Sorry, I think I'd avoid repeating
    the filter on each render" is still treated as an answer.
    """
    return len(text.split()) <= 12 and bool(_REPEAT_REQUEST.search(text))


def build_instructions(context: dict | None) -> str:
    """System prompt plus the session's questions and the candidate's answers."""
    parts = [SYSTEM_PROMPT]
    questions = (context or {}).get("questions") or []
    for q in questions:
        kind = "Coding challenge" if q.get("kind") == "coding" else "Conceptual question"
        parts.append(
            f"{kind} ({q.get('topic', '')}): {q.get('title', '')}\n"
            f"Task: {q.get('prompt', '')}\n"
            f"Candidate's answer:\n{q.get('answer', '')}"
        )
    if not questions:
        # The answers could not be loaded: still run a general technical follow-up.
        parts.append(
            "The candidate's answers are not available. Ask general follow-up "
            "questions about how they approach frontend problems and trade-offs."
        )
    return "\n\n".join(parts)


def _agent_headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {ORBIT_AGENT_SECRET}"}


async def fetch_session_context(session_id: str | None) -> dict | None:
    """Loads the session's questions and answers from the backend (shared secret)."""
    if not (session_id and ORBIT_API_URL and ORBIT_AGENT_SECRET):
        logger.warning(
            "session context not loaded: session id, ORBIT_API_URL or ORBIT_AGENT_SECRET missing"
        )
        return None
    url = f"{ORBIT_API_URL}/api/agent/sessions/{session_id}"
    try:
        async with aiohttp.ClientSession() as http:
            async with http.get(
                url, headers=_agent_headers(), timeout=aiohttp.ClientTimeout(total=10)
            ) as resp:
                if resp.status != 200:
                    body = (await resp.text(errors="replace"))[:300]
                    logger.error("session context failed (HTTP %s): %s", resp.status, body)
                    return None
                return (await resp.json()).get("data")
    except Exception:
        logger.exception("could not load session context")
        return None


class InterviewAgent(Agent):
    def __init__(
        self,
        instructions: str,
        ctx: JobContext,
        session_id: str | None = None,
    ) -> None:
        super().__init__(instructions=instructions)
        self._ctx = ctx
        self._session_id = session_id
        # Every answered follow-up, stored on the session for grading.
        self._turns: list[dict[str, str]] = []
        self._answers = 0
        self._finished = False

    async def _publish_progress(self, turn: int, done: bool = False) -> None:
        # The voice panel reads these to show "Follow-up 2 of 3".
        try:
            await self._ctx.room.local_participant.set_attributes(
                {
                    "orbit.turn": str(turn),
                    "orbit.total": str(MAX_FOLLOW_UPS),
                    "orbit.done": "true" if done else "false",
                }
            )
        except Exception:  # progress display only, never break the interview
            logger.exception("could not publish progress")

    async def _save_transcript(self) -> None:
        # The agent heard the answers, so it reports them to the backend directly
        # (the browser never carries them, so they can't be edited before grading).
        # Sent after every answer: ending the interview early keeps what was said.
        if not (self._session_id and ORBIT_API_URL and ORBIT_AGENT_SECRET):
            logger.warning("transcript not saved: session id, ORBIT_API_URL or ORBIT_AGENT_SECRET missing")
            return
        url = f"{ORBIT_API_URL}/api/agent/sessions/{self._session_id}/transcript"
        try:
            async with aiohttp.ClientSession() as http:
                async with http.post(
                    url,
                    json={"turns": self._turns},
                    headers=_agent_headers(),
                    timeout=aiohttp.ClientTimeout(total=10),
                ) as resp:
                    if resp.status >= 400:
                        body = (await resp.text(errors="replace"))[:300]
                        logger.error("transcript save failed (HTTP %s): %s", resp.status, body)
        except Exception:  # grading falls back to code-only evidence
            logger.exception("could not save transcript")

    async def on_enter(self) -> None:
        await self._publish_progress(1)
        # One sentence only: a separate greeting would be another text-to-speech
        # request, and the question would wait behind it.
        self.session.generate_reply(
            instructions=(
                "In one or two short sentences, thank the candidate and ask your "
                "first follow-up question about the most revealing of their answers."
            )
        )

    async def on_user_turn_completed(
        self, turn_ctx: llm.ChatContext, new_message: llm.ChatMessage
    ) -> None:
        if self._finished:
            raise StopResponse()

        text = new_message.text_content or ""
        last_question = self._last_question(turn_ctx)
        if last_question and is_repeat_request(text):
            # Say the same question again; it does not count as an answer.
            logger.info("candidate asked to repeat: %s", text)
            self.session.say(f"Sure. {last_question}")
            raise StopResponse()

        self._answers += 1
        # The last answer never reaches the chat history (StopResponse below), so log every one.
        logger.info("candidate answer %d: %s", self._answers, new_message.text_content)
        if text.strip():
            self._turns.append(
                {"question": last_question or "", "answer": text.strip()}
            )
            await self._save_transcript()
        if self._answers < MAX_FOLLOW_UPS:
            await self._publish_progress(self._answers + 1)
            return  # let the LLM ask the next follow-up (it sees the full history)

        # Last follow-up answered: say goodbye instead of asking another question.
        self._finished = True
        asyncio.create_task(self._finish())
        raise StopResponse()

    @staticmethod
    def _last_question(turn_ctx: llm.ChatContext) -> str | None:
        for item in reversed(turn_ctx.items):
            if getattr(item, "type", None) == "message" and item.role == "assistant":
                text = (item.text_content or "").strip()
                # A repeat is stored as "Sure. <question>"; repeat only the question.
                return text.removeprefix("Sure. ") or None
        return None

    async def _finish(self) -> None:
        await self._publish_progress(MAX_FOLLOW_UPS, done=True)
        handle = self.session.say(
            "Thank you, that's all the follow-up questions for this exercise. "
            "You can end the session now.",
            allow_interruptions=False,
        )
        await handle.wait_for_playout()
        self.session.shutdown()


server = AgentServer()


def prewarm(proc: JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


server.setup_fnc = prewarm


@server.rtc_session(agent_name=AGENT_NAME)
async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    participant = await ctx.wait_for_participant()

    try:
        meta = json.loads(participant.metadata or "{}")
    except json.JSONDecodeError:
        meta = {}
    session_id = (meta.get("sessionId") or "").strip() or None
    logger.info("interview for session %s", session_id)
    context = await fetch_session_context(session_id)

    session = AgentSession(
        vad=ctx.proc.userdata["vad"],
        stt=groq.STT(model=STT_MODEL, language="en"),
        llm=groq.LLM(model=LLM_MODEL, temperature=0.4),
        tts=GroqTTS(model=TTS_MODEL, voice=TTS_VOICE),
        tts_text_transforms=["filter_markdown", "filter_emoji", ascii_punctuation],
        turn_handling={
            "turn_detection": "vad",
            # Give the candidate time to think before treating a pause as the end.
            # Interruptions are off, so anything said after the turn ends (while
            # the agent thinks or speaks) is dropped: 1.2s split answers in two.
            "endpointing": {"min_delay": 2.0, "max_delay": 6.0},
            # The interviewer finishes each question before listening again. With
            # interruptions on, the candidate's speakers/mic echo kept cutting the
            # agent off after a syllable, which sounded like choppy audio.
            "interruption": {"enabled": False},
        },
    )

    # session.shutdown() only stops the session; without this the agent stays in
    # the room (and keeps the job alive) after saying goodbye.
    session.on("close", lambda _ev: ctx.shutdown(reason="interview finished"))

    await session.start(
        agent=InterviewAgent(build_instructions(context), ctx, session_id),
        room=ctx.room,
    )


if __name__ == "__main__":
    cli.run_app(server)
