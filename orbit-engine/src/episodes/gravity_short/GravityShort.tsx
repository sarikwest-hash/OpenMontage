/**
 * "Mars legs" — 21 s vertical Short, the first one made with the reference-style
 * upgrades (docs/STYLE_GUIDE.md):
 *  - a new picture every ~1.5-2 s, short dissolves between shots
 *  - low, wide cameras that never stop moving
 *  - faces that change on stressed words, with a head "bonk" and emotion effects
 *  - a lived-in set (lander, crates, signs, flag, mast) instead of empty ground
 *  - finishing pass: depth of field on the speaker, bloom, richer grade, vignette
 *  - 1-2 word white captions in the lower third, music bed under the voice
 * Physics stays real: Mars g = 3.71 m/s², the same take-off speed gives an
 * Earth "ghost" 0.70 m and Noa 1.86 m, 2.0 s of air time, restitution bounces.
 */
import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, staticFile, useCurrentFrame} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {CameraKey, CameraRig, Vec3} from '../../engine/camera';
import {GRAVITY, airTime, apexHeight} from '../../engine/physics';
import {jumpAt} from '../../engine/motion';
import {Captions, FONT, Label3D, VoiceLine} from '../../engine/overlay';
import {DustBurst} from '../../engine/particles';
import {Look, LookProps} from '../../engine/look';
import {BlobShadow, Expr, Pose, blinkAt, breathe, exprAt, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';
import {MARS, Planetscape, groundHeight} from '../../worlds/Planetscape';
import voice from './voice.generated.json';

const FPS = 30;
const W = 1080;
const H = 1920;
const LINES = voice.lines as VoiceLine[];
export const GRAVITY_SHORT_DURATION = Math.ceil(voice.total * FPS);
const f = (s: number) => Math.round(s * FPS);
const g = GRAVITY.mars;
const gE = GRAVITY.earth;
const gy = (x: number, z = 0) => groundHeight(MARS, x, z);

// ------------------------------------------------------------------ physics
const V0 = 3.71; // m/s take-off: 2.0 s of air on Mars, 0.76 s on Earth
const NOA_X = 0.4;
const ORBI: Vec3 = [-0.95, gy(-0.95, 0.55), 0.55];
const JUMP1 = 5.95; // "Same legs. Same push."
const GHOST = 10.85; // side-by-side with the Earth ghost
const BIG = 12.95; // "hangs there for two whole seconds" -> lands stiff and keeps bouncing
const E_REST = 0.7; // restitution of a stiff-legged landing

/** Height above ground for a launch at t0 with v0, then bounces with restitution e (0 = no bounce). */
const bounceY = (t: number, t0: number, v0: number, gg: number, e: number) => {
  let start = t0;
  let v = v0;
  let landings: number[] = [];
  while (v > 0.25 && landings.length < 12) {
    const T = airTime(v, gg);
    if (t < start + T) {
      const dt = t - start;
      return {y: Math.max(0, v * dt - 0.5 * gg * dt * dt), vy: v - gg * dt, landings, air: t >= start};
    }
    start += T;
    landings = [...landings, start];
    if (e === 0) break;
    v *= e;
  }
  return {y: 0, vy: 0, landings, air: false};
};

/** Noa's height through the whole video. */
const noaY = (t: number) => {
  if (t < BIG - 0.5 && t >= GHOST - 0.5) return bounceY(t, GHOST, V0, g, 0);
  if (t >= BIG - 0.5) return bounceY(t, BIG, V0, g, E_REST);
  return bounceY(t, JUMP1, V0, g, 0);
};
const lastLanding = (t: number) => {
  const all = [...bounceY(99, JUMP1, V0, g, 0).landings, ...bounceY(99, GHOST, V0, g, 0).landings, ...bounceY(99, BIG, V0, g, E_REST).landings];
  return all.filter((l) => l <= t).pop() ?? -99;
};
const launchTimes = [JUMP1, GHOST, BIG];

/** Full pose for Noa at global time t: physics body + expression track. */
const NOA_EXPR: [number, Expr][] = [
  [0, 'neutral'], [0.92, 'grin'], [1.9, 'proud'], [3.35, 'grin'], [5.5, 'smug'], [6.4, 'grin'], [8.0, 'happy'],
  [10.6, 'grin'], [12.27, 'proud'], [13.5, 'happy'], [14.3, 'worried'], [15.45, 'shock'], [16.05, 'worried'], [17.1, 'shock'], [18.8, 'happy'],
];
const ORBI_EXPR: [number, Expr][] = [
  [0, 'happy'], [1.42, 'grin'], [3.6, 'worried'], [6.2, 'shock'], [7.2, 'smug'], [7.97, 'proud'], [9.4, 'smug'],
  [11.6, 'shock'], [13.6, 'happy'], [15.6, 'worried'], [17.19, 'smug'], [18.6, 'grin'],
];

const noaPose = (t: number, extra: Partial<Pose> = {}): {y: number; p: Pose} => {
  const b = noaY(t);
  const launch = [...launchTimes].reverse().find((l) => t >= l - 0.3) ?? JUMP1;
  const j = jumpAt(t, {takeoff: launch, v0: V0, g});
  const land = lastLanding(t);
  const sinceLand = t - land;
  let body: Partial<Pose> = {};
  if (b.air) {
    const v = Math.max(-1, Math.min(1, b.vy / V0));
    const panic = t > BIG + 1 ? 1 : 0;
    body = {squash: -0.14 * Math.abs(v), armL: 0.6 + 1.6 * (1 - Math.abs(v)) + panic * 0.5 * Math.sin(t * 16), armR: 0.6 + 1.6 * (1 - Math.abs(v)) + panic * 0.5 * Math.sin(t * 16 + 2), legL: -0.25 * (1 - Math.abs(v)), legR: 0.25 * (1 - Math.abs(v)), mouth: 1};
  } else if (sinceLand < 1.2) {
    const ring = 0.24 * Math.exp(-sinceLand * 4.8) * Math.cos(sinceLand * 15);
    body = {squash: ring, armL: 0.15 + ring * 2, armR: 0.15 + ring * 2};
  } else if (j.phase === 'before') {
    body = j.pose;
  } else {
    body = {squash: breathe(t, 2)};
  }
  return {y: b.y, p: pose({blink: blinkAt(t, 2), ...body, ...exprAt(t, NOA_EXPR), ...extra})};
};
const orbiPose = (t: number, extra: Partial<Pose> = {}): Pose =>
  pose({blink: blinkAt(t, 0), squash: breathe(t, 0), wobble: 0.08 * Math.sin(t * 3), ...exprAt(t, ORBI_EXPR), ...extra});

// ------------------------------------------------------------------ the set
const Prop: React.FC<{p: Vec3; s: Vec3; c: string; r?: number; emissive?: string; e?: number}> = ({p, s, c, r = 0, emissive, e = 0}) => (
  <mesh position={p} rotation={[0, r, 0]}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.85} flatShading emissive={emissive ?? '#000000'} emissiveIntensity={e} />
  </mesh>
);
const Cyl: React.FC<{p: Vec3; r: number; h: number; c: string; rot?: Vec3; seg?: number; emissive?: string; e?: number}> = ({p, r, h, c, rot = [0, 0, 0], seg = 14, emissive, e = 0}) => (
  <mesh position={p} rotation={rot}>
    <cylinderGeometry args={[r, r, h, seg]} />
    <meshStandardMaterial color={c} roughness={0.7} flatShading emissive={emissive ?? '#000000'} emissiveIntensity={e} />
  </mesh>
);

