# Orbit Engine — 2D-in-3D cartoons from code

A free, code-only renderer for the **Mind Orbit** channel: flat, illustrated
characters (Orbi, Noa) living in a three.js 3D world, with a moving camera and
motion driven by real physics formulas. No paid APIs, no AI image/video
generation, no GPU required.

| Layer | How it's made | Where |
|---|---|---|
| Characters | Vector shapes (circles, capsules, arcs) as flat "paper cut-outs" with ink outlines + cel-shading shader | `src/characters/`, `src/engine/cutout.tsx` |
| Worlds | `Planetscape` themes MARS / EARTH / MOON (toon terrain, painted ridge layers with real parallax, sky, rocks, cut-out trees and clouds, craters, dust); `MarsOrbit` (Mars with Phobos and Deimos on real orbital periods, procedural map, atmosphere rim) | `src/worlds/` |
| Camera | Catmull-Rom spline through keyframes, quintic easing, subtle operator drift | `src/engine/camera.tsx` |
| Physics | Closed-form: `h = v²/2g`, `T = 2v/g`, projectile, damped spring, Kepler, walking speed from the Froude number `v = √(Fr·g·L)` with an inverted-pendulum walk cycle | `src/engine/physics.ts`, `src/engine/motion.ts` |
| Voice | Piper TTS, offline | `scripts/voice.py` |
| Captions | Karaoke word highlight from estimated word timings | `src/engine/overlay.tsx` |
| Sound | Wind, whoosh, thump, ambient pad synthesised with numpy; SFX placed at physics events (take-off / landing frames) | `scripts/sfx.py` |
| Render | Remotion + `@remotion/three`, CPU WebGL (SwiftShader) | `remotion.config.ts` |

Everything is a pure function of the frame number, so renders are deterministic
and Remotion can render frames in parallel.

## Setup

```bash
cd orbit-engine
npm install
pip install piper-tts numpy
mkdir -p ~/.piper/models
curl -L https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-en-us-ryan-high.tar.gz | tar xz -C ~/.piper/models
```

## Make the sample

```bash
python3 scripts/sfx.py               # procedural sound effects -> public/sfx
python3 scripts/voice.py mars_jump   # narration + timings -> voice.generated.json
npm run studio                       # live preview in the browser
npm run render:sample                # -> out/mars-jump-sample.mp4
npm run render:short                 # 9:16 Short (needs: python3 scripts/voice.py mars_jump short)
npx remotion render src/index.ts WorldsShowreel out/worlds-showreel.mp4
```

On a machine without a usable Chrome, point Remotion at one:
`REMOTION_BROWSER=/path/to/chrome-headless-shell npm run render:sample`.
With a GPU, `REMOTION_GL=angle` is much faster than the default software path.

## Make a new episode

1. Copy `src/episodes/mars_jump/` and edit `script.json` (lines of narration).
2. Run `python3 scripts/voice.py <episode>`; scene timing follows the voice
   (`at('lineId', offsetSeconds)`).
3. In the episode `.tsx`: choose a world, place characters, write camera keys,
   attach physics (`jumpAt`, `projectile`, `circularOrbit`, ...).
4. Register the composition in `src/Root.tsx`.

## Characters (canonical — see docs/characters/STYLE.md)

- `Orbi` — round explorer bot with a planetary ring, visor eye, antenna (~1 m).
- `Noa` — kid astronaut (~1.25 m).

Both take a `Pose` (arms, legs, squash/stretch, tilt, eye direction, blink,
antenna wobble, mouth). The designs and their 8-direction views are approved
and canonical: reuse them unchanged in every episode.

## Roadmap

- Saturn, giant-star and supernova worlds.
- Rigid-body "What If" simulations (Rapier, deterministic stepping).
- Painterly test look: cel-shading + Kuwahara post-process shader.

Font: Fredoka (SIL Open Font License 1.1), bundled in `public/fonts`.
