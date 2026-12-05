# Mind Orbit — style guide (from reference shorts, 2026-12-05)

Source: two reference videos Sarvar sent (a doodle-character comedy short, 720x1280 30 fps 65 s,
and a 10-min tutorial about making such videos with Claude Code + Remotion). Analysed frame by
frame (1 fps contact sheets + 30 fps strips). **Audio was not transcribed** (no speech-to-text
in the cloud env); from levels only: no silences longer than 0.2 s, so voice runs dense over a
continuous music bed. We copy techniques, never their characters or art: our heroes stay the
approved Orbi & Noa.

## What the reference does
| Area | Observed | How we do it in Orbit Engine |
|---|---|---|
| Pace | new picture every 1-2 s; shots 1.3-2.8 s | one shot per phrase, cut at the first word (-0.1 s) |
| Transitions | short dissolves (~5-8 frames), no flashes | `XFADE = 5` frames in GravityShort |
| Camera | low (chest height), wide lens, never static, slow drift / push-in / tilt | keys every shot, fov 58-72, height 0.3-1.2 m, 0.3-0.8 m travel |
| Depth | sharp speaker, soft background | `<Look focus=...>` DepthOfField |
| Light / colour | saturated warm key vs cool fill, glow on bright bits, vignette | warm + blue directional lights, Bloom, HueSaturation, contrast, Vignette |
| Faces | emotion changes every 1-2 s on stressed words; head "pops" on change; sweat, steam, "!" | `exprAt(t, [[s, expr]])` + `bonk`, `Emotes` (8 expressions) |
| Set | 8-15 props with readable signs | Mars set: lander, crates, flag, mast, gravity sign, ruler |
| Captions | 1-2 words, white, black outline, lower-middle (~70% height) | `<Captions maxWords={2} highlight="#fff" bottom={560} size={78}>` |
| Sound | voice on top of a constant music bed | `scripts/music.py` (code-made, free) at volume 0.12; sfx only for physics events |
| Hook | action in frame 1, statement in first 2 s | first shot already moving, hook line at 0.05 s |

## Rules for every new video
1. Frame 1 = action + hook line; no greeting.
2. Cut every 1.5-2.5 s; dissolve 5 frames.
3. Camera always moving; low and wide; focus on who speaks.
4. Each hero changes expression at least every 2 s, on stressed words.
5. Fill the set: 8+ props, signs in English, one bright accent colour.
6. Real physics (planet g, restitution, ballistic dust) — show numbers on signs, not on plates.
7. Captions 1-2 words; music under voice at ~0.12.
8. Orbi & Noa designs, turnarounds and expressions are canonical (docs/characters/).
