/**
 * Noa — Orbi's human friend, a kid astronaut (~1.25 m tall), drawn in code.
 * Origin = between the feet.
 */
import React from 'react';
import {Part, shadeOf} from '../engine/cutout';
import {Emotes} from './emotes';
import {CharacterProps, CharacterRoot, Pose, STRIDE_SCALE, View, placeLeg, useView} from './rig';

export const NOA_PALETTE = {
  suit: '#ecebf4',
  accent: '#7b5cff',
  skin: '#f1c7a5',
  hair: '#3a2a5c',
  visorGlass: '#bfe9ff',
  pack: '#a9a6b8',
  boots: '#4b3f72',
  ink: '#1d1420',
};

const Z = (n: number) => n * 0.012;

type Palette = typeof NOA_PALETTE;

type FaceLayout = {fx: number; rx: number; eyes: number[]; cheeks: number[]; mouth: number; rimSx: number};

const LAYOUT: Record<
  View,
  {
    face: FaceLayout | null;
    torsoW: number;
    pack: {x: number; w: number; front: boolean};
    panel: {x: number; w: number} | null;
    hips: {near: number; far: number};
    arms: {near: number; far: number | null};
    rimEdge: number | null;
  }
> = {
  front: {face: {fx: 0.02, rx: 0.2, eyes: [-0.05, 0.08], cheeks: [-0.09, 0.13], mouth: 0.015, rimSx: 1}, torsoW: 0.44, pack: {x: -0.1, w: 0.36, front: false}, panel: {x: 0.05, w: 0.17}, hips: {near: 0.09, far: -0.09}, arms: {near: 0.22, far: -0.22}, rimEdge: null},
  q3: {face: {fx: 0.08, rx: 0.17, eyes: [0.02, 0.135], cheeks: [0.17], mouth: 0.09, rimSx: 0.85}, torsoW: 0.38, pack: {x: -0.2, w: 0.26, front: false}, panel: {x: 0.11, w: 0.13}, hips: {near: 0.05, far: -0.07}, arms: {near: 0.15, far: -0.19}, rimEdge: null},
  side: {face: {fx: 0.14, rx: 0.12, eyes: [0.175], cheeks: [0.13], mouth: 0.2, rimSx: 0.6}, torsoW: 0.3, pack: {x: -0.21, w: 0.2, front: false}, panel: null, hips: {near: 0.02, far: -0.02}, arms: {near: 0.0, far: null}, rimEdge: null},
  q3back: {face: null, torsoW: 0.38, pack: {x: -0.05, w: 0.32, front: true}, panel: null, hips: {near: 0.06, far: -0.07}, arms: {near: 0.17, far: -0.2}, rimEdge: 0.235},
  back: {face: null, torsoW: 0.44, pack: {x: 0, w: 0.36, front: true}, panel: null, hips: {near: 0.09, far: -0.09}, arms: {near: 0.22, far: -0.22}, rimEdge: null},
};

const NoaMouth: React.FC<{p: Pose; x: number; sx: number; c: Palette; common: {opacity: number; ink: string}}> = ({p, x, sx, c, common}) => {
  const pos: [number, number, number] = [x, -0.06, 0.02];
  switch (p.expr) {
    case 'shock':
      return <Part {...common} spec={{kind: 'ellipse', rx: 0.026, ry: 0.036}} color="#5a1a2a" shade={null} outline={0.008} position={[x, -0.075, 0.02]} scale={[sx, 1]} />;
    case 'grin':
    case 'proud':
      return <Part {...common} spec={{kind: 'arc', r0: 0.0, r1: 0.042, a0: Math.PI * 1.08, a1: Math.PI * 1.92}} color="#5a1a2a" shade={null} outline={0.008} position={[x, -0.045, 0.02]} scale={[sx, 1]} />;
    case 'worried':
      return <Part {...common} spec={{kind: 'arc', r0: 0.022, r1: 0.032, a0: 0.35, a1: Math.PI - 0.35}} color={c.ink} shade={null} outline={0} position={[x, -0.1, 0.02]} scale={[sx, 1]} />;
    case 'angry':
      return <Part {...common} spec={{kind: 'roundRect', w: 0.05, h: 0.012, r: 0.006}} color={c.ink} shade={null} outline={0} position={[x, -0.085, 0.02]} rotation={-0.12} scale={[sx, 1]} />;
    case 'smug':
      return <Part {...common} spec={{kind: 'arc', r0: 0.026, r1: 0.036, a0: Math.PI * 1.3, a1: Math.PI * 1.85}} color={c.ink} shade={null} outline={0} position={[x + 0.01, -0.055, 0.02]} rotation={0.2} scale={[sx, 1]} />;
    default:
      return <Part {...common} spec={{kind: 'arc', r0: 0.03, r1: 0.03 + 0.008 + p.mouth * 0.012, a0: Math.PI * 1.15, a1: Math.PI * 1.85}} color={c.ink} shade={null} outline={0} position={pos} scale={[sx, 1]} />;
  }
};

