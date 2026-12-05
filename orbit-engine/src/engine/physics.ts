/**
 * Real physics, closed-form. Every function is pure in time, so any frame can
 * be rendered on its own (Remotion renders frames in parallel and out of order).
 * Units: SI (metres, seconds, kg).
 */

/** Surface gravity, m/s^2 (NASA planetary fact sheets). */
export const GRAVITY = {
  earth: 9.80665,
  moon: 1.62,
  mars: 3.72076,
  venus: 8.87,
  jupiter: 24.79,
  saturn: 10.44,
  titan: 1.352,
  europa: 1.315,
  pluto: 0.62,
} as const;

export type Body = keyof typeof GRAVITY;

/** Take-off speed needed to reach `height` under gravity g: v = sqrt(2 g h). */
export const takeoffSpeed = (height: number, g: number) => Math.sqrt(2 * g * height);

/** Apex of a vertical launch: h = v^2 / 2g. */
export const apexHeight = (v0: number, g: number) => (v0 * v0) / (2 * g);

/** Time in the air for a vertical launch that lands at the same level: T = 2v/g. */
export const airTime = (v0: number, g: number) => (2 * v0) / g;

/** Time to fall from rest through height h: t = sqrt(2h/g). */
export const fallTime = (h: number, g: number) => Math.sqrt((2 * h) / g);

export type BallisticState = {
  /** Height above launch level (m), clamped at 0 after landing. */
  y: number;
  /** Vertical velocity (m/s), positive up. */
  vy: number;
  /** 'before' | 'air' | 'landed' */
  phase: 'before' | 'air' | 'landed';
  /** Seconds since landing (only meaningful when landed). */
  sinceLanding: number;
};

/** Vertical projectile y(t) = v0 t - g t^2 / 2, for t measured from take-off. */
export const verticalJump = (t: number, v0: number, g: number): BallisticState => {
  const T = airTime(v0, g);
  if (t < 0) return {y: 0, vy: 0, phase: 'before', sinceLanding: 0};
  if (t > T) return {y: 0, vy: 0, phase: 'landed', sinceLanding: t - T};
  return {y: v0 * t - 0.5 * g * t * t, vy: v0 - g * t, phase: 'air', sinceLanding: 0};
};

/** 2D projectile from origin: x = vx t, y = vy t - g t^2/2. */
export const projectile = (t: number, vx: number, vy: number, g: number) => ({
  x: vx * t,
  y: vy * t - 0.5 * g * t * t,
  vx,
  vy: vy - g * t,
});

/**
 * Under-damped spring (mass on spring), closed-form solution of
 * x'' + 2ζω x' + ω^2 x = 0 with x(0)=amplitude, x'(0)=0.
 * Used for squash on landing, antenna wobble, etc.
 */
export const dampedSpring = (t: number, amplitude: number, freqHz: number, zeta: number) => {
  if (t < 0) return 0;
  const w = 2 * Math.PI * freqHz;
  const z = Math.min(zeta, 0.999);
  const wd = w * Math.sqrt(1 - z * z);
  const decay = Math.exp(-z * w * t);
  return amplitude * decay * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
};

/** Kepler's third law: T = 2π sqrt(a^3 / GM). a in metres, GM in m^3/s^2. */
export const orbitalPeriod = (a: number, GM: number) => 2 * Math.PI * Math.sqrt((a * a * a) / GM);

/** Circular orbit position at time t (radians measured from +x). */
export const circularOrbit = (t: number, radius: number, period: number, phase = 0) => {
  const th = phase + (2 * Math.PI * t) / period;
  return {x: radius * Math.cos(th), z: radius * Math.sin(th), angle: th};
};

/**
 * Walking as an inverted pendulum. Animals and people pick a walking speed at
 * roughly the same Froude number Fr = v^2 / (g L) ≈ 0.25 and switch to running
 * (or Moon-style loping) near Fr ≈ 0.5. So lower gravity = slower natural walk.
 */
export const walkingSpeed = (g: number, legLength: number, froude = 0.25) => Math.sqrt(froude * g * legLength);

/** Highest walking speed before the stance leg can no longer hold you down (Fr = 1). */
export const maxWalkSpeed = (g: number, legLength: number) => Math.sqrt(g * legLength);

/**
 * Drop from rest at height h0 with restitution e (fraction of speed kept per
 * impact). Exact piecewise-parabolic solution; returns height, velocity and
 * the time of the latest impact (for squash, dust and camera shake).
 */
export const bouncingDrop = (t: number, h0: number, g: number, e: number, maxBounces = 8) => {
  if (t < 0) return {y: h0, vy: 0, lastImpact: -Infinity, impactSpeed: 0, bounce: -1};
  let t0 = Math.sqrt((2 * h0) / g); // first impact
  if (t < t0) return {y: h0 - 0.5 * g * t * t, vy: -g * t, lastImpact: -Infinity, impactSpeed: 0, bounce: -1};
  let v = g * t0 * e; // take-off speed after the first impact
  let impactSpeed = g * t0;
  for (let b = 0; b < maxBounces; b++) {
    const T = (2 * v) / g;
    if (t < t0 + T || b === maxBounces - 1) {
      const s = Math.min(t - t0, T);
      return {y: Math.max(0, v * s - 0.5 * g * s * s), vy: v - g * s, lastImpact: t0, impactSpeed, bounce: b};
    }
    t0 += T;
    impactSpeed = v;
    v *= e;
  }
  return {y: 0, vy: 0, lastImpact: t0, impactSpeed, bounce: maxBounces};
};
