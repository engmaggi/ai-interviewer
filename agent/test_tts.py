"""
Quick check that Groq text-to-speech works with your key, and shows Groq's
real error message if it does not (the LiveKit plugin hides it).
Sends exactly the same request as the agent (aiohttp, same JSON body).

Run:  python test_tts.py
On success it writes test_tts.wav next to this file.
"""

import asyncio
import os

import aiohttp
from dotenv import load_dotenv

load_dotenv(".env.local")
load_dotenv()

MODEL = os.getenv("ORBIT_TTS_MODEL", "canopylabs/orpheus-v1-english")
VOICE = os.getenv("ORBIT_TTS_VOICE", "hannah")
KEY = os.getenv("GROQ_API_KEY")


async def main() -> None:
    if not KEY:
        raise SystemExit("GROQ_API_KEY is missing in agent/.env.local")

    print(f"model={MODEL} voice={VOICE}")
    async with aiohttp.ClientSession() as session:
        async with session.post(
            "https://api.groq.com/openai/v1/audio/speech",
            headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"},
            json={
                "model": MODEL,
                "voice": VOICE,
                "input": "Hi, I'm Orbit. Can you walk me through your solution?",
                "response_format": "wav",
            },
            timeout=aiohttp.ClientTimeout(total=30),
        ) as resp:
            data = await resp.read()
            if resp.status != 200:
                print(f"FAILED: HTTP {resp.status}")
                print(data.decode(errors="replace"))
                return
            with open("test_tts.wav", "wb") as f:
                f.write(data)
            print(f"OK: wrote test_tts.wav ({len(data)} bytes). Groq TTS works.")


if __name__ == "__main__":
    asyncio.run(main())
