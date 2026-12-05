/**
 * Noa — Orbi's human friend, a kid astronaut (~1.25 m tall), drawn in code.
 * Origin = between the feet.
 */
import React from 'react';
import {Part} from '../engine/cutout';
import {CharacterProps, CharacterRoot, placeLeg} from './rig';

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

export const Noa: React.FC<CharacterProps & {palette?: Partial<typeof NOA_PALETTE>}> = (props) => {
  const {pose: p, opacity = 1} = props;
  const c = {...NOA_PALETTE, ...props.palette};
  const common = {opacity, ink: c.ink};
  const eyeH = Math.max(0.1, 1 - p.blink);
  const lL = placeLeg(-0.09, 0.38, 0.26, p.legL, p.footLx, p.footLy, -0.02, 0.06);
  const lR = placeLeg(0.09, 0.38, 0.26, p.legR, p.footRx, p.footRy, 0.02, 0.06);
  return (
    <CharacterRoot {...props}>
      {/* backpack */}
      <Part {...common} spec={{kind: 'roundRect', w: 0.36, h: 0.42, r: 0.08}} color={c.pack} position={[-0.1, 0.7, Z(0)]} />
      {/* legs + boots */}
      <Part {...common} spec={{kind: 'capsule', length: 0.26, r: 0.075}} color={c.suit} position={[-0.09, 0.38, Z(1)]} rotation={lL.rotation} scale={[1, lL.scaleY]} />
      <Part {...common} spec={{kind: 'capsule', length: 0.26, r: 0.075}} color={c.suit} position={[0.09, 0.38, Z(1)]} rotation={lR.rotation} scale={[1, lR.scaleY]} />
      <Part {...common} spec={{kind: 'roundRect', w: 0.19, h: 0.1, r: 0.045}} color={c.boots} position={[lL.footX, lL.footY, Z(2)]} rotation={lL.footTilt} />
      <Part {...common} spec={{kind: 'roundRect', w: 0.19, h: 0.1, r: 0.045}} color={c.boots} position={[lR.footX, lR.footY, Z(2)]} rotation={lR.footTilt} />
      {/* back arm */}
      <Part {...common} spec={{kind: 'capsule', length: 0.28, r: 0.06}} color={c.suit} position={[-0.22, 0.8, Z(2)]} rotation={-p.armL} />
      {/* torso */}
      <Part {...common} spec={{kind: 'roundRect', w: 0.44, h: 0.5, r: 0.16}} color={c.suit} position={[0, 0.64, Z(3)]} />
      <Part {...common} spec={{kind: 'roundRect', w: 0.17, h: 0.12, r: 0.03}} color={c.accent} position={[0.05, 0.7, Z(4)]} outline={0.012} />
      <Part {...common} spec={{kind: 'circle', r: 0.018}} color="#ffd23f" shade={null} outline={0} position={[0.0, 0.7, Z(5)]} />
      <Part {...common} spec={{kind: 'circle', r: 0.018}} color="#ff6b6b" shade={null} outline={0} position={[0.06, 0.7, Z(5)]} />
      <Part {...common} spec={{kind: 'roundRect', w: 0.46, h: 0.06, r: 0.03}} color={c.accent} position={[0, 0.43, Z(4)]} />
      {/* helmet */}
      <group position={[0, 1.04, Z(5)]} rotation={[0, 0, p.wobble * 0.3]}>
        <Part {...common} spec={{kind: 'circle', r: 0.27}} color={c.suit} threshold={0.3} />
        {/* face through the visor */}
        <Part {...common} spec={{kind: 'ellipse', rx: 0.2, ry: 0.165}} color={c.skin} position={[0.02, -0.01, 0.012]} threshold={0.45} />
        <Part {...common} spec={{kind: 'arc', r0: 0.0, r1: 0.205, a0: 0.15, a1: Math.PI - 0.15}} color={c.hair} position={[0.02, 0.02, 0.016]} scale={[1, 0.75]} outline={0} />
        {/* eyes */}
        <group position={[-0.05 + p.lookX * 0.03, -0.02 + p.lookY * 0.02, 0.02]} scale={[1, eyeH, 1]}>
          <Part {...common} spec={{kind: 'ellipse', rx: 0.022, ry: 0.032}} color={c.ink} shade={null} outline={0} />
        </group>
        <group position={[0.08 + p.lookX * 0.03, -0.02 + p.lookY * 0.02, 0.02]} scale={[1, eyeH, 1]}>
          <Part {...common} spec={{kind: 'ellipse', rx: 0.022, ry: 0.032}} color={c.ink} shade={null} outline={0} />
        </group>
        {/* cheeks + mouth */}
        <Part {...common} spec={{kind: 'circle', r: 0.022}} color="#f29a8c" shade={null} outline={0} position={[-0.09, -0.07, 0.019]} />
        <Part {...common} spec={{kind: 'circle', r: 0.022}} color="#f29a8c" shade={null} outline={0} position={[0.13, -0.07, 0.019]} />
        <Part {...common} spec={{kind: 'arc', r0: 0.03, r1: 0.03 + 0.008 + p.mouth * 0.012, a0: Math.PI * 1.15, a1: Math.PI * 1.85}} color={c.ink} shade={null} outline={0} position={[0.015, -0.06, 0.02]} />
        {/* visor rim + glass glare */}
        <Part {...common} spec={{kind: 'arc', r0: 0.2, r1: 0.225, a0: 0, a1: Math.PI * 2}} color={c.accent} position={[0.02, -0.01, 0.022]} scale={[1, 0.83]} outline={0.01} />
        <Part {...common} spec={{kind: 'arc', r0: 0.15, r1: 0.175, a0: 1.8, a1: 2.5}} color="#ffffff" shade={null} outline={0} position={[0.02, -0.01, 0.026]} opacity={opacity * 0.6} />
      </group>
      {/* front arm */}
      <Part {...common} spec={{kind: 'capsule', length: 0.28, r: 0.06}} color={c.suit} position={[0.22, 0.8, Z(7)]} rotation={p.armR} />
      <Part {...common} spec={{kind: 'circle', r: 0.065}} color={c.accent} position={[0.22 + Math.sin(p.armR) * 0.3, 0.8 - Math.cos(p.armR) * 0.3, Z(7) + 0.005]} />
    </CharacterRoot>
  );
};