const Lander: React.FC<{x: number; z: number}> = ({x, z}) => {
  const y = gy(x, z);
  return (
    <group position={[x, y, z]}>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        return <Cyl key={i} p={[Math.cos(a) * 1.2, 0.55, Math.sin(a) * 1.2]} r={0.06} h={1.3} c="#9aa0ad" rot={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]} />;
      })}
      <Cyl p={[0, 1.55, 0]} r={1.05} h={1.1} c="#eceae4" seg={8} />
      <Cyl p={[0, 2.2, 0]} r={0.75} h={0.25} c="#ff8a3d" seg={8} />
      <Cyl p={[0, 2.6, 0]} r={0.05} h={0.6} c="#9aa0ad" />
      <mesh position={[0, 2.95, 0]} rotation={[0.9, 0, 0]}>
        <sphereGeometry args={[0.38, 16, 8, 0, Math.PI * 2, 0, 1.1]} />
        <meshStandardMaterial color="#f5f5f5" side={2} roughness={0.6} />
      </mesh>
      {/* porthole + door lights: bright enough to bloom */}
      <Cyl p={[0, 1.6, 1.0]} r={0.22} h={0.06} c="#ffd27a" rot={[Math.PI / 2, 0, 0]} emissive="#ffb347" e={2.2} />
      <Prop p={[0.55, 1.2, 0.9]} s={[0.12, 0.12, 0.05]} c="#ff4d4d" emissive="#ff3030" e={3} />
      <Label3D text="MARS BASE 1" position={[0, 1.18, 1.12]} height={0.2} bg="#1d1420" color="#ffd23f" />
    </group>
  );
};

