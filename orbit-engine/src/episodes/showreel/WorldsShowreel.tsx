/**
 * Engine showreel (no narration): Mars system from orbit, then the same walk
 * on Earth and on the Moon, with gait speed from the Froude-number model.
 */
import React from 'react';
import {AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {CameraKey, CameraRig} from '../../engine/camera';
import {GRAVITY, walkingSpeed} from '../../engine/physics';
import {WalkSpec, walkAt} from '../../engine/motion';
import {Card, FONT} from '../../engine/overlay';
import {BlobShadow, blinkAt, pose} from '../../characters/rig';
import {Orbi} from '../../characters/Orbi';
import {Noa} from '../../characters/Noa';
import {EARTH, MOON, Planetscape, Theme, groundHeight} from '../../worlds/Planetscape';
import {MARS_SYSTEM, MarsOrbit} from '../../worlds/MarsOrbit';

import voice from './voice.generated.json';
import {Captions, VoiceLine} from '../../engine/overlay';

const FPS = 30;
// Shot lengths follow the narration: each cut lands 0.5 s before its line starts.
const LINES = voice.lines as VoiceLine[];
const cut = (i: number) => LINES[i].start - 0.5;
const ORBIT_S = cut(1);
const EARTH_S = cut(2) - cut(1);
const MOON_S = voice.total - cut(2);
export const SHOWREEL_DURATION = Math.ceil(voice.total * FPS);

const HOURS_PER_SECOND = 3;

const OrbitShot: React.FC = () => {
  const keys: CameraKey[] = [
    {frame: 0, position: [-6, 7, 34], target: [0, 0, 0], fov: 38},
    {frame: Math.round(ORBIT_S * FPS), position: [18, 9, 26], target: [1, 0, 0], fov: 36},
  ];
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1920} height={1080} flat gl={{antialias: true}} dpr={1}>
        <CameraRig keys={keys}>
          <MarsOrbit hoursPerSecond={HOURS_PER_SECOND} moonScale={60} />
        </CameraRig>
      </ThreeCanvas>
      <Card from={0.4} style={{left: 70, top: 60}} accent="#ffb36b">
        <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>MARS AND ITS MOONS · REAL ORBITS</div>
        <div style={{fontSize: 36, fontWeight: 700}}>
          Phobos {MARS_SYSTEM.phobos.periodHours} h · Deimos {MARS_SYSTEM.deimos.periodHours} h
        </div>
        <div style={{fontSize: 26, fontWeight: 500}}>
          time-lapse ×{HOURS_PER_SECOND * 3600} · moons drawn ×60 larger
        </div>
      </Card>
    </AbsoluteFill>
  );
};

const WalkShot: React.FC<{theme: Theme; g: number; label: string; accent: string; length: number}> = ({theme, g, label, accent, length: WALK_S}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const noaWalk: WalkSpec = {start: 0.6, end: WALK_S - 0.4, g, legLength: 0.38, hipHalfWidth: 0.09};
  const orbiWalk: WalkSpec = {start: 0.6, end: WALK_S - 0.4, g, legLength: 0.25, hipHalfWidth: 0.11};
  const nw = walkAt(t, noaWalk);
  const ow = walkAt(t, orbiWalk);
  const x0 = -1.6;
  const noaX = x0 + nw.distance;
  const orbiX = x0 - 0.9 + ow.distance;
  const endN = x0 + walkAt(WALK_S, noaWalk).distance;
  const keys: CameraKey[] = [
    {frame: 0, position: [x0 + 0.2, 1.3, 5.6], target: [x0 + 0.4, 0.7, 0], fov: 40},
    {frame: Math.round(WALK_S * FPS), position: [endN + 0.4, 1.3, 5.2], target: [endN - 0.2, 0.7, 0], fov: 40},
  ];
  const vN = walkingSpeed(g, 0.38);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1920} height={1080} flat gl={{antialias: true}} dpr={1}>
        <CameraRig keys={keys}>
          <Planetscape theme={theme} />
          <BlobShadow position={[noaX, groundHeight(theme, noaX, 0), 0]} height={0} size={0.4} />
          <Noa
            position={[noaX, groundHeight(theme, noaX, 0) + nw.bob, 0]}
            pose={pose({...nw.pose, blink: blinkAt(t, 1), lookX: 0.3, mouth: 0.5})}
            heading={Math.PI / 2}
          />
          <BlobShadow position={[orbiX, groundHeight(theme, orbiX, 0.4), 0.4]} height={0} size={0.35} />
          <Orbi
            position={[orbiX, groundHeight(theme, orbiX, 0.4) + ow.bob, 0.4]}
            pose={pose({...ow.pose, blink: blinkAt(t, 3), lookX: 0.3, wobble: Math.sin(t * 6) * 0.1})}
            heading={Math.PI / 2}
          />
        </CameraRig>
      </ThreeCanvas>
      <Card from={0.3} style={{left: 70, top: 60}} accent={accent}>
        <div style={{fontSize: 26, fontWeight: 600, opacity: 0.7}}>{label} · g = {g.toFixed(2)} m/s²</div>
        <div style={{fontSize: 44, fontWeight: 700}}>v = √(0.25 · g · L)</div>
        <div style={{fontSize: 30, fontWeight: 500}}>Noa's natural walk: {vN.toFixed(2)} m/s</div>
      </Card>
    </AbsoluteFill>
  );
};

export const WorldsShowreel: React.FC = () => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{backgroundColor: '#04050c', fontFamily: FONT}}>
      <Sequence durationInFrames={Math.round(ORBIT_S * fps)}>
        <OrbitShot />
      </Sequence>
      <Sequence from={Math.round(cut(1) * fps)} durationInFrames={Math.round(EARTH_S * fps)}>
        <WalkShot theme={EARTH} g={GRAVITY.earth} label="EARTH" accent="#4d9fff" length={EARTH_S} />
      </Sequence>
      <Sequence from={Math.round(cut(2) * fps)} durationInFrames={Math.round(MOON_S * fps)}>
        <WalkShot theme={MOON} g={GRAVITY.moon} label="MOON" accent="#bdbdc2" length={MOON_S} />
      </Sequence>
      <Captions lines={LINES} />
      <Audio src={staticFile('sfx/pad.wav')} volume={0.12} />
      {LINES.map((l) => (
        <Sequence key={l.id} from={Math.round(l.start * fps)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
