/** Character motion built on the physics module: anticipation → ballistic flight → damped landing. */
import {airTime, dampedSpring, verticalJump} from './physics';
import type {Pose} from '../characters/rig';

export type JumpSpec = {
  /** Video time (s) of take-off. */
  takeoff: number;
  /** Take-off speed (m/s). */
  v0: number;
  /** Gravity (m/s^2). */
  g: number;
  /** Physics seconds per video second (0.5 = slow motion ×0.5). */
  timeScale?: number;
  /** Crouch duration before take-off, in physics seconds. */
  crouch?: number;
};

/** Video time at which the jumper lands. */
export const landingTime = (j: JumpSpec) => j.takeoff + airTime(j.v0, j.g) / (j.timeScale ?? 1);

/** Height + pose offsets for a jump at video time t. */
export const jumpAt = (t: number, j: JumpSpec): {y: number; vy: number; pose: Partial<Pose>; phase: string; tPhys: number} => {
  const scale = j.timeScale ?? 1;
  const crouch = j.crouch ?? 0.22;
  const tp = (t - j.takeoff) * scale;
  const s = verticalJump(tp, j.v0, j.g);
  if (s.phase === 'before') {
    const k = Math.min(1, Math.max(0, (tp + crouch) / crouch));
    const e = k * k * (3 - 2 * k);
    return {y: 0, vy: 0, phase: 'before', tPhys: tp, pose: {squash: 0.2 * e, armL: 0.15 - 0.55 * e, armR: 0.15 - 0.55 * e}};
  }
  if (s.phase === 'air') {
    const v = s.vy / j.v0; // +1 at take-off, -1 at landing
    return {
      y: s.y,
      vy: s.vy,
      phase: 'air',
      tPhys: tp,
      pose: {
        // Stretch along the motion, proportional to speed (squash & stretch from velocity).
        squash: -0.14 * Math.abs(v),
        armL: 0.6 + 1.6 * Math.max(0, 1 - Math.abs(v)),
        armR: 0.6 + 1.6 * Math.max(0, 1 - Math.abs(v)),
        legL: -0.25 * (1 - Math.abs(v)),
        legR: 0.25 * (1 - Math.abs(v)),
        mouth: 1,
        // Antenna lags behind acceleration: under constant g it simply leans against velocity.
        wobble: 0.25 * v,
      },
    };
  }
  // Landed: impact squash rings out as an under-damped spring (physics time, so slow-mo stays consistent).
  const ring = dampedSpring(s.sinceLanding, 0.24, 2.4, 0.32);
  return {
    y: 0,
    vy: 0,
    phase: 'landed',
    tPhys: tp,
    pose: {squash: ring, armL: 0.15 + ring * 2, armR: 0.15 + ring * 2, wobble: -ring * 1.8, mouth: 0.6},
  };
};
