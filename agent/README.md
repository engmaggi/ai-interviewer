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
python agent.py download-files   # one time: downloads the Silero VAD model
python agent.py dev
```

Then run the frontend and open `/assessments/playground`, submit the solution, and the
agent joins the room and starts asking questions.

The frontend passes the question and the submitted code to the agent in the
participant metadata of the LiveKit token (`frontend/src/app/livekit/token/route.ts`).
The agent publishes `orbit.turn`, `orbit.total` and `orbit.done` as participant
attributes so the panel can show progress.
