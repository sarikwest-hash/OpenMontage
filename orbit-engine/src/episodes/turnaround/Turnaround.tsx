/**
 * Character turnaround sheets (8 directions from 5 drawings + mirrors) and a
 * turntable shot where the camera orbits the heroes and the engine picks the
 * drawing for each angle automatically.
 */
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CameraKey, CameraRig} from '../../engine/camera';
import {Card, FONT, Label3D} from '../../engine/overlay';
import {BlobShadow, NEUTRAL, View, blinkAt, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';
import {EARTH, Planetscape} from '../../worlds/Planetscape';

const DIRECTIONS: {view: View; flip: boolean; label: string}[] = [
  {view: 'front', flip: false, label: 'FRONT'},
  {view: 'q3', flip: false, label: '3/4'},
  {view: 'side', flip: false, label: 'SIDE'},
  {view: 'q3back', flip: false, label: '3/4 BACK'},
  {view: 'back', flip: false, label: 'BACK'},
  {view: 'q3back', flip: true, label: '3/4 BACK'},
  {view: 'side', flip: true, label: 'SIDE'},
  {view: 'q3', flip: true, label: '3/4'},
];

export const TurnaroundSheet: React.FC<{who: 'orbi' | 'noa'}> = ({who}) => {
  const spacing = who === 'orbi' ? 1.05 : 0.85;
  const height = who === 'orbi' ? 1.05 : 1.35;
  const width = spacing * DIRECTIONS.length;
  // Telephoto camera far away = almost no perspective, like a drawn model sheet.
  const dist = 40;
  const visible = Math.max(height * 1.45, (width * 1.04) / (2400 / 700)); // vertical extent that fits all 8
  const fov = (2 * Math.atan(visible / 2 / dist) * 180) / Math.PI;
  const keys: CameraKey[] = [{frame: 0, position: [0, height * 0.5 - 0.08, dist], target: [0, height * 0.5 - 0.08, 0], fov}];
  const Char = who === 'orbi' ? Orbi : Noa;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#fff8ee, #f3e6d3)'}}>
      <ThreeCanvas width={2400} height={700} flat gl={{antialias: true}} dpr={1} camera={{fov}}>
        <CameraRig keys={keys}>
          {DIRECTIONS.map((d, i) => {
            const x = -width / 2 + spacing * (i + 0.5);
            return (
              <group key={i}>
                <Char position={[x, 0, 0]} pose={pose({mouth: 0.4})} view={d.view} flip={d.flip} billboard={0} />
                <Label3D text={d.label} position={[x, -0.14, 0.1]} height={0.1} />
              </group>
            );
          })}
          <mesh position={[0, -0.003, -0.2]}>
            <planeGeometry args={[width + 1, 0.006]} />
            <meshBasicMaterial color="#1d1420" />
          </mesh>
        </CameraRig>
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 40, top: 26, fontFamily: FONT, fontWeight: 700, fontSize: 48, color: '#1d1420'}}>
        {who === 'orbi' ? 'ORBI · turnaround' : 'NOA · turnaround'}
      </div>
    </AbsoluteFill>
  );
};

export const TURNTABLE_DURATION = 10 * 30;

/** Camera flies a full circle around the heroes; the drawings switch with the angle. */
export const Turntable: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const keys: CameraKey[] = Array.from({length: 13}, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const r = 4.2 - 0.6 * Math.sin(a * 2);
    return {frame: Math.round((i / 12) * TURNTABLE_DURATION), position: [Math.sin(a) * r, 1.1 + 0.4 * Math.sin(a), Math.cos(a) * r] as [number, number, number], target: [0, 0.65, 0] as [number, number, number], fov: 40};
  });
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1920} height={1080} flat gl={{antialias: true}} dpr={1}>
        <CameraRig keys={keys}>
          <Planetscape theme={EARTH} />
          <BlobShadow position={[-0.45, 0, 0]} height={0} size={0.38} />
          <Orbi position={[-0.45, 0, 0]} pose={pose({...NEUTRAL, blink: blinkAt(t, 0)})} heading={0.25} />
          <BlobShadow position={[0.5, 0, -0.1]} height={0} size={0.38} />
          <Noa position={[0.5, 0, -0.1]} pose={pose({blink: blinkAt(t, 2), mouth: 0.5})} heading={-0.25} />
        </CameraRig>
      </ThreeCanvas>
      <Card from={0.3} style={{left: 70, top: 60}} accent="#2ec4b6">
        <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>ORBIT ENGINE · 8-DIRECTION CHARACTERS</div>
        <div style={{fontSize: 34, fontWeight: 700}}>The camera picks the drawing</div>
      </Card>
    </AbsoluteFill>
  );
};
