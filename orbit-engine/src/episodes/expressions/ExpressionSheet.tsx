/** Model sheet of the expression set (additive to the approved designs): front view, 8 emotions each. */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CameraKey, CameraRig} from '../../engine/camera';
import {FONT, Label3D} from '../../engine/overlay';
import {Expr, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';

const EXPRS: Expr[] = ['neutral', 'happy', 'grin', 'proud', 'smug', 'worried', 'shock', 'angry'];

export const ExpressionSheet: React.FC = () => {
  const spacing = 0.95;
  const width = spacing * EXPRS.length;
  const dist = 40;
  const visible = 3.7;
  const fov = (2 * Math.atan(visible / 2 / dist) * 180) / Math.PI;
  const keys: CameraKey[] = [{frame: 0, position: [0, 1.4, dist], target: [0, 1.4, 0], fov}];
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#fff8ee, #f3e6d3)'}}>
      <ThreeCanvas width={2400} height={1000} flat gl={{antialias: true}} dpr={1} camera={{fov}}>
        <CameraRig keys={keys}>
          {EXPRS.map((e, i) => {
            const x = -width / 2 + spacing * (i + 0.5);
            // exprT = 0.35 s: effects caught mid-animation, like a drawn sheet
            const p = pose({expr: e, exprT: 0.35, mouth: 0.4, armL: e === 'shock' ? 2.4 : 0.15, armR: e === 'proud' ? 2.2 : 0.15});
            return (
              <group key={e}>
                <Noa position={[x, 1.55, 0]} pose={p} view="front" billboard={0} />
                <Orbi position={[x, 0.15, 0]} pose={p} view="front" billboard={0} />
                <Label3D text={e.toUpperCase()} position={[x, 0.02, 0.1]} height={0.1} />
              </group>
            );
          })}
        </CameraRig>
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 40, top: 20, fontFamily: FONT, fontWeight: 700, fontSize: 44, color: '#1d1420'}}>ORBI & NOA · expressions</div>
    </AbsoluteFill>
  );
};
