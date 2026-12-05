/**
 * Sample: "How high can Orbi jump on Mars?" (~23 s, 16:9)
 * Everything is code: characters, world, camera, physics, captions, sound.
 */
import React from 'react';
import {AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {CameraKey, CameraRig} from '../../engine/camera';
import {GRAVITY, airTime, apexHeight, takeoffSpeed} from '../../engine/physics';
import {JumpSpec, jumpAt, landingTime} from '../../engine/motion';
import {Card, Captions, FONT, Label3D, VoiceLine} from '../../engine/overlay';
import {Part} from '../../engine/cutout';
import {BlobShadow, blinkAt, breathe, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';
import {MarsWorld, terrainHeight} from '../../worlds/Planetscape';

export type VoiceData = {total: number; lines: VoiceLine[]};

/**
 * Builds the episode for a given narration (timings drive everything) and
 * layout: 16:9 for long-form, 9:16 for Shorts (own camera path + HUD layout).
 */
export const makeMarsJump = (voice: VoiceData, vertical = false) => {
  const FPS = 30;
  const L: Record<string, VoiceLine> = Object.fromEntries((voice.lines as VoiceLine[]).map((l) => [l.id, l]));
  const duration = Math.ceil(voice.total * FPS);
  const has = (id: string) => id in L;
  const at = (id: string, offset = 0) => L[id].start + offset;

  // --- Physics setup ----------------------------------------------------------
  // Same leg power on both worlds = same take-off speed. Calibrated so the Earth jump reaches 0.5 m.
  const V0 = takeoffSpeed(0.5, GRAVITY.earth); // ≈ 3.13 m/s
  const SLOW = 0.5;
  const EARTH_APEX = apexHeight(V0, GRAVITY.earth); // 0.50 m
  const MARS_APEX = apexHeight(V0, GRAVITY.mars); // ≈ 1.32 m
  const EARTH_AIR = airTime(V0, GRAVITY.earth); // ≈ 0.64 s
  const MARS_AIR = airTime(V0, GRAVITY.mars); // ≈ 1.68 s

  const earthSlow: JumpSpec = {takeoff: at('earth', 0.9), v0: V0, g: GRAVITY.earth, timeScale: SLOW};
  const marsSlow: JumpSpec = {takeoff: at('mars', 0.9), v0: V0, g: GRAVITY.mars, timeScale: SLOW};
  // Then both jump together in real time, once the slow-motion Mars jump has settled.
  const TOGETHER = landingTime(marsSlow) + 0.8;
  const ghostJumps: JumpSpec[] = [earthSlow, {takeoff: TOGETHER, v0: V0, g: GRAVITY.earth, timeScale: 1}];
  const orbiJumps: JumpSpec[] = [marsSlow, {takeoff: TOGETHER, v0: V0, g: GRAVITY.mars, timeScale: 1}];
  // Noa cheers with a small hop (1.1 m/s) under Mars gravity.
  const noaJumps: JumpSpec[] = [{takeoff: at('outro', 0.35), v0: 1.1, g: GRAVITY.mars, timeScale: 1}];

  const activeJump = (t: number, jumps: JumpSpec[]) => {
    let pick: JumpSpec | null = null;
    for (const j of jumps) if (t >= j.takeoff - 0.6) pick = j;
    return pick;
  };

  const motionAt = (t: number, jumps: JumpSpec[]) => {
    const j = activeJump(t, jumps);
    return j ? jumpAt(t, j) : {y: 0, vy: 0, pose: {}, phase: 'idle', tPhys: 0};
  };

  const ORBI_X = vertical ? 0.45 : 0.55;
  const GHOST_X = vertical ? -0.75 : -0.85;
  const RULER_X = -0.15;
  const NOA: [number, number, number] = vertical ? [1.45, terrainHeight(1.45, -1.0), -1.0] : [2.0, terrainHeight(2.0, -0.7), -0.7];

  const ground = (x: number, z = 0) => terrainHeight(x, z);

  // --- Camera -----------------------------------------------------------------
  const f = (s: number) => Math.round(s * FPS);
  const CAMERA_WIDE: CameraKey[] = [
    {frame: 0, position: [7, 7.5, 17], target: [0, 1.2, -12], fov: 46},
    {frame: f(at('intro', 3.4)), position: [3.6, 1.8, 7.2], target: [0.4, 0.8, 0], fov: 42},
    {frame: f(at('question', 3.2)), position: [1.3, 1.15, 5.0], target: [0.5, 0.8, 0], fov: 40},
    {frame: f(at('earth', 0.6)), position: [-0.4, 1.0, 5.0], target: [-0.2, 0.8, 0], fov: 38},
    {frame: f(at('mars', 0.6)), position: [0.9, 1.15, 4.7], target: [0.2, 0.95, 0], fov: 40},
    {frame: f(at('mars', 2.6)), position: [1.7, 0.75, 4.3], target: [0.1, 1.25, 0], fov: 42},
    {frame: f(at('outro', 0)), position: [3.2, 2.0, 8.0], target: [0.4, 0.9, -1], fov: 42},
    {frame: f(voice.total), position: [5.5, 3.4, 13], target: [0.4, 1.2, -4], fov: 44},
  ];
  const CAMERA_TALL: CameraKey[] = [
    {frame: 0, position: [3.0, 3.0, 8.5], target: [0.3, 1.0, -1], fov: 60},
    {frame: f(at('intro', 2.5)), position: [2.2, 1.6, 6.0], target: [0.3, 1.0, 0], fov: 58},
    {frame: f(at('question', 2.5)), position: [1.0, 1.3, 5.0], target: [0.35, 1.0, 0], fov: 60},
    {frame: f(at('earth', 0.6)), position: [-0.2, 1.2, 4.9], target: [0.0, 1.05, 0], fov: 62},
    {frame: f(at('mars', 0.6)), position: [0.5, 1.3, 4.8], target: [0.2, 1.2, 0], fov: 62},
    {frame: f(at('mars', 2.6)), position: [1.0, 0.8, 4.6], target: [0.1, 1.45, 0], fov: 64},
    {frame: f(at('outro', 0)), position: [1.8, 1.8, 6.5], target: [0.3, 1.1, -0.5], fov: 60},
    {frame: f(voice.total), position: [3, 2.8, 9.5], target: [0.3, 1.3, -2], fov: 60},
  ];
  const CAMERA = vertical ? CAMERA_TALL : CAMERA_WIDE;

  // --- Overlay layout ---------------------------------------------------------
  const POS = vertical
    ? {
        card: {left: 60, top: 250} as React.CSSProperties,
        readout: {left: 60, top: 480, minWidth: 420} as React.CSSProperties,
        badge: 170,
        captions: {bottom: 430, size: 80, maxWords: 3},
      }
    : {
        card: {left: 70, top: 60} as React.CSSProperties,
        readout: {right: 70, top: 60, minWidth: 380} as React.CSSProperties,
        badge: 60,
        captions: {bottom: 90, size: 54, maxWords: 6},
      };

  // --- 3D props ---------------------------------------------------------------
  const Ruler: React.FC<{t: number}> = ({t}) => {
    const ticks = [];
    for (let i = 0; i <= 6; i++) {
      const big = i % 2 === 0;
      ticks.push(
        <Part key={i} spec={{kind: 'roundRect', w: big ? 0.12 : 0.07, h: 0.018, r: 0.008}} color="#1d1420" shade={null} outline={0} position={[big ? 0.02 : 0, i * 0.25, 0.012]} />,
      );
    }
    const show = Math.min(1, Math.max(0, (t - at('earth', 0.1)) / 0.4));
    if (show <= 0) return null;
    return (
      <group position={[RULER_X, ground(RULER_X, -0.25), -0.25]} scale={[1, show, 1]}>
        <Part spec={{kind: 'roundRect', w: 0.07, h: 1.55, r: 0.03}} color="#fff8ee" position={[0, 0.76, 0]} />
        {ticks}
        <Label3D text="1 m" position={[0.22, 1.0, 0.02]} height={0.13} />
        <Label3D text="0.5 m" position={[0.26, 0.5, 0.02]} height={0.13} />
      </group>
    );
  };

  /** Apex mark on the ruler: a coloured notch pointing toward the jumper, with the value. */
  const ApexMarker: React.FC<{side: -1 | 1; y: number; visible: number; color: string; text: string}> = ({side, y, visible, color, text}) =>
    visible > 0 ? (
      <group position={[RULER_X, y, -0.2]} scale={[visible, visible, 1]}>
        <Part spec={{kind: 'roundRect', w: 0.34, h: 0.035, r: 0.017}} color={color} shade={null} outline={0.012} position={[side * 0.17, 0, 0.03]} />
        <Label3D text={text} position={[side * 0.36, 0.11, 0.05]} height={0.16} bg={color} color="#1d1420" />
      </group>
    ) : null;

  const Scene: React.FC = () => {
    const frame = useCurrentFrame();
    const t = frame / FPS;

    const orbi = motionAt(t, orbiJumps);
    const ghost = motionAt(t, ghostJumps);
    const noa = motionAt(t, noaJumps);

    const ghostIn = Math.min(1, Math.max(0, (t - at('earth', -0.2)) / 0.35));
    const ghostOpacity = ghostIn; // used for labels
    const ghostScale = ghostIn < 1 ? 1 - Math.pow(1 - ghostIn, 3) * Math.cos(ghostIn * 9) : 1;

    // Noa: watches Orbi, points during the question, cheers at the end.
    const pointing = t > at('question', 0.3) && t < at('earth', 0);
    const cheering = t > at('outro', 0.1);
    const noaPose = pose({
      blink: blinkAt(t, 2),
      squash: breathe(t, 1) + (noa.pose.squash ?? 0),
      lookX: 0.8, // Noa is flipped: local +x faces Orbi
      lookY: Math.min(1, orbi.y * 0.8),
      armL: cheering ? 2.6 : 0.2,
      armR: pointing ? 1.5 : cheering ? 2.6 + 0.2 * Math.sin(t * 12) : 0.2,
      mouth: cheering ? 1 : 0.4,
      wobble: noa.pose.wobble ?? 0,
    });

    const orbiPose = pose({
      blink: orbi.phase === 'air' ? 0 : blinkAt(t, 0),
      squash: breathe(t) + (orbi.pose.squash ?? 0),
      lookX: t < at('question', 0.5) ? 0.2 : 0.5,
      ...orbi.pose,
    });
    const ghostPose = pose({squash: ghost.pose.squash ?? 0, ...ghost.pose, blink: blinkAt(t, 4)});

    const earthApexVis = Math.min(1, Math.max(0, (t - (ghostJumps[0].takeoff + EARTH_AIR / 2 / SLOW)) / 0.25));
    const marsApexVis = Math.min(1, Math.max(0, (t - (orbiJumps[0].takeoff + MARS_AIR / 2 / SLOW)) / 0.25));

    return (
      <CameraRig keys={CAMERA}>
        <MarsWorld />
        <BlobShadow position={[ORBI_X, ground(ORBI_X), 0]} height={orbi.y} size={0.42} />
        <Orbi position={[ORBI_X, ground(ORBI_X) + orbi.y, 0]} pose={orbiPose} />
        {ghostOpacity > 0 ? (
          <>
            <BlobShadow position={[GHOST_X, ground(GHOST_X), 0]} height={ghost.y} size={0.42} />
            <Orbi
              position={[GHOST_X, ground(GHOST_X) + ghost.y, -0.02]}
              pose={ghostPose}
              scale={ghostScale}
              palette={{body: '#cfe8ff', ring: '#4d9fff', limb: '#a9c8ec', accent: '#7fb2ff', visor: '#23406e'}}
            />
            <Label3D text="EARTH" position={[GHOST_X, ground(GHOST_X) + ghost.y + 1.2, 0]} height={0.2} bg="#cfe8ff" opacity={ghostOpacity} />
            <Label3D text="MARS" position={[ORBI_X, ground(ORBI_X) + orbi.y + 1.2, 0]} height={0.2} bg="#ffd2a8" opacity={ghostOpacity} />
          </>
        ) : null}
        <Ruler t={t} />
        <ApexMarker side={-1} y={ground(RULER_X, -0.25) + EARTH_APEX} visible={earthApexVis} color="#9cc8ff" text={`${EARTH_APEX.toFixed(2)} m`} />
        <ApexMarker side={1} y={ground(RULER_X, -0.25) + MARS_APEX} visible={marsApexVis} color="#ffb36b" text={`${MARS_APEX.toFixed(2)} m`} />
        <BlobShadow position={[NOA[0], NOA[1], NOA[2]]} height={noa.y} size={0.4} />
        <Noa position={[NOA[0], NOA[1] + noa.y, NOA[2]]} pose={noaPose} flip />
      </CameraRig>
    );
  };

  // --- HUD --------------------------------------------------------------------
  const Readout: React.FC = () => {
    const frame = useCurrentFrame();
    const t = frame / FPS;
    const o = motionAt(t, orbiJumps);
    const g = motionAt(t, ghostJumps);
    const slow = (o.phase === 'air' || o.phase === 'before') && activeJump(t, orbiJumps)?.timeScale === SLOW;
    const slowG = (g.phase === 'air' || g.phase === 'before') && activeJump(t, ghostJumps)?.timeScale === SLOW;
    const row = (label: string, value: string, color: string) => (
      <div style={{display: 'flex', justifyContent: 'space-between', gap: 28, fontSize: 30, fontWeight: 600}}>
        <span style={{color}}>{label}</span>
        <span style={{fontVariantNumeric: 'tabular-nums'}}>{value}</span>
      </div>
    );
    return (
      <>
        <Card from={at('intro', 0.4)} to={at('question', 0)} style={POS.card} accent="#ff8a3d">
          <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>SURFACE GRAVITY</div>
          <div style={{fontSize: 46, fontWeight: 700}}>Mars 3.72 m/s²</div>
          <div style={{fontSize: 30, fontWeight: 500}}>Earth 9.81 m/s² · ratio {(GRAVITY.mars / GRAVITY.earth).toFixed(2)}</div>
        </Card>
        <Card from={at('earth', 0)} style={POS.readout} accent="#4d9fff">
          <div style={{fontSize: 24, fontWeight: 600, opacity: 0.7, marginBottom: 6}}>SAME TAKE-OFF SPEED {V0.toFixed(2)} m/s</div>
          {row('Earth height', `${g.y.toFixed(2)} m`, '#2f6fd1')}
          {t >= at('mars', 0) ? row('Mars height', `${o.y.toFixed(2)} m`, '#d4621c') : null}
        </Card>
        <Card from={at('mars', 2.4)} to={TOGETHER - 0.4} style={POS.card} accent="#ffd23f">
          <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>JUMP HEIGHT</div>
          <div style={{fontSize: 50, fontWeight: 700}}>h = v² / 2g</div>
          <div style={{fontSize: 30, fontWeight: 500}}>
            {V0.toFixed(2)}² / (2 × 3.72) = {MARS_APEX.toFixed(2)} m
          </div>
        </Card>
        <Card from={TOGETHER - 0.4} style={POS.card} accent="#2ec4b6">
          <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>TIME IN THE AIR · T = 2v / g</div>
          <div style={{fontSize: 36, fontWeight: 700}}>
            Earth {EARTH_AIR.toFixed(2)} s · Mars {MARS_AIR.toFixed(2)} s
          </div>
          <div style={{fontSize: 30, fontWeight: 600, color: '#d4621c'}}>×{(MARS_AIR / EARTH_AIR).toFixed(1)} longer</div>
        </Card>
        {slow || slowG ? (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: POS.badge,
              transform: 'translateX(-50%)',
              fontFamily: FONT,
              fontWeight: 700,
              fontSize: 30,
              color: '#fff8ee',
              background: '#1d1420',
              padding: '8px 18px',
              borderRadius: 14,
              letterSpacing: 2,
            }}
          >
            SLOW MOTION ×{SLOW}
          </div>
        ) : null}
      </>
    );
  };

  /** On-screen text for the first seconds of a Short (different words from the spoken hook). */
  const HookTitle: React.FC = () => (
    <div style={{position: 'absolute', left: 0, right: 0, top: vertical ? 250 : 60, display: 'flex', justifyContent: 'center'}}>
      <Card from={0.05} to={at('hook', 0) + L['hook'].duration} style={{position: 'relative', textAlign: 'center', transformOrigin: 'top center'}} accent="#ff8a3d">
        <div style={{fontSize: vertical ? 70 : 56, fontWeight: 700, whiteSpace: 'nowrap'}}>EARTH vs MARS</div>
        <div style={{fontSize: vertical ? 44 : 34, fontWeight: 600, color: '#d4621c'}}>one jump, two planets</div>
      </Card>
    </div>
  );

  const Sound: React.FC = () => {
    const {fps} = useVideoConfig();
    const sfx = (src: string, time: number, volume: number) => (
      <Sequence from={Math.round(time * fps)} key={`${src}-${time}`}>
        <Audio src={staticFile(`sfx/${src}`)} volume={volume} />
      </Sequence>
    );
    const allJumps = [...orbiJumps, ...ghostJumps];
    return (
      <>
        <Audio src={staticFile('sfx/mars_wind.wav')} volume={0.18} />
        <Audio src={staticFile('sfx/pad.wav')} volume={0.1} />
        {(voice.lines as VoiceLine[]).map((l) => (
          <Sequence key={l.id} from={Math.round(l.start * fps)}>
            <Audio src={staticFile(l.file)} volume={1} />
          </Sequence>
        ))}
        {allJumps.map((j) => sfx('whoosh.wav', j.takeoff - 0.05, 0.35))}
        {allJumps.map((j) => sfx('thump.wav', landingTime(j) - 0.02, 0.3))}
      </>
    );
  };

  const MarsJump: React.FC = () => {
    const {width, height} = useVideoConfig();
    return (
      <AbsoluteFill style={{backgroundColor: '#f2c49a'}}>
        <ThreeCanvas width={width} height={height} flat gl={{antialias: true}} dpr={1}>
          <Scene />
        </ThreeCanvas>
        <Readout />
        <Captions lines={voice.lines as VoiceLine[]} {...POS.captions} />
        {has('hook') ? <HookTitle /> : null}
        <Sound />
      </AbsoluteFill>
    );
  };

  return {Component: MarsJump, duration};
  };
