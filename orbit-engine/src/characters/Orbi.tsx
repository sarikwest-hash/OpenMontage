/**
 * Orbi — the Mind Orbit hero, drawn entirely in code.
 * A small round explorer bot (~1 m tall) with a planetary ring around its body,
 * one big visor eye and a glowing antenna. Origin = between the feet.
 *
 * Five drawings (front, 3/4, side, 3/4 back, back); the other three directions
 * are mirrors. Turned drawings face local +x.
 */
import React from 'react';
import {Part, shadeOf} from '../engine/cutout';
import {Emotes} from './emotes';
import {CharacterProps, CharacterRoot, Pose, STRIDE_SCALE, View, placeLeg, useView} from './rig';

export const ORBI_PALETTE = {
  body: '#f3eee2',
  ring: '#2ec4b6',
  visor: '#1b2a4a',
  eye: '#8ef6ff',
  accent: '#ff8a3d',
  limb: '#d9d2c3',
  ink: '#1d1420',
};

type Palette = typeof ORBI_PALETTE;

const Z = (n: number) => n * 0.012;

/** Per-view layout: where the face, limbs and ring sit as the bot turns. */
const LAYOUT: Record<
  View,
  {
    face: {x: number; rx: number; eyeRx: number} | null;
    ring: {rot: number; sy: number};
    antennaX: number;
    hips: {near: number; far: number};
    arms: {near: number; far: number | null};
    badge: [number, number] | null;
    backPanel: boolean;
  }
> = {
  front: {face: {x: 0.03, rx: 0.175, eyeRx: 0.052}, ring: {rot: -0.22, sy: 0.3}, antennaX: 0.02, hips: {near: 0.11, far: -0.11}, arms: {near: 0.27, far: -0.27}, badge: [-0.12, 0.36], backPanel: false},
  q3: {face: {x: 0.14, rx: 0.14, eyeRx: 0.044}, ring: {rot: -0.14, sy: 0.22}, antennaX: -0.01, hips: {near: 0.06, far: -0.09}, arms: {near: 0.21, far: -0.26}, badge: [-0.03, 0.35], backPanel: false},
  side: {face: {x: 0.255, rx: 0.075, eyeRx: 0.024}, ring: {rot: -0.05, sy: 0.09}, antennaX: -0.05, hips: {near: 0.01, far: -0.02}, arms: {near: 0.0, far: null}, badge: null, backPanel: false},
  q3back: {face: null, ring: {rot: 0.14, sy: 0.22}, antennaX: -0.04, hips: {near: 0.07, far: -0.08}, arms: {near: 0.24, far: -0.22}, badge: null, backPanel: true},
  back: {face: null, ring: {rot: 0.22, sy: 0.3}, antennaX: -0.02, hips: {near: 0.11, far: -0.11}, arms: {near: 0.27, far: -0.27}, badge: null, backPanel: true},
};