const NoaBody: React.FC<{p: Pose; c: Palette; opacity: number}> = ({p, c, opacity}) => {
  const view = useView();
  const L = LAYOUT[view];
  const common = {opacity, ink: c.ink};
  const eyeH = Math.max(0.1, 1 - p.blink);
  const k = STRIDE_SCALE[view];
  const profile = view === 'side' || view === 'q3' || view === 'q3back';
  const farSuit = shadeOf(c.suit, 0.14);
  const farBoot = shadeOf(c.boots, 0.2);
  const bootW = view === 'side' ? 0.23 : 0.19;
  const bootOff = view === 'side' ? 0.045 : view === 'q3' ? 0.025 : 0.02;
  const near = placeLeg(L.hips.near, 0.38, 0.26, profile ? 0 : p.legR, p.footRx * k, p.footRy, bootOff, 0.06);
  const far = placeLeg(L.hips.far, 0.38, 0.26, profile ? 0 : p.legL, p.footLx * k, p.footLy, profile ? bootOff : -0.02, 0.06);
  const nearArm = profile ? p.armSwing : p.armR;
  const farArm = profile ? -p.armSwing : -p.armL;
  const pack = (
    <Part {...common} spec={{kind: 'roundRect', w: L.pack.w, h: 0.42, r: 0.08}} color={c.pack} position={[L.pack.x, 0.7, Z(L.pack.front ? 4.5 : 0)]} />
  );
  const f = L.face;
  return (
    <>
      {!L.pack.front ? pack : null}
      {/* legs + boots: far first */}
      <Part {...common} spec={{kind: 'capsule', length: 0.26, r: 0.075}} color={profile ? farSuit : c.suit} position={[L.hips.far, 0.38, Z(1)]} rotation={far.rotation} scale={[1, far.scaleY]} />
      <Part {...common} spec={{kind: 'roundRect', w: bootW, h: 0.1, r: 0.045}} color={profile ? farBoot : c.boots} position={[far.footX, far.footY, Z(1.5)]} rotation={far.footTilt} />
      <Part {...common} spec={{kind: 'capsule', length: 0.26, r: 0.075}} color={c.suit} position={[L.hips.near, 0.38, Z(2)]} rotation={near.rotation} scale={[1, near.scaleY]} />
      <Part {...common} spec={{kind: 'roundRect', w: bootW, h: 0.1, r: 0.045}} color={c.boots} position={[near.footX, near.footY, Z(2.5)]} rotation={near.footTilt} />
      {/* far arm */}
      {L.arms.far !== null ? (
        <Part {...common} spec={{kind: 'capsule', length: 0.28, r: 0.06}} color={profile ? farSuit : c.suit} position={[L.arms.far, 0.8, Z(view === 'back' ? 6.5 : 2.8)]} rotation={farArm} />
      ) : null}
      {/* torso */}
      <Part {...common} spec={{kind: 'roundRect', w: L.torsoW, h: 0.5, r: 0.15}} color={c.suit} position={[0, 0.64, Z(3)]} />
      {L.panel ? (
        <>
          <Part {...common} spec={{kind: 'roundRect', w: L.panel.w, h: 0.12, r: 0.03}} color={c.accent} position={[L.panel.x, 0.7, Z(4)]} outline={0.012} />
          <Part {...common} spec={{kind: 'circle', r: 0.018}} color="#ffd23f" shade={null} outline={0} position={[L.panel.x - L.panel.w * 0.28, 0.7, Z(4.4)]} />
          <Part {...common} spec={{kind: 'circle', r: 0.018}} color="#ff6b6b" shade={null} outline={0} position={[L.panel.x + L.panel.w * 0.08, 0.7, Z(4.4)]} />
        </>
      ) : null}
      <Part {...common} spec={{kind: 'roundRect', w: L.torsoW + 0.02, h: 0.06, r: 0.03}} color={c.accent} position={[0, 0.43, Z(4)]} />
      {L.pack.front ? pack : null}
      {/* helmet */}
      <group position={[0, 1.04, Z(5)]} rotation={[0, 0, p.wobble * 0.3]} scale={[1 + 0.1 * p.bonk, 1 + 0.1 * p.bonk, 1]}>
        <Part {...common} spec={{kind: 'circle', r: 0.27}} color={c.suit} threshold={0.3} />
        {f ? (
          <>
            <Part {...common} spec={{kind: 'ellipse', rx: f.rx, ry: 0.165}} color={c.skin} position={[f.fx, -0.01, 0.012]} threshold={0.45} />
            <Part {...common} spec={{kind: 'arc', r0: 0.0, r1: 0.205, a0: 0.15, a1: Math.PI - 0.15}} color={c.hair} position={[f.fx, 0.02, 0.016]} scale={[f.rx / 0.2, 0.75]} outline={0} />
            {f.eyes.map((ex, i) => {
              const inner = ex < f.fx ? 1 : -1;
              const ox = ex + p.lookX * 0.03;
              const oy = -0.02 + p.lookY * 0.02;
              const sq = i === 0 && f.eyes.length > 1 && view === 'q3' ? 0.8 : 1;
              const browRot = {worried: 0.45, angry: -0.5, shock: 0.1, smug: i === 1 ? 0.25 : -0.1, happy: 0.08, grin: 0.08, proud: 0.15, neutral: 0}[p.expr] * inner;
              const browY = {shock: 0.085, worried: 0.06, angry: 0.035, smug: i === 1 ? 0.075 : 0.045, happy: 0.06, grin: 0.06, proud: 0.065, neutral: 0.055}[p.expr];
              const happyEyes = p.expr === 'happy' || p.expr === 'grin' || p.expr === 'proud';
              const eyeS = p.expr === 'shock' ? 1.35 : p.expr === 'worried' ? 1.12 : 1;
              const lid = p.expr === 'smug' || p.expr === 'angry' ? 0.6 : 1;
              return (
                <group key={i}>
                  {happyEyes ? (
                    <Part {...common} spec={{kind: 'arc', r0: 0.02, r1: 0.032, a0: 0.2, a1: Math.PI - 0.2}} color={c.ink} shade={null} outline={0} position={[ox, oy - 0.012, 0.02]} scale={[sq, 1]} />
                  ) : (
                    <group position={[ox, oy, 0.02]} scale={[sq * eyeS, eyeH * eyeS * lid, 1]}>
                      <Part {...common} spec={{kind: 'ellipse', rx: 0.022, ry: 0.032}} color={c.ink} shade={null} outline={0} />
                      {eyeS > 1.2 ? <Part {...common} spec={{kind: 'circle', r: 0.008}} color="#ffffff" shade={null} outline={0} position={[-0.007, 0.012, 0.002]} /> : null}
                    </group>
                  )}
                  <Part {...common} spec={{kind: 'roundRect', w: 0.05, h: 0.013, r: 0.0065}} color={c.hair} shade={null} outline={0} position={[ox, oy + browY, 0.021]} rotation={browRot} scale={[sq, 1]} />
                </group>
              );
            })}
            {f.cheeks.map((cx, i) => (
              <Part key={i} {...common} spec={{kind: 'circle', r: 0.022}} color="#f29a8c" shade={null} outline={0} position={[cx, -0.07, 0.019]} />
            ))}
            <NoaMouth p={p} x={f.mouth} sx={view === 'side' ? 0.6 : 1} c={c} common={common} />
            <Part {...common} spec={{kind: 'arc', r0: 0.2, r1: 0.225, a0: 0, a1: Math.PI * 2}} color={c.accent} position={[f.fx, -0.01, 0.022]} scale={[f.rimSx, 0.83]} outline={0.01} />
            <Part {...common} spec={{kind: 'arc', r0: 0.15, r1: 0.175, a0: 1.8, a1: 2.5}} color="#ffffff" shade={null} outline={0} position={[f.fx, -0.01, 0.026]} scale={[f.rimSx, 1]} opacity={opacity * 0.6} />
          </>
        ) : null}
        {L.rimEdge !== null ? (
          <Part {...common} spec={{kind: 'ellipse', rx: 0.03, ry: 0.16}} color={c.accent} position={[L.rimEdge, -0.01, 0.02]} outline={0.01} />
        ) : null}
        {view === 'back' ? (
          <Part {...common} spec={{kind: 'roundRect', w: 0.05, h: 0.4, r: 0.025}} color={c.accent} shade={null} outline={0.01} position={[0, 0.0, 0.02]} />
        ) : null}
      </group>
      {f ? <Emotes p={p} hx={f.fx} hy={1.04} r={0.27} /> : null}
      {/* near arm + glove */}
      <Part {...common} spec={{kind: 'capsule', length: 0.28, r: 0.06}} color={c.suit} position={[L.arms.near, 0.8, Z(7)]} rotation={nearArm} />
      <Part {...common} spec={{kind: 'circle', r: 0.065}} color={c.accent} position={[L.arms.near + Math.sin(nearArm) * 0.3, 0.8 - Math.cos(nearArm) * 0.3, Z(7) + 0.005]} />
    </>
  );
};

export const Noa: React.FC<CharacterProps & {palette?: Partial<Palette>}> = (props) => {
  const c = {...NOA_PALETTE, ...props.palette};
  return (
    <CharacterRoot {...props}>
      <NoaBody p={props.pose} c={c} opacity={props.opacity ?? 1} />
    </CharacterRoot>
  );
};
