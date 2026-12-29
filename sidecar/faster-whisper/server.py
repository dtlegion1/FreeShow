#!/usr/bin/env python3
"""Local faster-whisper sidecar for EEDS Presenter follow mode.

Listens on ws://127.0.0.1:8765. No cloud APIs.
Audio frames are 16-bit little-endian PCM, 16 kHz, mono.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
from typing import Any

HOST = "127.0.0.1"
PORT = 8765
SAMPLE_RATE = 16000
WINDOW_SECONDS = 3.0
HOP_SECONDS = 1.5

LANGUAGE_FALLBACK = {"ht": "fr"}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="EEDS Presenter faster-whisper sidecar")
    parser.add_argument("--host", default=os.environ.get("EEDS_FOLLOW_HOST", HOST))
    parser.add_argument("--port", type=int, default=int(os.environ.get("EEDS_FOLLOW_PORT", PORT)))
    parser.add_argument("--model", default=os.environ.get("EEDS_FOLLOW_MODEL", "small"))
    parser.add_argument("--device", default=os.environ.get("EEDS_FOLLOW_DEVICE", "cpu"))
    parser.add_argument("--compute-type", default=os.environ.get("EEDS_FOLLOW_COMPUTE", "int8"))
    return parser.parse_args()


class Transcriber:
    def __init__(self, model_name: str, device: str, compute_type: str) -> None:
        self.model_name = model_name if model_name in {"tiny", "base", "small"} else "small"
        self.device = device
        self.compute_type = compute_type
        self.model = None
        self.error = ""
        self.language = "en"

    def load(self) -> None:
        try:
            from faster_whisper import WhisperModel

            self.model = WhisperModel(self.model_name, device=self.device, compute_type=self.compute_type)
            self.error = ""
        except Exception as exc:  # pragma: no cover - depends on local install
            self.model = None
            self.error = str(exc)

    def transcribe(self, pcm: bytes, language: str) -> dict[str, Any]:
        if not pcm:
            return {"type": "transcript", "text": "", "confidence": 0.0, "language": language}
        if self.model is None:
            return {"type": "error", "error": self.error or "faster-whisper is not installed"}

        import numpy as np

        audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
        requested = language or None
        try:
            segments, info = self.model.transcribe(
                audio,
                language=requested,
                beam_size=1,
                vad_filter=True,
                without_timestamps=True,
            )
            text = " ".join(segment.text.strip() for segment in segments).strip()
            confidence = float(getattr(info, "language_probability", 0.0) or 0.0)
            detected = getattr(info, "language", requested or "")
            return {
                "type": "transcript",
                "text": text,
                "confidence": round(confidence, 3),
                "language": detected,
            }
        except Exception as exc:
            fallback = LANGUAGE_FALLBACK.get(language or "")
            if fallback and fallback != language:
                result = self.transcribe(pcm, fallback)
                result["fallbackFrom"] = language
                return result
            return {"type": "error", "error": str(exc)}


async def handle_client(websocket: Any, transcriber: Transcriber) -> None:
    language = transcriber.language
    buffer = bytearray()
    window = int(SAMPLE_RATE * WINDOW_SECONDS) * 2
    hop = int(SAMPLE_RATE * HOP_SECONDS) * 2

    await websocket.send(
        json.dumps(
            {
                "type": "ready",
                "model": transcriber.model_name,
                "loaded": transcriber.model is not None,
                "error": transcriber.error,
            }
        )
    )

    async for message in websocket:
        if isinstance(message, str):
            try:
                payload = json.loads(message)
            except json.JSONDecodeError:
                continue
            kind = payload.get("type")
            if kind == "config":
                language = str(payload.get("language") or language)
                model_name = str(payload.get("model") or transcriber.model_name)
                if model_name != transcriber.model_name:
                    transcriber.model_name = model_name if model_name in {"tiny", "base", "small"} else "small"
                    transcriber.load()
                await websocket.send(json.dumps({"type": "config", "language": language, "model": transcriber.model_name, "loaded": transcriber.model is not None}))
            elif kind == "simulate":
                await websocket.send(json.dumps({"type": "transcript", "text": str(payload.get("text") or ""), "confidence": 0.99, "language": language, "simulated": True}))
            elif kind == "ping":
                await websocket.send(json.dumps({"type": "pong"}))
            continue

        buffer.extend(message)
        if len(buffer) < window:
            continue
        chunk = bytes(buffer[:window])
        del buffer[:hop]
        result = await asyncio.to_thread(transcriber.transcribe, chunk, language)
        if result.get("text") or result.get("type") == "error":
            await websocket.send(json.dumps(result))


async def main() -> None:
    args = parse_args()
    try:
        import websockets
    except ImportError:
        print("Install sidecar requirements: pip install -r requirements.txt", file=sys.stderr)
        raise

    transcriber = Transcriber(args.model, args.device, args.compute_type)
    transcriber.load()
    print(f"EEDS follow sidecar listening on ws://{args.host}:{args.port} model={transcriber.model_name} loaded={transcriber.model is not None}", flush=True)
    if transcriber.error:
        print(f"Model load warning: {transcriber.error}", flush=True)

    async with websockets.serve(lambda ws: handle_client(ws, transcriber), args.host, args.port, max_size=8_000_000):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