/** Visor display: one eye, a "brow" bar and a mouth, all drawn as light on the dark visor. */
const OrbiFace: React.FC<{p: Pose; c: Palette; common: {opacity: number; ink: string}; faceX: number; nudge: number; rx: number; eyeRx: number; eyeH: number}> = ({
  p, c, common, faceX, nudge, rx, eyeRx, eyeH,
}) => {
  const k = rx / 0.175;
  const ex = faceX + nudge + p.lookX * 0.06 * k;
  const ey = 0.585 + p.lookY * 0.035;
  const mx = faceX + nudge;
  const happy = p.expr === 'happy' || p.expr === 'grin' || p.expr === 'proud';
  const eyeS = p.expr === 'shock' ? 1.3 : p.expr === 'worried' ? 1.1 : 1;
  const lid = p.expr === 'smug' || p.expr === 'angry' ? 0.55 : 1;
  const brow = {worried: [0.1, 0.3], angry: [0.075, -0.35], shock: [0.12, 0], smug: [0.1, 0.25], proud: [0.105, 0], happy: [0.1, 0], grin: [0.1, 0], neutral: null}[p.expr];
  const glow = {...common};
  return (
    <>
      {happy ? (
        <Part {...glow} spec={{kind: 'arc', r0: eyeRx * 0.9, r1: eyeRx * 0.9 + 0.022, a0: 0.25, a1: Math.PI - 0.25}} color={c.eye} shade={null} outline={0} position={[ex, ey - 0.02, Z(6)]} scale={[1, 1.1]} />
      ) : (
        <group position={[ex, ey - (lid < 1 ? 0.015 : 0), Z(6)]} scale={[eyeS, eyeH * eyeS * lid, 1]}>
          <Part {...glow} spec={{kind: 'ellipse', rx: eyeRx, ry: 0.07}} color={c.eye} shade={null} outline={0} />
          <Part {...glow} spec={{kind: 'circle', r: Math.min(0.018, eyeRx * 0.4)}} color="#ffffff" shade={null} outline={0} position={[-eyeRx * 0.3, 0.025, 0.004]} />
        </group>
      )}
      {brow ? (
        <Part {...glow} spec={{kind: 'roundRect', w: eyeRx * 2.2, h: 0.016, r: 0.008}} color={c.eye} shade={null} outline={0} position={[ex, ey + brow[0] * (p.expr === 'shock' ? 1.05 : 1), Z(6)]} rotation={brow[1]} />
      ) : null}
      {p.expr === 'shock' ? (
        <Part {...glow} spec={{kind: 'ellipse', rx: 0.026 * k, ry: 0.026}} color={c.eye} shade={null} outline={0} position={[mx, 0.49, Z(6)]} />
      ) : p.expr === 'worried' || p.expr === 'angry' ? (
        <Part {...glow} spec={{kind: 'arc', r0: 0.03, r1: 0.044, a0: 0.4, a1: Math.PI - 0.4}} color={c.eye} shade={null} outline={0} position={[mx, 0.47, Z(6)]} scale={[k, 1]} />
      ) : happy ? (
        <Part {...glow} spec={{kind: 'arc', r0: 0.0, r1: 0.04 + (p.expr === 'grin' ? 0.01 : 0), a0: Math.PI * 1.08, a1: Math.PI * 1.92}} color={c.eye} shade={null} outline={0} position={[mx, 0.515, Z(6)]} scale={[k, 1]} />
      ) : p.expr === 'smug' ? (
        <Part {...glow} spec={{kind: 'arc', r0: 0.03, r1: 0.043, a0: Math.PI * 1.3, a1: Math.PI * 1.85}} color={c.eye} shade={null} outline={0} position={[mx + 0.01, 0.52, Z(6)]} rotation={0.2} scale={[k, 1]} />
      ) : (
        <Part {...glow} spec={{kind: 'roundRect', w: (0.05 + p.mouth * 0.06) * k, h: 0.012 + p.mouth * 0.02, r: 0.006}} color={c.eye} shade={null} outline={0} position={[mx, 0.495, Z(6)]} />
      )}
    </>
  );
};