const Crate: React.FC<{x: number; z: number; label: string; c: string; r?: number; s?: number}> = ({x, z, label, c, r = 0, s = 0.55}) => (
  <group position={[x, gy(x, z) + s / 2, z]} rotation={[0, r, 0]}>
    <Prop p={[0, 0, 0]} s={[s, s, s]} c={c} />
    <Prop p={[0, 0, 0]} s={[s * 1.02, s * 0.12, s * 1.02]} c="#3b2f2f" />
    <Label3D text={label} position={[0, s * 0.18, s / 2 + 0.02]} height={s * 0.22} />
  </group>
);

const Flag: React.FC<{x: number; z: number; t: number}> = ({x, z, t}) => (
  <group position={[x, gy(x, z), z]}>
    <Cyl p={[0, 1.1, 0]} r={0.025} h={2.2} c="#d9d9d9" />
    {/* thin air: the flag barely moves, a stiff rod holds it out */}
    <mesh position={[0.42, 1.9, 0]} rotation={[0, 0.05 * Math.sin(t * 0.8), 0]}>
      <planeGeometry args={[0.8, 0.5]} />
      <meshStandardMaterial color="#2ec4b6" side={2} roughness={0.9} />
    </mesh>
    <mesh position={[0.42, 1.9, 0.01]}>
      <circleGeometry args={[0.13, 20]} />
      <meshBasicMaterial color="#fff8ee" />
    </mesh>
  </group>
);

