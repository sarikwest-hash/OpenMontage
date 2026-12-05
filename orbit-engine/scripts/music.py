#!/usr/bin/env python3
"""Free, code-made background music (no samples, no licences).

A light "curious explainer" bed: marimba-like plucks on a major pentatonic
pattern, soft bass on the root notes, brushed hi-hat noise. Deterministic.
Usage: python3 scripts/music.py <seconds> [bpm] [name]
  -> public/music/<name>.wav  (mixed quiet under the voice: volume ~0.12)
"""
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "music"


def note(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def pluck(freq: float, dur: float, bright: float = 1.0) -> np.ndarray:
    t = np.arange(int(SR * dur)) / SR
    env = np.exp(-t * 7.5) * (1 - np.exp(-t * 900))
    # marimba-ish: fundamental + 4th partial (~3.9x) that decays fast
    x = np.sin(2 * np.pi * freq * t) + 0.35 * bright * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t * 22)
    return x * env


def bass(freq: float, dur: float) -> np.ndarray:
    t = np.arange(int(SR * dur)) / SR
    env = np.minimum(1, t * 40) * np.exp(-t * 2.2)
    return (np.sin(2 * np.pi * freq * t) + 0.2 * np.sin(4 * np.pi * freq * t)) * env


def hat(dur: float, rng) -> np.ndarray:
    n = int(SR * dur)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # crude high-pass
    return x * np.exp(-np.arange(n) / SR * 60)


def main() -> None:
    seconds = float(sys.argv[1]) if len(sys.argv) > 1 else 30
    bpm = float(sys.argv[2]) if len(sys.argv) > 2 else 112
    name = sys.argv[3] if len(sys.argv) > 3 else "curious"
    rng = np.random.default_rng(7)
    beat = 60 / bpm
    n = int(SR * (seconds + 2))
    mix = np.zeros(n)

    def add(x: np.ndarray, at: float, gain: float) -> None:
        i = int(at * SR)
        if i >= n:
            return
        j = min(n, i + len(x))
        mix[i:j] += x[: j - i] * gain

    # I - vi - IV - V in C, 2 bars each chord (8th-note arpeggios from the pentatonic)
    chords = [(48, [60, 64, 67, 69, 72]), (45, [57, 60, 64, 69, 72]), (41, [60, 65, 69, 72, 74]), (43, [59, 62, 67, 71, 74])]
    pattern = [0, 2, 1, 3, 2, 4, 3, 1]
    t = 0.0
    bar = 0
    while t < seconds + 1:
        root, tones = chords[(bar // 2) % len(chords)]
        add(bass(note(root), beat * 1.9), t, 0.55)
        add(bass(note(root), beat * 1.9), t + beat * 2, 0.45)
        for k in range(8):
            idx = pattern[(k + bar) % 8]
            add(pluck(note(tones[idx]), beat * 1.5, 0.9 if k % 2 == 0 else 0.6), t + k * beat / 2, 0.32 if k % 2 == 0 else 0.22)
            add(hat(0.08, rng), t + k * beat / 2 + beat / 4, 0.05)
        t += beat * 4
        bar += 1
    mix = mix[: int(SR * seconds)]
    # fade in/out, normalise to -3 dBFS
    f = np.ones_like(mix)
    a, b = int(0.4 * SR), int(1.5 * SR)
    f[:a] = np.linspace(0, 1, a)
    f[-b:] = np.linspace(1, 0, b)
    mix *= f
    mix /= np.max(np.abs(mix)) / 0.7
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    stereo = np.stack([pcm, pcm], axis=1)
    with wave.open(str(OUT / f"{name}.wav"), "w") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())
    print("wrote", OUT / f"{name}.wav")


if __name__ == "__main__":
    main()
