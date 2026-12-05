#!/usr/bin/env python3
"""Procedural sound design, generated from code (no samples, no licences).

Writes public/sfx/*.wav:
  mars_wind.wav   30 s seamless-ish wind bed (filtered noise, slow gusts)
  whoosh.wav      take-off swoosh (band-passed noise with a rising sweep)
  thump.wav       soft landing (decaying low sine + dust hiss)
  pad.wav         30 s calm ambient pad (detuned sines, A minor add9)
Usage: python3 scripts/sfx.py
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
rng = np.random.default_rng(7)


def save(name: str, x: np.ndarray) -> None:
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    data = (x * 32767).astype(np.int16)
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("wrote", OUT / name)


def one_pole_lowpass(x: np.ndarray, cutoff: np.ndarray | float) -> np.ndarray:
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def fade(x: np.ndarray, a: float = 0.05, b: float = 0.2) -> np.ndarray:
    n = len(x)
    env = np.ones(n)
    na, nb = int(a * SR), int(b * SR)
    env[:na] = np.linspace(0, 1, na)
    env[n - nb:] = np.linspace(1, 0, nb)
    return x * env


def wind(seconds: float = 30) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    gust = 0.55 + 0.3 * np.sin(2 * np.pi * t / 7.3) + 0.15 * np.sin(2 * np.pi * t / 2.9 + 1)
    cutoff = 250 + 500 * gust  # thin CO2 atmosphere: muffled, low wind
    y = one_pole_lowpass(noise, cutoff)
    y = one_pole_lowpass(y, 900)
    return fade(y * gust, 1.0, 1.0)


def whoosh(seconds: float = 0.7) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    env = np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 2
    cutoff = 400 + 2500 * (t / seconds)
    lp = one_pole_lowpass(rng.standard_normal(n), cutoff)
    hp = lp - one_pole_lowpass(lp, 200)
    return hp * env


def thump(seconds: float = 0.9) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = 70 * np.exp(-t * 4) + 45
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    dust = one_pole_lowpass(rng.standard_normal(n), 1800) * np.exp(-t * 6) * 0.35
    return body + dust


def pad(seconds: float = 30) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    notes = [110.0, 164.81, 220.0, 261.63, 246.94]  # A2 E3 A3 C4 B3
    y = np.zeros(n)
    for i, f in enumerate(notes):
        for det in (-0.6, 0.6):
            y += np.sin(2 * np.pi * (f + det) * t + i) * (0.6 + 0.4 * np.sin(2 * np.pi * t / (9 + i * 2.3)))
    y = one_pole_lowpass(y, 1400)
    return fade(y, 3.0, 3.0)


def braam(seconds: float = 2.2) -> np.ndarray:
    """Trailer 'braam': detuned low saws through a closing low-pass."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f in (55.0, 55.6, 82.4, 110.3):
        y += 2 * ((t * f) % 1.0) - 1
    env = np.minimum(1, t / 0.03) * np.exp(-t * 1.6)
    cutoff = 200 + 1800 * np.exp(-t * 2.5)
    return one_pole_lowpass(one_pole_lowpass(y * env, cutoff), cutoff)


def boom(seconds: float = 1.6) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = 30 + 90 * np.exp(-t * 7)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    crack = one_pole_lowpass(rng.standard_normal(n), 3000) * np.exp(-t * 18) * 0.6
    return body + crack


def riser(seconds: float = 3.0) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    k = t / seconds
    noise = one_pole_lowpass(rng.standard_normal(n), 300 + 5000 * k ** 2)
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * k ** 2) / SR) * 0.3
    return (noise + tone) * k ** 2


def pulse(seconds: float = 32, bpm: float = 96) -> np.ndarray:
    """Tense trailer bed: heartbeat kick on the beat, ticking hat on offbeats, low drone."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    beat = 60 / bpm
    y = 0.25 * np.sin(2 * np.pi * 55 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 8))
    for b in np.arange(0, seconds, beat):
        i = int(b * SR)
        m = min(n - i, int(0.35 * SR))
        tt = np.arange(m) / SR
        y[i:i + m] += np.sin(2 * np.pi * (45 + 60 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 9)
        j = int((b + beat / 2) * SR)
        if j < n:
            mm = min(n - j, int(0.05 * SR))
            y[j:j + mm] += rng.standard_normal(mm) * np.exp(-np.arange(mm) / SR * 80) * 0.15
    return fade(y, 0.5, 1.5)


if __name__ == "__main__":
    save("braam.wav", braam())
    save("boom.wav", boom())
    save("riser.wav", riser())
    save("pulse.wav", pulse())
    save("mars_wind.wav", wind())
    save("whoosh.wav", whoosh())
    save("thump.wav", thump())
    save("pad.wav", pad())