const Mast: React.FC<{x: number; z: number; t: number}> = ({x, z, t}) => {
  const on = Math.sin(t * Math.PI * 1.2) > 0.2;
  return (
    <group position={[x, gy(x, z), z]}>
      <Cyl p={[0, 1.6, 0]} r={0.04} h={3.2} c="#6b6f7a" />
      {[0.8, 1.6, 2.4].map((h) => (
        <Prop key={h} p={[0, h, 0]} s={[0.5, 0.04, 0.04]} c="#6b6f7a" />
      ))}
      <mesh position={[0, 3.25, 0]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color="#ff3b3b" emissive="#ff2020" emissiveIntensity={on ? 4 : 0.2} />
      </mesh>
    </group>
  );
};

const GravitySign: React.FC<{x: number; z: number; r?: number; pop?: number}> = ({x, z, r = 0.3, pop = 1}) => (
  <group position={[x, gy(x, z), z]} rotation={[0, r, 0]}>
    <Cyl p={[-0.55, 0.7, 0]} r={0.035} h={1.4} c="#5b4636" />
    <Cyl p={[0.55, 0.7, 0]} r={0.035} h={1.4} c="#5b4636" />
    <Prop p={[0, 1.35, -0.02]} s={[1.45, 0.95, 0.05]} c="#1d1420" />
    <Label3D text="GRAVITY" position={[0, 1.66, 0.03]} height={0.17} bg="#ff8a3d" color="#1d1420" />
    <Label3D text="EARTH 9.81" position={[0, 1.42, 0.03]} height={0.15} />
    <Label3D text="MARS 3.71" position={[0, 1.2, 0.03]} height={0.15} bg="#ffd9c2" />
    <group scale={[pop, pop, pop]} position={[0.45, 0.98, 0.06]}>
      <Label3D text="38%" position={[0, 0, 0]} height={0.22} bg="#ffd23f" />
    </group>
  </group>
);

const Ruler: React.FC<{x: number; z: number; show: number}> = ({x, z, show}) => (
  <group position={[x, gy(x, z), z]}>
    {[0, 1, 2, 3, 4].map((i) => (
      <Prop key={i} p={[0, 0.25 + i * 0.5, 0]} s={[0.07, 0.5, 0.07]} c={i % 2 ? '#fff8ee' : '#ff8a3d'} />
    ))}
    {show > 0 ? (
      <>
        <Prop p={[0.35, apexHeight(V0, gE) + 1.25 * 0, 0]} s={[0.7, 0.025, 0.025]} c="#8fd3ff" emissive="#8fd3ff" e={1.2} />
        <Label3D text={`EARTH ${apexHeight(V0, gE).toFixed(1)} m`} position={[1.0, apexHeight(V0, gE) + 0.02, 0]} height={0.13} bg="#8fd3ff" opacity={Math.min(1, show)} />
        <Prop p={[0.35, apexHeight(V0, g), 0]} s={[0.7, 0.025, 0.025]} c="#ffd23f" emissive="#ffd23f" e={1.2} />
        <Label3D text={`MARS ${apexHeight(V0, g).toFixed(1)} m`} position={[1.0, apexHeight(V0, g) + 0.02, 0]} height={0.13} bg="#ffd23f" opacity={Math.min(1, Math.max(0, show - 0.6))} />
      </>
    ) : null}
  </group>
);

const MarsSet: React.FC<{t: number; signPop?: number; ruler?: number}> = ({t, signPop = 0.001, ruler = 0}) => (
  <>
    <Planetscape theme={MARS} fog={['#d7a07a', 14, 160]} />
    {/* warm key from the low sun + cool sky fill: the two-colour lighting of the reference */}
    <directionalLight position={[18, 9, 6]} intensity={1.6} color="#ffc38a" />
    <directionalLight position={[-10, 6, -12]} intensity={0.7} color="#7fa6ff" />
    <Lander x={-3.4} z={-4.2} />
    <Crate x={2.1} z={-0.9} label="SNACKS" c="#c98a4b" r={0.3} />
    <Crate x={2.65} z={-1.35} label="H2O" c="#4b8bc9" r={-0.2} s={0.45} />
    <Crate x={2.3} z={-1.15} label="TOOLS" c="#8f5bd6" r={0.6} s={0.38} />
    <Flag x={1.6} z={-3.2} t={t} />
    <Mast x={4.2} z={-5.5} t={t} />
    <GravitySign x={-2.3} z={-0.6} pop={signPop} />
    <Ruler x={1.25} z={0.15} show={ruler} />
  </>
);

// ------------------------------------------------------------------ shot plumbing
type ShotDef = {start: number; end: number; look: LookProps; render: (t: number) => React.ReactNode; keys: (k: (time: number, pos: Vec3, target: Vec3, fov?: number) => CameraKey) => CameraKey[]; hud?: (t: number) => React.ReactNode};
const XFADE = 5; // frames of dissolve into each shot

const Shot: React.FC<{def: ShotDef; from: number; index: number}> = ({def, from, index}) => {
  const frame = useCurrentFrame();
  const t = (frame + from) / FPS;
  const k = (time: number, pos: Vec3, target: Vec3, fov = 66): CameraKey => ({frame: f(time) - from, position: pos, target, fov});
  const opacity = index === 0 ? 1 : interpolate(frame, [0, XFADE], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity}}>
      <ThreeCanvas width={W} height={H} flat gl={{antialias: true}} dpr={1}>
        <CameraRig keys={def.keys(k)}>
          {def.render(t)}
          <Look {...def.look} />
        </CameraRig>
      </ThreeCanvas>
      {def.hud ? def.hud(t) : null}
    </AbsoluteFill>
  );
};

