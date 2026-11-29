# Orbit voice interviewer for LiveKit Cloud (`lk agent create` / `lk agent deploy`).
# Based on LiveKit's Python agent template.
ARG PYTHON_VERSION=3.13
FROM python:${PYTHON_VERSION}-slim

# Logs straight to stdout, so they show up in LiveKit Cloud.
ENV PYTHONUNBUFFERED=1

# Run as a non-root user.
ARG UID=10001
RUN adduser --disabled-password --gecos "" --home "/home/appuser" \
    --shell "/sbin/nologin" --uid "${UID}" appuser

# Build tools for any dependency without a prebuilt wheel.
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc g++ python3-dev \
    && rm -rf /var/lib/apt/lists/*

USER appuser
WORKDIR /home/appuser
RUN mkdir -p /home/appuser/.cache

# Dependencies first, so code changes reuse this layer.
COPY --chown=appuser requirements.txt .
RUN python -m pip install --user --no-cache-dir -r requirements.txt

COPY --chown=appuser agent.py .

# No `agent.py download-files` step: agent.py exits when LIVEKIT_* are missing,
# and LiveKit Cloud only injects them at runtime. The Silero VAD model ships
# inside the silero plugin package, so nothing needs downloading.

# Production mode (dev mode is for local runs). LiveKit Cloud injects
# LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET; GROQ_API_KEY is a secret.
CMD ["python", "agent.py", "start"]
