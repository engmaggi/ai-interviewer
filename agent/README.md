# Orbit voice agent

Python LiveKit agent that runs the spoken follow-up interview after a coding exercise.
Uses Groq for speech-to-text (Whisper), the LLM, and text-to-speech (Orpheus), plus
Silero VAD locally.

```bash
cd agent
python -m venv .venv
.venv\Scripts\activate        # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env.local  # then fill in LiveKit + GROQ_API_KEY
python agent.py dev
```

Then run the frontend and open `/assessments/playground`, submit the solution, and the
agent joins the room and starts asking questions.

The frontend passes the question and the submitted code to the agent in the
participant metadata of the LiveKit token (`frontend/src/app/livekit/token/route.ts`).
The agent publishes `orbit.turn`, `orbit.total` and `orbit.done` as participant
attributes so the panel can show progress.

The Silero VAD model ships inside the `livekit-plugins-silero` package, so there is
nothing to download.

## Deploy to LiveKit Cloud

The agent runs on LiveKit Cloud (the same project as `LIVEKIT_URL`), not on Render:
it is a long-running worker with no inbound HTTP, which Render's free tier puts to sleep.

```bash
# once: install the LiveKit CLI (lk), then
lk cloud auth                                   # pick the Orbit project
cd agent
lk agent create --secrets-file .env.agent       # registers + builds + deploys, writes livekit.toml
```

- `.env.agent` (git-ignored) holds only `GROQ_API_KEY` and any `ORBIT_*` overrides.
  Never put `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` in it:
  LiveKit Cloud injects them.
- Commit the generated `livekit.toml`; later releases are `lk agent deploy`.
- Change a secret: `lk agent update-secrets --secrets-file .env.agent`.
- The image is built from `Dockerfile` (runs `python agent.py start`).
- Stop any local `python agent.py dev` on the same project, or LiveKit may send
  interviews to it instead of the deployed agent.
- On the free Build plan an idle agent shuts down and takes 10-20 s to start for
  the next interview; the voice screen waits 30 s before saying it hasn't joined.