const NoaAt: React.FC<{t: number; x?: number; z?: number; heading?: number; extra?: Partial<Pose>; ghost?: boolean}> = ({t, x = NOA_X, z = 0, heading = -0.35, extra}) => {
  const {y, p} = noaPose(t, extra);
  const ground = gy(x, z);
  const land = lastLanding(t);
  return (
    <>
      <BlobShadow position={[x, ground, z]} height={y} size={0.5} />
      <Noa position={[x, ground + y, z]} pose={p} heading={heading} />
      {launchTimes.map((l) => (
        <DustBurst key={l} t={t - l} origin={[x, ground, z]} g={g} strength={1.1} count={140} seed={Math.round(l * 10)} />
      ))}
      {land > 0 ? <DustBurst t={t - land} origin={[x, ground, z]} g={g} strength={0.9} count={160} seed={Math.round(land * 7)} /> : null}
    </>
  );
};
const OrbiAt: React.FC<{t: number; heading?: number; extra?: Partial<Pose>; at?: Vec3}> = ({t, heading = 0.5, extra, at = ORBI}) => (
  <>
    <BlobShadow position={at} height={0} size={0.42} />
    <Orbi position={at} pose={orbiPose(t, extra)} heading={heading} />
  </>
);

const noaHead = (t: number, x = NOA_X, z = 0): Vec3 => [x, gy(x, z) + noaY(t).y + 1.05, z];

