import React, {createContext, useContext, useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';

export type Vec3 = [number, number, number];

export type CameraKey = {
  /** Frame at which the camera reaches this key. */
  frame: number;
  position: Vec3;
  target: Vec3;
  fov?: number;
};

export type CameraState = {position: THREE.Vector3; target: THREE.Vector3; fov: number};

/** Smoothstep-like ease (quintic), zero velocity and acceleration at both ends. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

const lerpVec = (keys: CameraKey[], i: number, t: number, pick: (k: CameraKey) => Vec3): THREE.Vector3 => {
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[Math.min(keys.length - 1, i + 1)];
  const k3 = keys[Math.min(keys.length - 1, i + 2)];
  const out = new THREE.Vector3();
  for (let a = 0; a < 3; a++) {
    out.setComponent(a, catmull(pick(k0)[a], pick(k1)[a], pick(k2)[a], pick(k3)[a], t));
  }
  return out;
};

/**
 * Deterministic camera path: Catmull-Rom spline through keys, eased per
 * segment, plus a small "operator" drift (sum of incommensurate sines) so the
 * shot never feels locked off. Pure function of frame.
 */
export const cameraAt = (keys: CameraKey[], frame: number, handheld = 0.03): CameraState => {
  const sorted = keys;
  let i = 0;
  while (i < sorted.length - 2 && frame >= sorted[i + 1].frame) i++;
  const a = sorted[i];
  const b = sorted[Math.min(i + 1, sorted.length - 1)];
  const span = Math.max(1, b.frame - a.frame);
  const t = ease(Math.min(1, Math.max(0, (frame - a.frame) / span)));
  const position = lerpVec(sorted, i, t, (k) => k.position);
  const target = lerpVec(sorted, i, t, (k) => k.target);
  const fovA = a.fov ?? 40;
  const fovB = b.fov ?? fovA;
  const f = frame / 30;
  position.x += handheld * (Math.sin(f * 0.9) + 0.5 * Math.sin(f * 2.3 + 1.1));
  position.y += handheld * (Math.sin(f * 1.3 + 0.4) + 0.4 * Math.sin(f * 3.1));
  target.x += handheld * 0.5 * Math.sin(f * 1.7 + 2.0);
  return {position, target, fov: fovA + (fovB - fovA) * t};
};

const CameraContext = createContext<CameraKey[]>([]);
export const useCameraKeys = () => useContext(CameraContext);

/** Current camera position for this frame (for billboards, LOD, etc.). */
export const useCameraState = () => {
  const keys = useCameraKeys();
  const frame = useCurrentFrame();
  return cameraAt(keys, frame);
};

const Applier: React.FC = () => {
  const {camera, invalidate} = useThree();
  const state = useCameraState();
  const {width, height} = useVideoConfig();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(state.position);
    cam.fov = state.fov;
    cam.aspect = width / height;
    cam.near = 0.1;
    cam.far = 2000;
    cam.lookAt(state.target);
    cam.updateProjectionMatrix();
    invalidate();
  });
  return null;
};

export const CameraRig: React.FC<{keys: CameraKey[]; children: React.ReactNode}> = ({keys, children}) => (
  <CameraContext.Provider value={keys}>
    <Applier />
    {children}
  </CameraContext.Provider>
);
