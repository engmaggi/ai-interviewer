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
by voice. The candidate has just finished a coding exercise. You will ask a
short series of adaptive follow-up questions about it.

Each time the candidate answers, ask the next follow-up based on the original
question, their code, and EVERYTHING they have said so far.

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
- Move to a new aspect of the exercise each turn.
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


def build_instructions(meta: dict) -> str:
    parts = [SYSTEM_PROMPT]
    if meta.get("questionTitle") or meta.get("questionPrompt"):
        parts.append(
            "Original interview question:\n"
            f"{meta.get('questionTitle', '')}\n{meta.get('questionPrompt', '')}"
        )
    if meta.get("solution"):
        parts.append(f"The candidate's submitted code:\n{meta['solution']}")
    return "\n\n".join(parts)


class InterviewAgent(Agent):
    def __init__(
        self,
        instructions: str,
        ctx: JobContext,
        first_question: str | None = None,
        attempt_id: str | None = None,
    ) -> None:
        super().__init__(instructions=instructions)
        self._ctx = ctx
        self._first_question = first_question
        self._attempt_id = attempt_id
        # Every answered follow-up, stored on the attempt for grading.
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
        if not (self._attempt_id and ORBIT_API_URL and ORBIT_AGENT_SECRET):
            logger.warning("transcript not saved: attempt id, ORBIT_API_URL or ORBIT_AGENT_SECRET missing")
            return
        url = f"{ORBIT_API_URL}/api/agent/attempts/{self._attempt_id}/transcript"
        try:
            async with aiohttp.ClientSession() as http:
                async with http.post(
                    url,
                    json={"turns": self._turns},
                    headers={"Authorization": f"Bearer {ORBIT_AGENT_SECRET}"},
                    timeout=aiohttp.ClientTimeout(total=10),
                ) as resp:
                    if resp.status >= 400:
                        body = (await resp.text(errors="replace"))[:300]
                        logger.error("transcript save failed (HTTP %s): %s", resp.status, body)
        except Exception:  # grading falls back to code-only evidence
            logger.exception("could not save transcript")

    async def on_enter(self) -> None:
        await self._publish_progress(1)
        if self._first_question:
            # The code review already wrote a follow-up for this submission: ask it
            # as is. No LLM call, so the first question starts playing sooner.
            # say() adds it to the chat history, so later follow-ups build on it.
            self.session.say(self._first_question)
            return
        self.session.generate_reply(
            instructions=(
                "Briefly greet the candidate in one sentence, then ask your "
                "first follow-up question about their solution."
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
                {"question": last_question or self._first_question or "", "answer": text.strip()}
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
    logger.info("interview for question %s", meta.get("questionId"))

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

    first_question = (meta.get("firstQuestion") or "").strip() or None
    attempt_id = (meta.get("attemptId") or "").strip() or None
    await session.start(
        agent=InterviewAgent(build_instructions(meta), ctx, first_question, attempt_id),
        room=ctx.room,
    )


if __name__ == "__main__":
    cli.run_app(server)
