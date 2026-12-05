/**
 * Orbi — the Mind Orbit hero, drawn entirely in code.
 * A small round explorer bot (~1 m tall) with a planetary ring around its body,
 * one big visor eye and a glowing antenna. Origin = between the feet.
 */
import React from 'react';
import {Part} from '../engine/cutout';
import {CharacterProps, CharacterRoot, placeLeg} from './rig';

export const ORBI_PALETTE = {
  body: '#f3eee2',
  ring: '#2ec4b6',
  visor: '#1b2a4a',
  eye: '#8ef6ff',
  accent: '#ff8a3d',
  limb: '#d9d2c3',
  ink: '#1d1420',
};

const Z = (n: number) => n * 0.012;

export const Orbi: React.FC<CharacterProps & {palette?: Partial<typeof ORBI_PALETTE>}> = (props) => {
  const {pose: p, opacity = 1} = props;
  const c = {...ORBI_PALETTE, ...props.palette};
  const common = {opacity, ink: c.ink};
  const eyeH = Math.max(0.08, 1 - p.blink);
  const lL = placeLeg(-0.11, 0.25, 0.17, p.legL, p.footLx, p.footLy, -0.02, 0.05);
  const lR = placeLeg(0.11, 0.25, 0.17, p.legR, p.footRx, p.footRy, 0.02, 0.05);
  return (
    <CharacterRoot {...props}>
      {/* legs */}
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.055}} color={c.limb} position={[-0.11, 0.25, Z(0)]} rotation={lL.rotation} scale={[1, lL.scaleY]} />
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.055}} color={c.limb} position={[0.11, 0.25, Z(0)]} rotation={lR.rotation} scale={[1, lR.scaleY]} />
      {/* feet */}
      <Part {...common} spec={{kind: 'ellipse', rx: 0.085, ry: 0.045}} color={c.accent} position={[lL.footX, lL.footY, Z(1)]} rotation={lL.footTilt} />
      <Part {...common} spec={{kind: 'ellipse', rx: 0.085, ry: 0.045}} color={c.accent} position={[lR.footX, lR.footY, Z(1)]} rotation={lR.footTilt} />
      {/* back half of the ring (behind the body) */}
      <Part {...common} spec={{kind: 'arc', r0: 0.4, r1: 0.455, a0: 0, a1: Math.PI}} color={c.ring} position={[0, 0.52, Z(1)]} rotation={-0.22} scale={[1, 0.3]} />
      {/* arms (behind body) */}
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.045}} color={c.limb} position={[-0.27, 0.5, Z(2)]} rotation={-p.armL} />
      <Part {...common} spec={{kind: 'capsule', length: 0.17, r: 0.045}} color={c.limb} position={[0.27, 0.5, Z(2)]} rotation={p.armR} />
      {/* antenna */}
      <group position={[0.02, 0.8, Z(2)]} rotation={[0, 0, p.wobble]}>
        <Part {...common} spec={{kind: 'capsule', length: 0.15, r: 0.014}} color={c.limb} position={[0, 0.15, 0]} />
        <Part {...common} spec={{kind: 'circle', r: 0.045}} color={c.accent} shade={null} position={[0, 0.17, 0.004]} />
      </group>
      {/* body */}
      <Part {...common} spec={{kind: 'circle', r: 0.31}} color={c.body} position={[0, 0.52, Z(3)]} threshold={0.3} />
      {/* belly badge */}
      <Part {...common} spec={{kind: 'circle', r: 0.05}} color={c.accent} position={[-0.12, 0.36, Z(4)]} outline={0.012} />
      {/* visor */}
      <Part {...common} spec={{kind: 'ellipse', rx: 0.175, ry: 0.13}} color={c.visor} shade={null} position={[0.03, 0.58, Z(4)]} />
      {/* eye */}
      <group position={[0.03 + p.lookX * 0.06, 0.585 + p.lookY * 0.035, Z(5)]} scale={[1, eyeH, 1]}>
        <Part {...common} spec={{kind: 'ellipse', rx: 0.052, ry: 0.07}} color={c.eye} shade={null} outline={0} />
        <Part {...common} spec={{kind: 'circle', r: 0.018}} color="#ffffff" shade={null} outline={0} position={[-0.017, 0.025, 0.004]} />
      </group>
      {/* mouth: a little light bar that widens */}
      <Part {...common} spec={{kind: 'roundRect', w: 0.05 + p.mouth * 0.06, h: 0.012 + p.mouth * 0.02, r: 0.01}} color={c.eye} shade={null} outline={0} position={[0.03, 0.495, Z(5)]} />
      {/* glass highlight */}
      <Part {...common} spec={{kind: 'arc', r0: 0.12, r1: 0.145, a0: 1.9, a1: 2.6}} color="#ffffff" shade={null} outline={0} position={[0.03, 0.58, Z(5)]} scale={[1.2, 0.85]} opacity={opacity * 0.55} />
      {/* front half of the ring */}
      <Part {...common} spec={{kind: 'arc', r0: 0.4, r1: 0.455, a0: Math.PI, a1: Math.PI * 2}} color={c.ring} position={[0, 0.52, Z(6)]} rotation={-0.22} scale={[1, 0.3]} />
    </CharacterRoot>
  );
};
