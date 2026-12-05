/**
 * "Orbi & Noa on Mars" — 30 s vertical teaser for the Dec 12 episode.
 * Six hard-cut shots timed to the narration; every motion is physics:
 * bouncing drop with restitution, ballistic dust ejecta, Mars-gravity jump,
 * Phobos on its real orbit, characters turning through their 8 drawings.
 */
import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {CameraKey, CameraRig, Vec3} from '../../engine/camera';
import {GRAVITY, apexHeight, bouncingDrop, dampedSpring, takeoffSpeed} from '../../engine/physics';
import {jumpAt, landingTime} from '../../engine/motion';
import {Captions, FONT, Label3D, VoiceLine} from '../../engine/overlay';
import {DustBurst} from '../../engine/particles';
import {Part} from '../../engine/cutout';
import {BlobShadow, blinkAt, breathe, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';
import {MARS, MARS_SUNSET, Planetscape, groundHeight} from '../../worlds/Planetscape';
import {MARS_SYSTEM, MarsOrbit, moonPositions} from '../../worlds/MarsOrbit';
import {mulberry32} from '../../engine/noise';
import voice from './voice.generated.json';

const FPS = 30;
const W = 1080;
const H = 1920;
const LINES = voice.lines as VoiceLine[];
const L = Object.fromEntries(LINES.map((l) => [l.id, l]));
const ORDER = ['hook', 'jump', 'noa', 'storm', 'phobos', 'title'];
const cut = (i: number) => (i === 0 ? 0 : L[ORDER[i]].start - 0.12);
const shotStart = ORDER.map((_, i) => cut(i));
const shotEnd = ORDER.map((_, i) => (i === ORDER.length - 1 ? voice.total : cut(i + 1)));
export const TEASER_DURATION = Math.ceil(voice.total * FPS);

const f = (s: number) => Math.round(s * FPS);
const g = GRAVITY.mars;
const gy = (x: number, z = 0) => groundHeight(MARS, x, z);

// ---------------------------------------------------------------- shared UI
const Banner: React.FC<{text: string; color?: string; from?: number; to?: number; size?: number}> = ({text, color = '#ff8a3d', from = 0.05, to = 99, size = 92}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t < from || t > to) return null;
  const s = spring({frame: frame - f(from), fps, config: {damping: 11, stiffness: 200}});
  return (
    <div style={{position: 'absolute', top: 250, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: size,
          color: '#fff8ee',
          background: '#1d1420',
          padding: '10px 34px 16px',
          borderRadius: 26,
          boxShadow: `10px 10px 0 ${color}`,
          transform: `scale(${0.6 + 0.4 * s}) rotate(${(1 - s) * -6 - 2}deg)`,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Shake: React.FC<{amount: number; children: React.ReactNode}> = ({amount, children}) => {
  const frame = useCurrentFrame();
  return <group position={[Math.sin(frame * 2.1) * amount, Math.cos(frame * 2.7) * amount, 0]}>{children}</group>;
};

const Canvas: React.FC<{children: React.ReactNode}> = ({children}) => (
  <ThreeCanvas width={W} height={H} flat gl={{antialias: true}} dpr={1}>
    {children}
  </ThreeCanvas>
);

// ---------------------------------------------------------------- shot 1: the drop
const DROP_H = 7;
const DROP_AT = 0.35;
const E = 0.55; // restitution of a padded robot on regolith

const DropShot: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const d = bouncingDrop(t - DROP_AT, DROP_H, g, E);
  const since = t - DROP_AT - d.lastImpact;
  const firstImpact = DROP_AT + Math.sqrt((2 * DROP_H) / g);
  const squash = d.bounce >= 0 && since < 1.2 ? dampedSpring(since, Math.min(0.32, d.impactSpeed * 0.045), 3, 0.3) : 0;
  const falling = d.vy < 0 && d.y > 0.05;
  const orbiPose = pose({
    squash: squash + (falling ? -0.12 : 0),
    armL: 2.3 + 0.4 * Math.sin(t * 22),
    armR: 2.3 + 0.4 * Math.cos(t * 22),
    mouth: 1,
    lookY: d.vy < 0 ? -0.6 : 0.6,
    wobble: Math.sin(t * 9) * 0.3 + dampedSpring(since, 0.6, 2, 0.2),
    blink: 0,
  });
  const scared = t > firstImpact - 0.6;
  const noaPose = pose({
    blink: blinkAt(t, 2),
    lookY: Math.min(1, d.y * 0.25),
    lookX: 0.6,
    armL: scared ? 1.6 : 0.2,
    armR: scared ? 1.6 : 0.2,
    mouth: scared ? 1 : 0.3,
    squash: breathe(t),
  });
  const shake = since >= 0 && since < 1 ? dampedSpring(since, 0.05 * (d.impactSpeed / 7), 11, 0.25) : 0;
  const keys: CameraKey[] = [
    {frame: 0, position: [0.9, 3.2, 5.2], target: [0.05, 6.2, 0], fov: 62},
    {frame: f(firstImpact), position: [0.7, 0.8, 4.6], target: [0.05, 1.0, 0], fov: 60},
    {frame: f(shotEnd[0]), position: [1.4, 1.1, 5.4], target: [0.2, 1.5, 0], fov: 62},
  ];
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={keys}>
          <Shake amount={Math.abs(shake)}>
            <Planetscape theme={MARS} />
            <BlobShadow position={[0, gy(0), 0]} height={d.y} size={0.45} />
            <Orbi position={[0, gy(0) + d.y, 0]} pose={orbiPose} heading={0.15} />
            <DustBurst t={t - firstImpact} origin={[0, gy(0), 0]} g={g} strength={d.bounce >= 0 ? 7 * 0.9 : 0} seed={3} />
            <DustBurst t={t - (DROP_AT + d.lastImpact)} origin={[0, gy(0), 0]} g={g} strength={d.bounce >= 1 ? d.impactSpeed : 0} seed={9} count={120} />
            <BlobShadow position={[1.1, gy(1.1, -0.8), -0.8]} height={0} size={0.4} />
            <Noa position={[1.1, gy(1.1, -0.8), -0.8]} pose={noaPose} heading={-0.7} />
          </Shake>
        </CameraRig>
      </Canvas>
      <Banner text="DAY 1 ON MARS" to={2.2} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot 2: the jump
const V0 = takeoffSpeed(0.5, GRAVITY.earth);
const JumpShot: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const j = {takeoff: 0.55, v0: V0, g, timeScale: 0.65};
  const m = jumpAt(t, j);
  const apex = apexHeight(V0, g);
  const len = shotEnd[1] - shotStart[1];
  const keys: CameraKey[] = [
    {frame: 0, position: [0.2, 0.35, 4.6], target: [0, 1.2, 0], fov: 62},
    {frame: f(len), position: [-0.6, 0.45, 4.2], target: [0, 1.7, 0], fov: 64},
  ];
  const apexVis = t > j.takeoff + 0.9 ? 1 : 0;
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={keys}>
          <Planetscape theme={MARS} />
          <BlobShadow position={[0, gy(0), 0]} height={m.y} size={0.45} />
          <Orbi position={[0, gy(0) + m.y, 0]} pose={pose({blink: blinkAt(t, 1), ...m.pose, armSwing: m.phase === 'air' ? 1.2 : 0})} heading={Math.PI / 2} />
          {apexVis ? (
            <group position={[0, gy(0) + apex, -0.3]}>
              <Part spec={{kind: 'roundRect', w: 1.4, h: 0.035, r: 0.017}} color="#ffd23f" shade={null} outline={0.012} />
              <Label3D text={`${apex.toFixed(2)} m`} position={[0.55, 0.12, 0.02]} height={0.16} bg="#ffd23f" />
            </group>
          ) : null}
          <Noa position={[-1.2, gy(-1.2, -1.2), -1.2]} pose={pose({blink: blinkAt(t, 3), lookX: 0.8, lookY: Math.min(1, m.y), mouth: 0.9, armL: 2.4, armR: 2.4})} heading={0.9} />
        </CameraRig>
      </Canvas>
      <Banner text="×2.6 HIGHER" color="#ffd23f" from={j.takeoff + 0.5} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot 3: blue sunset
const SunsetShot: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const len = shotEnd[2] - shotStart[2];
  const keys: CameraKey[] = [
    {frame: 0, position: [-0.2, 0.9, 4.6], target: [0.4, 2.2, -20], fov: 58},
    {frame: f(len), position: [0.1, 0.8, 3.4], target: [0.6, 2.4, -20], fov: 55},
  ];
  const look = Math.min(1, Math.max(0, (t - 0.8) / 0.4));
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={keys}>
          <Planetscape theme={MARS_SUNSET} />
          <Noa position={[0.35, groundHeight(MARS_SUNSET, 0.35, 0), 0]} pose={pose({blink: blinkAt(t, 1), mouth: 0.5})} heading={Math.PI - 0.15 - look * 0.9} />
          <Orbi position={[-0.45, groundHeight(MARS_SUNSET, -0.45, 0.2), 0.2]} pose={pose({blink: blinkAt(t, 4), wobble: Math.sin(t * 3) * 0.1})} heading={Math.PI + 0.2} />
        </CameraRig>
      </Canvas>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot 4: dust storm
const StormWall: React.FC<{z: number; churn: number}> = ({z, churn}) => {
  const puffs = React.useMemo(() => {
    const rnd = mulberry32(17);
    return Array.from({length: 46}, (_, i) => ({
      x: -70 + (140 * i) / 45 + (rnd() - 0.5) * 6,
      y: rnd() * 26,
      r: 7 + rnd() * 11,
      dz: rnd() * 8,
      ph: rnd() * 6,
      tone: rnd(),
    }));
  }, []);
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 8, -6]}>
        <planeGeometry args={[220, 34]} />
        <meshBasicMaterial color="#7d4430" fog={false} />
      </mesh>
      {puffs.map((p, i) => {
        const s = 1 + 0.08 * Math.sin(churn * 1.7 + p.ph);
        return (
          <group key={i} position={[p.x + Math.sin(churn + p.ph) * 1.5, p.y + 6, p.dz]} scale={[s, s, 1]}>
            <Part spec={{kind: 'circle', r: p.r}} color={p.tone > 0.5 ? '#a8603f' : '#93502f'} shade="#6e3420" threshold={-0.05} outline={0.25} ink="#4a1f14" />
          </group>
        );
      })}
    </group>
  );
};

const StormShot: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const len = shotEnd[3] - shotStart[3];
  const k = t / len;
  const wallZ = -150 + 95 * k; // ~25 m/s front (strong Martian storm winds)
  const turn = Math.min(1, Math.max(0, (t - 1.6) / 0.7)); // heroes spin round through their drawings
  const heading = Math.PI * (1 - turn);
  const keys: CameraKey[] = [
    {frame: 0, position: [0.6, 0.8, 4.8], target: [0, 4, -40], fov: 62},
    {frame: f(len), position: [0.4, 1.0, 3.6], target: [0, 2.2, -20], fov: 60},
  ];
  const fogFar = 220 - 140 * k;
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={keys}>
          <Planetscape theme={MARS} fog={['#9a5a3a', 10, fogFar]} />
          <StormWall z={wallZ} churn={t} />
          <Noa position={[0.35, gy(0.35), 0]} pose={pose({blink: blinkAt(t, 1), mouth: turn > 0.5 ? 1 : 0.3, armL: turn * 1.4, armR: turn * 1.4})} heading={heading - 0.2} />
          <Orbi position={[-0.45, gy(-0.45, 0.2), 0.2]} pose={pose({blink: 0, mouth: turn > 0.5 ? 1 : 0.3, wobble: Math.sin(t * 14) * 0.3 * turn})} heading={heading + 0.2} />
        </CameraRig>
      </Canvas>
      <AbsoluteFill style={{background: `rgba(120,60,30,${0.25 * k})`}} />
      <Banner text="GLOBAL DUST STORMS" color="#a8603f" from={1.2} size={76} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot 5: Phobos
const HOURS_PER_S = 0.6;
const tiltPos = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 0, 1), MARS_SYSTEM.axialTilt);

