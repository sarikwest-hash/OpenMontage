#!/usr/bin/env python3
"""Free, offline narration for Orbit Engine episodes (Piper TTS).

Reads   src/episodes/<episode>/script.json
Writes  public/<episode>/voice/<line-id>.wav
        src/episodes/<episode>/voice.generated.json  (durations + estimated word timings)

Voices: Piper .onnx models in ~/.piper/models (or $PIPER_MODELS). Download, e.g.:
  curl -L https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-en-us-ryan-high.tar.gz \
    | tar xz -C ~/.piper/models
Usage:  python3 scripts/voice.py mars_jump
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(os.environ.get("PIPER_MODELS", Path.home() / ".piper" / "models"))


def wav_duration(path: Path) -> float:
    with wave.open(str(path)) as w:
        return w.getnframes() / float(w.getframerate())


def word_timings(text: str, duration: float, lead: float = 0.08, tail: float = 0.12) -> list[dict]:
    """Estimate per-word timing: time share proportional to letters, plus pauses at punctuation.

    Good enough for karaoke-style captions; swap for forced alignment later if needed.
    """
    words = text.split()
    weights = []
    for w in words:
        letters = len(re.sub(r"[^\w]", "", w)) or 1
        pause = 2.5 if re.search(r"[.!?]$", w) else 1.2 if re.search(r"[,;:]$", w) else 0.0
        weights.append((letters + 1.5, pause))
    total = sum(a + b for a, b in weights)
    span = max(0.1, duration - lead - tail)
    t = lead
    out = []
    for w, (speak, pause) in zip(words, weights):
        d = span * speak / total
        out.append({"word": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d + span * pause / total
    return out


def main() -> None:
    episode = sys.argv[1] if len(sys.argv) > 1 else "mars_jump"
    ep_dir = ROOT / "src" / "episodes" / episode
    script = json.loads((ep_dir / "script.json").read_text())
    out_dir = ROOT / "public" / episode / "voice"
    out_dir.mkdir(parents=True, exist_ok=True)

    voices = script.get("voices", {})
    default_voice = script.get("voice", "en-us-ryan-high")
    gap = float(script.get("gap_seconds", 0.4))
    t = float(script.get("start_pad_seconds", 0.6))
    lines = []
    for line in script["lines"]:
        voice = voices.get(line.get("speaker", "narrator"), default_voice)
        model = MODELS / f"{voice}.onnx"
        if not model.exists():
            sys.exit(f"Missing Piper voice {model}. See the docstring for the download command.")
        wav = out_dir / f"{line['id']}.wav"
        cmd = [sys.executable, "-m", "piper", "-m", str(model), "-f", str(wav),
               "--length-scale", str(line.get("length_scale", script.get("length_scale", 1.0)))]
        subprocess.run(cmd, input=line["text"].encode(), check=True, capture_output=True)
        dur = wav_duration(wav)
        lines.append({
            "id": line["id"],
            "speaker": line.get("speaker", "narrator"),
            "text": line["text"],
            "file": f"{episode}/voice/{line['id']}.wav",
            "start": round(t, 3),
            "duration": round(dur, 3),
            "words": word_timings(line["text"], dur),
        })
        print(f"{line['id']:>10}  {t:6.2f}s  +{dur:5.2f}s  {voice}")
        t += dur + gap

    result = {"episode": episode, "total": round(t + float(script.get("end_pad_seconds", 1.5)), 3), "lines": lines}
    (ep_dir / "voice.generated.json").write_text(json.dumps(result, indent=2))
    print(f"total {result['total']}s -> {ep_dir / 'voice.generated.json'}")


if __name__ == "__main__":
    main()