const OrbiBody: React.FC<{p: Pose; c: Palette; opacity: number}> = ({p, c, opacity}) => {
  const view = useView();
  const L = LAYOUT[view];
  const common = {opacity, ink: c.ink};
  const eyeH = Math.max(0.08, 1 - p.blink);
  const k = STRIDE_SCALE[view];
  const profile = view === 'side' || view === 'q3' || view === 'q3back';
  const farLimb = shadeOf(c.limb, 0.16);
  const farFoot = shadeOf(c.accent, 0.16);
  // In profile views the near leg is drawn in front of the far leg, which is darker.
  const near = placeLeg(L.hips.near, 0.25, 0.17, profile ? 0 : p.legR, p.footRx * k, p.footRy, 0.03, 0.05);
  const far = placeLeg(L.hips.far, 0.25, 0.17, profile ? 0 : p.legL, p.footLx * k, p.footLy, profile ? 0.03 : -0.03, 0.05);
  const nearArmRot = profile ? p.armSwing : p.armR;
  const farArmRot = profile ? -p.armSwing : -p.armL;
  const faceX = L.face?.x ?? 0;
  const sideNudge = view === 'side' ? 0.012 : 0;
  return (
    <>
      {/* far leg + foot */}
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.055}} color={profile ? farLimb : c.limb} position={[L.hips.far, 0.25, Z(0)]} rotation={far.rotation} scale={[1, far.scaleY]} />
      <Part {...common} spec={{kind: 'ellipse', rx: profile ? 0.095 : 0.085, ry: 0.045}} color={profile ? farFoot : c.accent} position={[far.footX, far.footY, Z(0.5)]} rotation={far.footTilt} />
      {/* near leg + foot (behind the body in every view) */}
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.055}} color={c.limb} position={[L.hips.near, 0.25, Z(1)]} rotation={near.rotation} scale={[1, near.scaleY]} />
      <Part {...common} spec={{kind: 'ellipse', rx: profile ? 0.095 : 0.085, ry: 0.045}} color={c.accent} position={[near.footX, near.footY, Z(1.5)]} rotation={near.footTilt} />
      {/* back half of the ring */}
      <Part {...common} spec={{kind: 'arc', r0: 0.4, r1: 0.455, a0: 0, a1: Math.PI}} color={c.ring} position={[0, 0.52, Z(2)]} rotation={L.ring.rot} scale={[1, L.ring.sy]} />
      {/* far arm (behind body) */}
      {L.arms.far !== null ? (
        <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.045}} color={profile ? farLimb : c.limb} position={[L.arms.far, 0.5, Z(2.5)]} rotation={farArmRot} />
      ) : null}
      {/* antenna */}
      <group position={[L.antennaX, 0.8, Z(3)]} rotation={[0, 0, p.wobble]}>
        <Part {...common} spec={{kind: 'capsule', length: 0.15, r: 0.014}} color={c.limb} position={[0, 0.15, 0]} />
        <Part {...common} spec={{kind: 'circle', r: 0.045}} color={c.accent} shade={null} position={[0, 0.17, 0.004]} />
      </group>
      {/* near arm behind the body in front/back views */}
      {!profile ? (
        <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.045}} color={c.limb} position={[L.arms.near, 0.5, Z(3)]} rotation={nearArmRot} />
      ) : null}
      {/* body */}
      <Part {...common} spec={{kind: 'circle', r: 0.31}} color={c.body} position={[0, 0.52, Z(4)]} threshold={0.3} />
      {L.badge ? (
        <Part {...common} spec={{kind: 'circle', r: 0.05}} color={c.accent} position={[L.badge[0], L.badge[1], Z(5)]} outline={0.012} scale={[view === 'q3' ? 0.8 : 1, 1]} />
      ) : null}
      {L.backPanel ? (
        <group position={[view === 'q3back' ? -0.07 : 0, 0.55, Z(5)]} scale={[view === 'q3back' ? 0.75 : 1, 1, 1]}>
          <Part {...common} spec={{kind: 'roundRect', w: 0.24, h: 0.17, r: 0.04}} color={c.accent} outline={0.012} />
          {[-0.04, 0, 0.04].map((y) => (
            <Part key={y} {...common} spec={{kind: 'roundRect', w: 0.15, h: 0.014, r: 0.007}} color={shadeOf(c.accent, 0.35)} shade={null} outline={0} position={[0, y, 0.004]} />
          ))}
        </group>
      ) : null}
      {/* visor, eye, mouth */}
      {L.face ? (
        <>
          <Part {...common} spec={{kind: 'ellipse', rx: L.face.rx, ry: 0.13}} color={c.visor} shade={null} position={[faceX, 0.58, Z(5)]} />
          <OrbiFace p={p} c={c} common={common} faceX={faceX} nudge={sideNudge} rx={L.face.rx} eyeRx={L.face.eyeRx} eyeH={eyeH} />
          <Part {...common} spec={{kind: 'arc', r0: 0.12, r1: 0.145, a0: 1.9, a1: 2.6}} color="#ffffff" shade={null} outline={0} position={[faceX, 0.58, Z(6)]} scale={[1.2 * (L.face.rx / 0.175), 0.85]} opacity={opacity * 0.55} />
        </>
      ) : null}
      {L.face ? <Emotes p={p} hx={faceX} hy={0.62} r={0.3} /> : null}
      {/* near arm in front of the body in profile views */}
      {profile ? (
        <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.045}} color={c.limb} position={[L.arms.near, 0.5, Z(7)]} rotation={nearArmRot} />
      ) : null}
      {/* front half of the ring */}
      <Part {...common} spec={{kind: 'arc', r0: 0.4, r1: 0.455, a0: Math.PI, a1: Math.PI * 2}} color={c.ring} position={[0, 0.52, Z(8)]} rotation={L.ring.rot} scale={[1, L.ring.sy]} />
    </>
  );
};

export const Orbi: React.FC<CharacterProps & {palette?: Partial<Palette>}> = (props) => {
  const c = {...ORBI_PALETTE, ...props.palette};
  return (
    <CharacterRoot {...props}>
      <OrbiBody p={props.pose} c={c} opacity={props.opacity ?? 1} />
    </CharacterRoot>
  );
};