const Stopwatch: React.FC<{t: number}> = ({t}) => {
  const air = Math.max(0, Math.min(airTime(V0, g), t - BIG));
  const done = t - BIG >= airTime(V0, g);
  const s = spring({frame: f(t - 12.75), fps: FPS, config: {damping: 12, stiffness: 180}});
  return (
    <div style={{position: 'absolute', top: 300, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
      <div style={{fontFamily: FONT, fontWeight: 700, fontSize: 84, color: done ? '#1d1420' : '#fff8ee', background: done ? '#ffd23f' : '#1d1420', padding: '6px 34px 12px', borderRadius: 28, border: '6px solid #1d1420', transform: `scale(${0.5 + 0.5 * s}) rotate(-2deg)`, boxShadow: '8px 8px 0 rgba(29,20,32,0.35)'}}>
        ⏱ {air.toFixed(1)} s
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ shots
const SHOTS: ShotDef[] = [
  // A: hook, wide low establishing, push in
  {
    start: 0, end: 1.38, look: {focus: [0, 0.9, 0], bokeh: 2.2, focusRange: 4},
    keys: (k) => [k(0, [0.6, 0.95, 4.7], [-0.25, 0.9, 0], 64), k(1.5, [0.4, 0.9, 3.9], [-0.25, 0.9, 0], 62)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.2} /><OrbiAt t={t} heading={0.3} /></>),
  },
  // B: medium on Noa, "superpowers" -> proud flex
  {
    start: 1.38, end: 3.3, look: {focus: noaHead(2), bokeh: 3.5, focusRange: 1.4},
    keys: (k) => [k(1.38, [1.55, 1.15, 2.6], [0.25, 1.0, 0], 62), k(3.3, [1.2, 1.2, 2.25], [0.3, 1.05, 0], 60)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.45} extra={t > 1.9 ? {armR: 2.6, armL: 0.5} : {}} /><OrbiAt t={t} heading={0.9} /></>),
  },
  // C: "Watch this, Orbi!" — Noa crouches facing Orbi, camera low beside Orbi
  {
    start: 3.3, end: 5.42, look: {focus: noaHead(4), bokeh: 3, focusRange: 1.6},
    keys: (k) => [k(3.3, [-2.1, 0.75, 2.2], [0.3, 0.95, 0], 64), k(5.42, [-1.7, 0.7, 2.0], [0.35, 1.0, 0], 60)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={-1.2} extra={t > 4.3 ? {armR: 2.3 + 0.2 * Math.sin(t * 12)} : {}} /><OrbiAt t={t} heading={1.9} /></>),
  },
  // D: the jump, from the ground looking up, camera tilts with her
  {
    start: 5.42, end: 6.68, look: {focus: noaHead(6.3), bokeh: 2.5, focusRange: 2.5},
    keys: (k) => [k(5.42, [1.4, 0.3, 2.4], [0.4, 1.0, 0], 70), k(6.68, [1.25, 0.32, 2.2], [0.4, 2.2, 0], 72)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.4} /><OrbiAt t={t} heading={0.8} /></>),
  },
  // E1: wide — still in the air, Orbi stunned, she lands in the background
  {
    start: 6.68, end: 8.55, look: {focus: [ORBI[0], 0.6, ORBI[2]], bokeh: 2.2, focusRange: 3},
    keys: (k) => [k(6.68, [-1.6, 0.75, 3.6], [-0.2, 1.4, 0], 68), k(8.55, [-1.3, 0.8, 3.2], [-0.3, 1.0, 0], 66)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.2} /><OrbiAt t={t} heading={0.4} extra={{lookY: t < 7.9 ? 1 : 0, lookX: 0.5}} /></>),
  },
  // E2: Orbi at the gravity sign: "thirty eight percent"
  {
    start: 8.55, end: 10.52, look: {focus: [-2.0, 1.2, -0.3], bokeh: 2.8, focusRange: 1.8},
    keys: (k) => [k(8.55, [-0.6, 1.15, 3.7], [-1.9, 1.05, -0.4], 58), k(10.52, [-0.85, 1.15, 3.3], [-2.0, 1.05, -0.4], 56)],
    render: (t) => (<><MarsSet t={t} signPop={Math.max(0.001, spring({frame: f(t - 8.3), fps: FPS, config: {damping: 9, stiffness: 160}}))} /><NoaAt t={t} heading={-0.5} /><OrbiAt t={t} at={[-1.45, gy(-1.45, 0.3), 0.3]} heading={-1.0} extra={{armL: t > 8.31 ? 2.5 : 0.15}} /></>),
  },
  // F: side-by-side: Mars Noa vs an Earth "ghost" with the same push, ruler marks the heights
  {
    start: 10.52, end: 12.62, look: {focus: [0.8, 1.0, 0], bokeh: 1.6, focusRange: 3},
    keys: (k) => [k(10.52, [1.25, 1.1, 5.4], [1.25, 1.05, 0], 58), k(12.62, [1.25, 1.35, 5.0], [1.25, 1.2, 0], 58)],
    render: (t) => {
      // Earth ghost: same v0, Earth gravity, hops again each time it lands
      const T = airTime(V0, gE) + 0.18;
      const local = t - GHOST;
      const ph = local < 0 ? -1 : local % T;
      const ghostY = ph < 0 || ph > airTime(V0, gE) ? 0 : V0 * ph - 0.5 * gE * ph * ph;
      const gx = 2.05;
      return (
        <>
          <MarsSet t={t} ruler={interpolate(t, [10.9, 11.4, 12.0], [0.001, 1, 1.6], {extrapolateRight: 'clamp', extrapolateLeft: 'clamp'})} />
          <NoaAt t={t} heading={0.1} />
          <BlobShadow position={[gx, gy(gx, 0), 0]} height={ghostY} size={0.5} />
          <Noa position={[gx, gy(gx, 0) + ghostY, 0]} pose={pose({expr: 'neutral', blink: blinkAt(t, 5), mouth: 0.4})} heading={-0.1} opacity={0.42} palette={{suit: '#bfe4ff', accent: '#5aa9e6'}} />
          <Label3D text="EARTH" position={[gx, gy(gx, 0) - 0.15, 0.3]} height={0.12} bg="#8fd3ff" />
          <Label3D text="MARS" position={[NOA_X, gy(NOA_X, 0) - 0.15, 0.3]} height={0.12} bg="#ffd23f" />
          <OrbiAt t={t} heading={0.6} at={[-0.9, gy(-0.9, 0.9), 0.9]} />
        </>
      );
    },
  },
  // G: "hangs there for two whole seconds" — stopwatch, low camera looking up
  {
    start: 12.62, end: 15.38, look: {focus: noaHead(13.9), bokeh: 2.2, focusRange: 2.5},
    keys: (k) => [k(12.62, [0.2, 0.45, 3.3], [0.4, 1.4, 0], 70), k(13.95, [0.35, 0.55, 3.0], [0.4, 2.6, 0], 72), k(15.38, [0.5, 0.5, 2.8], [0.4, 1.2, 0], 70)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.1} extra={t > 14.3 ? {lookY: -1} : {}} /><OrbiAt t={t} heading={0.7} extra={{lookY: 1}} /></>),
    hud: (t) => <Stopwatch t={t} />,
  },
  // H: "Um... how do I stop?" — close, the camera rides along with the bounce
  {
    start: 15.38, end: 16.98, look: {focus: noaHead(16), bokeh: 4, focusRange: 1},
    keys: (k) => {
      const ks: CameraKey[] = [];
      for (let s = 15.38; s <= 17.0; s += 0.2) {
        const hy = noaY(s).y;
        ks.push(k(s, [0.95 + (s - 15.38) * 0.15, 1.05 + hy * 0.85, 1.75], [0.4, 1.0 + hy * 0.95, 0], 58));
      }
      return ks;
    },
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.5} /></>),
  },
  // I: "You don't. You just wait..." — wide, Orbi smug in front, Noa bounces down to rest
  {
    start: 16.98, end: voice.total, look: {focus: [ORBI[0] + 0.3, 0.7, 1.4], bokeh: 2.4, focusRange: 3.5},
    keys: (k) => [k(16.98, [-0.5, 0.85, 4.6], [-0.2, 0.95, 0], 66), k(voice.total, [-0.25, 1.0, 3.9], [-0.1, 0.9, 0], 62)],
    render: (t) => (<><MarsSet t={t} /><NoaAt t={t} heading={0.25} /><OrbiAt t={t} heading={0.2} at={[-0.7, gy(-0.7, 1.4), 1.4]} extra={{lookY: t < 18.9 ? 0.8 : 0, lookX: 0.4}} /></>),
  },
];

