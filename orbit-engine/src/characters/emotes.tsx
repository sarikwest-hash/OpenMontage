/**
 * Cartoon emotion effects drawn next to a character's head, in the character's
 * local plane. They read the expression and the time since it started, so they
 * pop in on the change and animate as a pure function of time.
 *  - worried / shock: sweat drop that slides down and falls (gravity, g given)
 *  - shock: "!" that springs up above the head
 *  - angry: two steam puffs that rise and fade
 *  - proud / smug: a little sparkle
 */
import React from 'react';
import {Part} from '../engine/cutout';
import {Pose} from './rig';

const INK = '#1d1420';

const Sweat: React.FC<{t: number; x: number; y: number; r: number; g: number}> = ({t, x, y, r, g}) => {
  const period = 1.1;
  const local = t % period;
  // slides along the head for 0.45 s, then falls freely
  const slide = Math.min(local, 0.45);
  const fall = Math.max(0, local - 0.45);
  const dy = -slide * 0.18 * r * 4 - 0.5 * g * 0.12 * fall * fall;
  const op = local < 0.08 ? local / 0.08 : local > 0.8 ? Math.max(0, 1 - (local - 0.8) / 0.3) : 1;
  const s = r * 0.32;
  return (
    <group position={[x, y + dy, 0.03]}>
      <Part spec={{kind: 'circle', r: s}} color="#8fd3ff" shade="#4fa8e0" outline={0.01} opacity={op} />
      <Part spec={{kind: 'poly', points: [[-s * 0.92, -s * 0.35], [s * 0.92, -s * 0.35], [0, s * 0.9]]}} color="#8fd3ff" shade={null} outline={0} position={[0, s * 0.95, 0.002]} opacity={op} />
      <Part spec={{kind: 'circle', r: s * 0.28}} color="#ffffff" shade={null} outline={0} position={[-s * 0.35, s * 0.2, 0.004]} opacity={op} />
    </group>
  );
};

const Exclaim: React.FC<{t: number; x: number; y: number; r: number}> = ({t, x, y, r}) => {
  if (t > 1.6) return null;
  const w = 2 * Math.PI * 2.6;
  const pop = 1 - Math.exp(-0.3 * w * t) * Math.cos(w * t);
  const op = t > 1.3 ? 1 - (t - 1.3) / 0.3 : 1;
  return (
    <group position={[x, y + 0.08 * pop * r * 4, 0.04]} scale={[pop, pop, 1]} rotation={[0, 0, 0.15]}>
      <Part spec={{kind: 'roundRect', w: r * 0.22, h: r * 0.75, r: r * 0.1}} color="#ff4d4d" outline={0.014} ink={INK} position={[0, r * 0.35, 0]} opacity={op} />
      <Part spec={{kind: 'circle', r: r * 0.12}} color="#ff4d4d" outline={0.014} ink={INK} position={[0, -r * 0.25, 0]} opacity={op} />
    </group>
  );
};

const Steam: React.FC<{t: number; x: number; y: number; r: number}> = ({t, x, y, r}) => (
  <>
    {[0, 0.35].map((off, i) => {
      const local = (t + off) % 0.7;
      const k = local / 0.7;
      const s = r * (0.18 + 0.25 * k);
      return (
        <Part key={i} spec={{kind: 'circle', r: s}} color="#f4f4f4" shade="#cfcfd8" outline={0.01} position={[x + (i ? -1 : 1) * r * (0.9 + 0.4 * k), y + r * (0.2 + 1.1 * k), 0.03]} opacity={1 - k} />
      );
    })}
  </>
);

const Sparkle: React.FC<{t: number; x: number; y: number; r: number}> = ({t, x, y, r}) => {
  if (t > 1.2) return null;
  const s = Math.sin(Math.min(1, t / 1.2) * Math.PI) * r * 0.3;
  return (
    <group position={[x, y, 0.04]} rotation={[0, 0, 0.15 + t * 0.5]}>
      <Part spec={{kind: 'roundRect', w: s * 0.35, h: s * 2, r: s * 0.17}} color="#ffe45c" shade={null} outline={0.008} />
      <Part spec={{kind: 'roundRect', w: s * 2, h: s * 0.35, r: s * 0.17}} color="#ffe45c" shade={null} outline={0.008} position={[0, 0, 0.002]} />
    </group>
  );
};

/** Emotion effects around a head centred at (hx, hy) with radius r (local units). */
export const Emotes: React.FC<{p: Pose; hx: number; hy: number; r: number; g?: number}> = ({p, hx, hy, r, g = 9.81}) => {
  const t = p.exprT;
  return (
    <>
      {p.expr === 'worried' || p.expr === 'shock' ? <Sweat t={t} x={hx + r * 0.95} y={hy + r * 0.45} r={r} g={g} /> : null}
      {p.expr === 'shock' ? <Exclaim t={t} x={hx + r * 0.25} y={hy + r * 1.45} r={r} /> : null}
      {p.expr === 'angry' ? <Steam t={t} x={hx} y={hy + r * 0.7} r={r} /> : null}
      {p.expr === 'proud' || p.expr === 'smug' ? <Sparkle t={t} x={hx - r * 1.05} y={hy + r * 0.85} r={r} /> : null}
    </>
  );
};
