# Orbi & Noa — canonical character model (approved 2026-12-05)

These drawings are the approved, canonical look for every Mind Orbit video.
Do not redesign or restyle them; new episodes reuse `src/characters/Orbi.tsx`
and `src/characters/Noa.tsx` as they are.

![Orbi turnaround](turnaround-orbi.png)
![Noa turnaround](turnaround-noa.png)

## Rules for new episodes

- Place characters with a `heading` (direction they face) so the engine picks
  the right drawing (front, 3/4, side, 3/4 back, back, plus mirrors) from the
  camera position. Use `view`/`flip` only for model sheets.
- Walking: `walkAt()` with the planet's `g`; walk side-on (`heading = ±π/2`
  across the screen) for the full stride.
- Palettes, proportions and part shapes stay as in the source files. Tints are
  allowed only for clearly marked variants (e.g. the blue "Earth ghost").
- Regenerate these sheets after any intentional change:
  `npx remotion still src/index.ts TurnaroundOrbi docs/characters/turnaround-orbi.png`
  `npx remotion still src/index.ts TurnaroundNoa docs/characters/turnaround-noa.png`

## Orbi
Round explorer bot, ~1 m. Cream body `#f3eee2`, teal planetary ring `#2ec4b6`,
navy visor `#1b2a4a` with one cyan eye `#8ef6ff`, orange antenna tip, feet and
belly badge `#ff8a3d`. Back: orange vented panel.

## Noa
Kid astronaut, ~1.25 m. White suit `#ecebf4`, violet accents `#7b5cff`
(visor rim, belt, gloves, chest panel), navy boots `#4b3f72`, grey backpack,
face visible through the visor. Back: violet helmet stripe, backpack.
