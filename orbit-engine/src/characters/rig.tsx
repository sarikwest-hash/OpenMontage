import React from 'react';
import * as THREE from 'three';
import {useCameraState} from '../engine/camera';

export type Pose = {
  /** Arm raise angles in radians: 0 = hanging down, positive = raised outward (both sides). */
  armL: number;
  armR: number;
  legL: number;
  legR: number;
  /** Foot offsets from rest (m): horizontal step offset and lift off the ground. Used by walk cycles. */
  footLx: number;
  footLy: number;
  footRx: number;
  footRy: number;
  /** Fore/aft arm swing (rad, + = near arm forward). Used in profile views. */
  armSwing: number;
  /** +squash flattens, -squash stretches (volume is preserved). */
  squash: number;
  /** Body lean in radians. */
  tilt: number;
  /** Eye direction, -1..1. */
  lookX: number;
  lookY: number;
  /** 0 = open, 1 = closed. */
  blink: number;
  /** Antenna / hair wobble in radians. */
  wobble: number;
  /** 0 = neutral, 1 = big smile / open mouth. */
  mouth: number;
  /** Facial expression (brows, eyes, mouth, emotion effects). Additive to the approved designs. */
  expr: Expr;
  /** Head "bonk" pop on an expression change: damped spring, 1 at the change, decays to 0. */
  bonk: number;
  /** Seconds since the current expression started (drives sweat drops, "!" pops, steam). */
  exprT: number;
};

export type Expr = 'neutral' | 'happy' | 'grin' | 'shock' | 'worried' | 'smug' | 'angry' | 'proud';

export const NEUTRAL: Pose = {
  armL: 0.15,
  armR: 0.15,
  legL: 0,
  legR: 0,
  footLx: 0,
  footLy: 0,
  footRx: 0,
  footRy: 0,
  armSwing: 0,
  squash: 0,
  tilt: 0,
  lookX: 0,
  lookY: 0,
  blink: 0,
  wobble: 0,
  mouth: 0.3,
  expr: 'neutral',
  bonk: 0,
  exprT: 10,
};

export const pose = (p: Partial<Pose>): Pose => ({...NEUTRAL, ...p});

/** Natural blinking: short blink every ~3.4 s, offset per character. */
export const blinkAt = (t: number, seed = 0) => {
  const period = 3.4 + (seed % 3) * 0.37;
  const local = (t + seed * 1.3) % period;
  return local < 0.12 ? Math.sin((local / 0.12) * Math.PI) : 0;
};

/**
 * Expression track: [[seconds, expr], ...]. Returns the expression at time t,
 * the time since it started, and a damped "bonk" pop (head scale) on every change,
 * the way cartoon faces snap between emotions on stressed words.
 */
export const exprAt = (t: number, keys: [number, Expr][]): Pick<Pose, 'expr' | 'bonk' | 'exprT'> => {
  let cur: [number, Expr] = [-10, 'neutral'];
  for (const k of keys) if (t >= k[0]) cur = k;
  const dt = t - cur[0];
  const w = 2 * Math.PI * 3.2;
  const bonk = cur[0] < 0 || dt > 1.5 ? 0 : Math.exp(-0.35 * w * dt) * Math.cos(w * 0.94 * dt);
  return {expr: cur[1], bonk, exprT: dt};
};

/** Gentle idle breathing as a tiny squash/stretch. */
export const breathe = (t: number, seed = 0) => 0.015 * Math.sin(t * 2.1 + seed);

export type CharacterProps = {
  position: [number, number, number];
  pose: Pose;
  /** 1 = full face camera, 0 = fixed in world. */
  billboard?: number;
  flip?: boolean;
  opacity?: number;
  scale?: number;
  /**
   * Direction the character faces in the world (rad around +y; 0 = toward +z,
   * π/2 = toward +x). When set, the drawing is chosen from 8 directions
   * (front, 3/4, side, 3/4 back, back + mirrors) from where the camera is.
   */
  heading?: number;
  /** Force a view (turnaround sheets). */
  view?: View;
};

export type View = 'front' | 'q3' | 'side' | 'q3back' | 'back';