export const GravityShort: React.FC = () => {
  const landings = [...bounceY(99, JUMP1, V0, g, 0).landings, ...bounceY(99, GHOST, V0, g, 0).landings, ...bounceY(99, BIG, V0, g, E_REST).landings];
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {SHOTS.map((s, i) => {
        const from = Math.max(0, f(s.start) - (i === 0 ? 0 : XFADE));
        return (
          <Sequence key={i} from={from} durationInFrames={f(s.end) - from + 1}>
            <Shot def={s} from={from} index={i} />
          </Sequence>
        );
      })}
      <Captions lines={LINES} bottom={560} size={78} maxWords={2} highlight="#ffffff" pop={0.18} />
      <Audio src={staticFile('music/curious.wav')} volume={(fr) => interpolate(fr, [0, 10, f(voice.total) - 20, f(voice.total)], [0, 0.12, 0.12, 0], {extrapolateRight: 'clamp'})} />
      {LINES.map((l) => (
        <Sequence key={l.id} from={f(l.start)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {[JUMP1, GHOST, BIG].map((l) => (
        <Sequence key={`w${l}`} from={f(l - 0.05)}>
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.22} />
        </Sequence>
      ))}
      {landings.map((l, i) => (
        <Sequence key={`t${i}`} from={f(l)}>
          <Audio src={staticFile('sfx/thump.wav')} volume={0.3 * Math.pow(0.75, Math.max(0, i - 2))} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
