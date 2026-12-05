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
};

export const NEUTRAL: Pose = {
  armL: 0.15,
  armR: 0.15,
  legL: 0,
  legR: 0,
  footLx: 0,
  footLy: 0,
  footRx: 0,
  footRy: 0,
  squash: 0,
  tilt: 0,
  lookX: 0,
  lookY: 0,
  blink: 0,
  wobble: 0,
  mouth: 0.3,
};

export const pose = (p: Partial<Pose>): Pose => ({...NEUTRAL, ...p});

/** Natural blinking: short blink every ~3.4 s, offset per character. */
export const blinkAt = (t: number, seed = 0) => {
  const period = 3.4 + (seed % 3) * 0.37;
  const local = (t + seed * 1.3) % period;
  return local < 0.12 ? Math.sin((local / 0.12) * Math.PI) : 0;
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
};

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
  children,
}) => {
  const cam = useCameraState();
  const dx = cam.position.x - position[0];
  const dz = cam.position.z - position[2];
  const yaw = Math.atan2(dx, dz) * billboard;
  const sy = 1 - p.squash;
  const sx = 1 / Math.sqrt(Math.max(0.2, sy));
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <group scale={[sx * scale * (flip ? -1 : 1), sy * scale, scale]}>
        <group rotation={[0, 0, p.tilt]}>{children}</group>
      </group>
    </group>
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