/** Per-view multiplier for foot travel in local x (front/back views keep feet from crossing). */
export const STRIDE_SCALE: Record<View, number> = {front: 0.3, q3: 0.7, side: 1, q3back: 0.7, back: 0.3};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Which drawing to use: `rel` is the camera's azimuth around the character
 * measured from the direction the character faces. Also returns whether to
 * mirror so the character's front points the right way on screen.
 */
export const viewFor = (heading: number, camAzimuth: number): {view: View; flip: boolean} => {
  const rel = wrap(camAzimuth - heading);
  const a = Math.abs(rel);
  const step = Math.PI / 8;
  const view: View = a < step ? 'front' : a < 3 * step ? 'q3' : a < 5 * step ? 'side' : a < 7 * step ? 'q3back' : 'back';
  // Screen-x of the facing direction is -sin(rel); drawings face local +x.
  const flip = -Math.sin(rel) < 0;
  return {view, flip};
};

export const ViewContext = React.createContext<View>('front');
export const useView = () => React.useContext(ViewContext);

/**
 * Places a flat character in the world: feet at `position`, yaw partly
 * turned toward the camera (paper-theatre feel), squash/stretch around the feet.
 */
export const CharacterRoot: React.FC<CharacterProps & {children: React.ReactNode}> = ({
  position,
  pose: p,
  billboard = 0.85,
  flip = false,
  scale = 1,
  heading,
  view: forcedView,
  children,
}) => {
  const cam = useCameraState();
  const dx = cam.position.x - position[0];
  const dz = cam.position.z - position[2];
  const az = Math.atan2(dx, dz);
  let view: View = forcedView ?? 'front';
  let mirrored = flip;
  let yaw = az * billboard;
  if (heading !== undefined) {
    const v = viewFor(heading, az);
    view = forcedView ?? v.view;
    mirrored = v.flip;
    yaw = az; // the chosen drawing already shows the right angle: face the camera fully
  }
  const sy = (1 - p.squash) * (1 + 0.06 * p.bonk);
  const sx = 1 / Math.sqrt(Math.max(0.2, sy));
  return (
    <ViewContext.Provider value={view}>
      <group position={position} rotation={[0, yaw, 0]}>
        <group scale={[sx * scale * (mirrored ? -1 : 1), sy * scale, scale]}>
          <group rotation={[0, 0, p.tilt]}>{children}</group>
        </group>
      </group>
    </ViewContext.Provider>
  );
};

/** Soft contact shadow on the ground; fades and spreads with height (inverse-square-ish). */
export const BlobShadow: React.FC<{position: [number, number, number]; height: number; size?: number}> = ({
  position,
  height,
  size = 0.45,
}) => {
  const k = 1 / (1 + height * 1.2);
  const texture = React.useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(40,10,10,1)');
    grad.addColorStop(0.55, 'rgba(40,10,10,0.55)');
    grad.addColorStop(1, 'rgba(40,10,10,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  }, []);
  const s = size * (1 + height * 0.35);
  return (
    <mesh position={[position[0], position[1] + 0.01, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[s * 2, s * 1.2]} />
      <meshBasicMaterial map={texture} transparent opacity={0.5 * k} depthWrite={false} />
    </mesh>
  );
};

/**
 * Two-bone-free leg placement: the leg is a straight capsule from the hip to
 * the ankle, so a lifted foot shortens it (reads as a bent knee in flat style).
 * Returns the capsule rotation/scale and where to draw the foot.
 */
export const placeLeg = (
  hipX: number,
  hipY: number,
  length: number,
  angle: number,
  dx: number,
  lift: number,
  footOffsetX: number,
  footBaseY: number,
) => {
  const ex = hipX + Math.sin(angle) * length + dx;
  const ey = hipY - Math.cos(angle) * length + lift;
  const vx = ex - hipX;
  const vy = hipY - ey;
  return {
    rotation: Math.atan2(vx, vy),
    scaleY: Math.max(0.55, Math.hypot(vx, vy) / length),
    footX: ex + footOffsetX,
    footY: footBaseY + (ey - (hipY - length)),
    // Toe tips up a little while the foot swings forward.
    footTilt: lift > 0.005 ? Math.sign(dx || 1) * Math.min(0.35, lift * 4) : 0,
  };
};
