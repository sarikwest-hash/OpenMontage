/** Character motion built on the physics module: anticipation → ballistic flight → damped landing. */
import {airTime, dampedSpring, verticalJump, walkingSpeed} from './physics';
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

export type WalkSpec = {
  /** Video time when walking starts / stops. */
  start: number;
  end: number;
  g: number;
  /** Hip height (m) — the pendulum length. */
  legLength: number;
  /** Froude number of the gait (0.25 relaxed walk, 0.5 brisk). */
  froude?: number;
  /** Half the angle between the legs at heel-strike (rad). */
  strideAngle?: number;
  /** Seconds to accelerate / decelerate. */
  ease?: number;
  /** Peak foot lift as a fraction of leg length. */
  liftRatio?: number;
  /** Half the distance between the hips (m). Front-facing cut-outs keep each foot
   * on its own side so the legs never cross; the stride is drawn as lift + a short slide. */
  hipHalfWidth?: number;
};

/**
 * Walk cycle from the inverted-pendulum model: speed from the Froude number,
 * step length from leg geometry, hip bob from the pendulum arc (hip is highest
 * at mid-stance), arms counter-swing. Returns distance walked and pose offsets.
 */
export const walkAt = (t: number, w: WalkSpec): {distance: number; speed: number; bob: number; pose: Partial<Pose>} => {
  const fr = w.froude ?? 0.25;
  const theta = w.strideAngle ?? 0.38;
  const ease = w.ease ?? 0.4;
  const v = walkingSpeed(w.g, w.legLength, fr);
  // Speed profile: linear ramps at both ends; distance is its exact integral.
  const tt = Math.min(Math.max(t, w.start), w.end) - w.start;
  const T = w.end - w.start;
  const e = Math.min(ease, T / 2);
  let distance: number;
  let speedFactor: number;
  if (tt < e) {
    distance = (v * tt * tt) / (2 * e);
    speedFactor = tt / e;
  } else if (tt < T - e) {
    distance = (v * e) / 2 + v * (tt - e);
    speedFactor = 1;
  } else {
    const r = T - tt;
    distance = v * (T - e) - (v * r * r) / (2 * e);
    speedFactor = r / e;
  }
  if (t <= w.start || t >= w.end) speedFactor = 0;
  const S = 2 * w.legLength * Math.sin(theta); // step length
  const lift = (w.liftRatio ?? 0.24) * w.legLength * Math.min(1, speedFactor * 1.5 + 0.2);
  // Planted-foot stepping: a stance foot stays fixed on the ground while the
  // hip passes over it (relative offset +S/2 -> -S/2), the other foot swings
  // forward from -S/2 to +S/2 along a lifted arc. Feet never slide.
  const footAt = (cycle: number) => {
    const u = cycle - Math.floor(cycle);
    if (u < 0.5) return {dx: S / 2 - 2 * S * u, lift: 0, stance: true};
    const k = (u - 0.5) / 0.5;
    const e = k * k * (3 - 2 * k);
    return {dx: -S / 2 + S * e, lift: lift * Math.sin(Math.PI * k), stance: false};
  };
  const c = distance / (2 * S);
  const spread = (w.hipHalfWidth ?? 0.1) * 0.45;
  const dxScale = Math.min(1, spread / (S / 2));
  const L0 = footAt(c);
  const R0 = footAt(c + 0.5);
  const L = {...L0, dx: L0.dx * dxScale};
  const R = {...R0, dx: R0.dx * dxScale};
  const stance = L.stance ? L : R;
  // Inverted pendulum over the stance foot: hip highest when it is right above the foot.
  const Lh = w.legLength;
  const sd = stance.dx / dxScale; // true stride geometry for the pendulum
  const bob = Math.sqrt(Math.max(0, Lh * Lh - sd * sd)) - Math.sqrt(Math.max(0, Lh * Lh - (S * S) / 4));
  const sway = Math.sin(2 * Math.PI * c); // weight shifts toward the stance side
  const moving = Math.min(1, speedFactor * 2);
  const k = (v: number) => v * moving;
  return {
    distance,
    speed: v * speedFactor,
    bob: k(bob),
    pose: {
      footLx: k(L.dx),
      footLy: k(L.lift),
      footRx: k(R.dx),
      footRy: k(R.lift),
      // Arms counter-swing: each arm follows the opposite foot.
      armL: 0.18 + k(R0.dx / S) * 0.6,
      armR: 0.18 - k(L0.dx / S) * 0.6,
      tilt: k(0.035 * sway) - 0.03 * speedFactor,
      squash: k(-bob * 0.15),
    },
  };
};