const PhobosShot: React.FC = () => {
  const len = shotEnd[4] - shotStart[4];
  const keyAt = (s: number): CameraKey => {
    const p = moonPositions(s * HOURS_PER_S).phobos;
    const P = tiltPos(p.x, p.z);
    // Stand on the sunlit side of Phobos (same direction as the scene's sun) so it is lit.
    const sunDir = new THREE.Vector3(-60, 18, 40).normalize();
    // Just outside Phobos's orbit, nudged sunward, looking past the moon at Mars.
    const out = P.clone().multiplyScalar(1.3).add(sunDir.multiplyScalar(1.4)).add(new THREE.Vector3(0, 0.6, 0));
    return {frame: f(s), position: out.toArray() as Vec3, target: P.clone().multiplyScalar(0.8).toArray() as Vec3, fov: 56};
  };
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={[keyAt(0), keyAt(len / 2), keyAt(len)]}>
          <MarsOrbit hoursPerSecond={HOURS_PER_S} moonScale={38} showOrbits />
        </CameraRig>
      </Canvas>
      <Banner text="PHOBOS IS FALLING" color="#ffb36b" from={0.3} />
      <div style={{position: 'absolute', top: 400, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 44, color: '#fff8ee', textShadow: '0 4px 0 #1d1420'}}>
        ~1.8 m closer to Mars every century
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- shot 6: title
const TitleShot: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const len = shotEnd[5] - shotStart[5];
  const keys: CameraKey[] = [
    {frame: 0, position: [0.2, 1.0, 3.6], target: [0.05, 0.9, 0], fov: 58},
    {frame: f(len), position: [0.4, 2.2, 7.5], target: [0.1, 1.6, -2], fov: 60},
  ];
  const s1 = spring({frame: frame - 6, fps, config: {damping: 10, stiffness: 160}});
  const s2 = spring({frame: frame - 26, fps, config: {damping: 9, stiffness: 220}});
  const hop = Math.max(0, 1.1 * ((t * 1.3) % 1.2) - 0.5 * g * Math.pow((t * 1.3) % 1.2, 2) * 0.55);
  return (
    <AbsoluteFill>
      <Canvas>
        <CameraRig keys={keys}>
          <Planetscape theme={MARS} />
          <BlobShadow position={[-0.4, gy(-0.4), 0]} height={hop} size={0.4} />
          <Orbi position={[-0.4, gy(-0.4) + hop, 0]} pose={pose({armL: 2.5, armR: 2.5 + 0.3 * Math.sin(t * 10), mouth: 1, blink: blinkAt(t, 0)})} heading={0.25} />
          <Noa position={[0.45, gy(0.45, -0.2), -0.2]} pose={pose({armR: 2.4 + 0.35 * Math.sin(t * 9), armL: 0.3, mouth: 1, blink: blinkAt(t, 2)})} heading={-0.25} />
        </CameraRig>
      </Canvas>
      <div style={{position: 'absolute', top: 230, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, color: '#fff8ee'}}>
        <div style={{fontSize: 70, fontWeight: 700, letterSpacing: 4, transform: `scale(${s1})`, textShadow: '0 6px 0 #1d1420', WebkitTextStroke: '10px #1d1420', paintOrder: 'stroke fill'}}>ORBI & NOA</div>
        <div style={{fontSize: 230, fontWeight: 700, lineHeight: 0.95, color: '#ff8a3d', transform: `scale(${s1})`, WebkitTextStroke: '18px #1d1420', paintOrder: 'stroke fill', textShadow: '0 12px 0 #1d1420'}}>MARS</div>
        <div style={{display: 'inline-block', marginTop: 24, fontSize: 64, fontWeight: 700, background: '#1d1420', color: '#ffd23f', padding: '8px 30px 12px', borderRadius: 22, transform: `scale(${s2}) rotate(-3deg)`}}>
          DEC 12
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- assembly
const SHOTS = [DropShot, JumpShot, SunsetShot, StormShot, PhobosShot, TitleShot];

/** White flash on every cut, trailer-style. */
const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  let v = 0;
  for (const s of shotStart.slice(1)) {
    const d = t - s;
    if (d >= 0 && d < 0.2) v = Math.max(v, 1 - d / 0.2);
  }
  return v > 0 ? <AbsoluteFill style={{background: '#fff', opacity: v * 0.55}} /> : null;
};

export const MarsTeaser: React.FC = () => {
  const firstImpact = DROP_AT + Math.sqrt((2 * DROP_H) / g);
  const jumpLand = shotStart[1] + landingTime({takeoff: 0.55, v0: V0, g, timeScale: 0.65});
  const sfx = (src: string, at: number, volume: number) => (
    <Sequence key={`${src}-${at}`} from={Math.max(0, f(at))}>
      <Audio src={staticFile(`sfx/${src}`)} volume={volume} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {SHOTS.map((Shot, i) => (
        <Sequence key={i} from={f(shotStart[i])} durationInFrames={f(shotEnd[i]) - f(shotStart[i])}>
          <Shot />
        </Sequence>
      ))}
      <Flash />
      <Captions lines={LINES} bottom={430} size={80} maxWords={3} />
      <Audio src={staticFile('sfx/pulse.wav')} volume={(fr) => interpolate(fr, [0, f(shotStart[5]) - 10, f(shotStart[5])], [0.32, 0.4, 0], {extrapolateRight: 'clamp'})} />
      <Audio src={staticFile('sfx/mars_wind.wav')} volume={0.12} />
      {LINES.map((l) => (
        <Sequence key={l.id} from={f(l.start)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {sfx('braam.wav', 0, 0.55)}
      {sfx('whoosh.wav', DROP_AT, 0.4)}
      {sfx('boom.wav', firstImpact, 0.7)}
      {sfx('whoosh.wav', shotStart[1] + 0.5, 0.35)}
      {sfx('thump.wav', jumpLand, 0.35)}
      {shotStart.slice(1).map((s) => sfx('whoosh.wav', s - 0.15, 0.25))}
      {sfx('riser.wav', shotStart[5] - 3, 0.35)}
      {sfx('braam.wav', shotStart[5], 0.7)}
      {sfx('boom.wav', shotStart[5] + 0.85, 0.5)}
    </AbsoluteFill>
  );
};
