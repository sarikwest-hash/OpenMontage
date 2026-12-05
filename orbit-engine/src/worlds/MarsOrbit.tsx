/**
 * Mars from space with Phobos and Deimos on their real orbits.
 * Scale: 1 scene unit = 1000 km. Mars radius 3.3895, Phobos a = 9.376, Deimos a = 23.463.
 * Periods: Phobos 7.653 h, Deimos 30.312 h (sidereal), Mars day 24.623 h.
 * `hoursPerSecond` time-lapses the system; the moons stay in their true ratio.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {circularOrbit} from '../engine/physics';
import {fbm, mulberry32} from '../engine/noise';
import {Stars} from './Planetscape';

export const MARS_SYSTEM = {
  radius: 3.3895,
  dayHours: 24.623,
  axialTilt: THREE.MathUtils.degToRad(25.19),
  phobos: {a: 9.376, periodHours: 7.653, radiusKm: 11.27, inclination: THREE.MathUtils.degToRad(1.09)},
  deimos: {a: 23.463, periodHours: 30.312, radiusKm: 6.2, inclination: THREE.MathUtils.degToRad(0.93)},
};

/** Procedural, stylised Mars map (equirectangular canvas): rust plains, dark albedo bands, polar caps. */
const useMarsTexture = () =>
  useMemo(() => {
    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(w, h);
    const base = new THREE.Color('#c4572c');
    const light = new THREE.Color('#e08a52');
    const dark = new THREE.Color('#6e2c1b');
    const ice = new THREE.Color('#f6efe6');
    const tmp = new THREE.Color();
    for (let y = 0; y < h; y++) {
      const lat = (0.5 - y / h) * Math.PI;
      for (let x = 0; x < w; x++) {
        const lon = (x / w) * Math.PI * 2;
        // Sample noise on the sphere so the map wraps without a seam.
        const px = Math.cos(lat) * Math.cos(lon) * 2.2;
        const py = Math.sin(lat) * 2.2;
        const pz = Math.cos(lat) * Math.sin(lon) * 2.2;
        const n = fbm(px + pz * 0.7 + 10, py + pz * 0.4 + 3, 5);
        const band = Math.exp(-Math.pow((lat + 0.15) / 0.35, 2)); // dark mid-southern latitudes
        const d = n * 0.9 + band * 0.25;
        if (d > 0.62) tmp.copy(base).lerp(dark, Math.min(1, (d - 0.62) * 3));
        else tmp.copy(base).lerp(light, Math.min(1, (0.62 - d) * 2.2));
        const polar = Math.abs(lat) > 1.25 + 0.08 * fbm(px * 3, pz * 3, 2);
        if (polar) tmp.copy(ice);
        const steps = 6; // posterise: painted, not photographic
        const i = (y * w + x) * 4;
        img.data[i] = Math.round((tmp.r * steps)) / steps * 255;
        img.data[i + 1] = Math.round((tmp.g * steps)) / steps * 255;
        img.data[i + 2] = Math.round((tmp.b * steps)) / steps * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

/** Lumpy potato moon (Phobos/Deimos are not round), toon shaded. */
const Moonlet: React.FC<{radius: number; seed: number}> = ({radius, seed}) => {
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const rnd = mulberry32(seed);
    const k = [1.3 + rnd() * 0.2, 1.0, 0.85];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const n = 0.8 + 0.4 * fbm(v.x * 2 + seed, v.y * 2 + v.z, 3);
      pos.setXYZ(i, v.x * k[0] * n, v.y * k[1] * n, v.z * k[2] * n);
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  }, [seed]);
  return (
    <mesh geometry={geo} scale={radius}>
      <meshToonMaterial color="#8a7b70" />
    </mesh>
  );
};

const OrbitLine: React.FC<{radius: number; color: string; inclination?: number}> = ({radius, color, inclination = 0}) => {
  const line = useMemo(() => {
    const pts = Array.from({length: 257}, (_, i) => {
      const a = (i / 256) * Math.PI * 2;
      return new THREE.Vector3(radius * Math.cos(a), 0, radius * Math.sin(a));
    });
    const l = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineDashedMaterial({color, dashSize: 0.4, gapSize: 0.25, transparent: true, opacity: 0.7}),
    );
    l.computeLineDistances();
    return l;
  }, [radius, color]);
  return (
    <group rotation={[inclination, 0, 0]}>
      <primitive object={line} />
    </group>
  );
};

/** Fresnel rim for the thin dusty atmosphere. */
const Atmosphere: React.FC<{radius: number}> = ({radius}) => (
  <mesh scale={radius * 1.035}>
    <sphereGeometry args={[1, 64, 32]} />
    <shaderMaterial
      transparent
      depthWrite={false}
      side={THREE.BackSide}
      vertexShader={`varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`}
      fragmentShader={`varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(1.0, 0.72, 0.5, f*0.9); }`}
    />
  </mesh>
);

export type MarsOrbitProps = {
  /** Simulated hours per video second. */
  hoursPerSecond?: number;
  /** Visual exaggeration of the tiny moons (they are 11 km and 6 km across). */
  moonScale?: number;
  showOrbits?: boolean;
  /** Children are placed in the Mars-centred frame (e.g. Orbi floating in orbit). */
  children?: React.ReactNode;
};

export const moonPositions = (hours: number) => {
  const p = circularOrbit(hours, MARS_SYSTEM.phobos.a, MARS_SYSTEM.phobos.periodHours, 0.6);
  const d = circularOrbit(hours, MARS_SYSTEM.deimos.a, MARS_SYSTEM.deimos.periodHours, 2.4);
  return {phobos: p, deimos: d};
};

export const MarsOrbit: React.FC<MarsOrbitProps> = ({hoursPerSecond = 1, moonScale = 40, showOrbits = true, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const hours = (frame / fps) * hoursPerSecond;
  const tex = useMarsTexture();
  const spin = (hours / MARS_SYSTEM.dayHours) * Math.PI * 2;
  const {phobos, deimos} = moonPositions(hours);
  const s = 1 / 1000; // km -> scene units
  return (
    <>
      <color attach="background" args={['#04050c']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[-60, 18, 40]} intensity={4.5} color="#fff4e6" />
      <Stars count={3000} radius={900} />
      <group rotation={[0, 0, MARS_SYSTEM.axialTilt]}>
        <mesh rotation={[0, spin, 0]} scale={MARS_SYSTEM.radius}>
          <sphereGeometry args={[1, 96, 48]} />
          <meshToonMaterial map={tex} />
        </mesh>
        <Atmosphere radius={MARS_SYSTEM.radius} />
        {showOrbits ? (
          <>
            <OrbitLine radius={MARS_SYSTEM.phobos.a} color="#ffb36b" inclination={MARS_SYSTEM.phobos.inclination} />
            <OrbitLine radius={MARS_SYSTEM.deimos.a} color="#9cc8ff" inclination={MARS_SYSTEM.deimos.inclination} />
          </>
        ) : null}
        <group position={[phobos.x, 0, phobos.z]}>
          <Moonlet radius={MARS_SYSTEM.phobos.radiusKm * s * moonScale} seed={3} />
        </group>
        <group position={[deimos.x, 0, deimos.z]}>
          <Moonlet radius={MARS_SYSTEM.deimos.radiusKm * s * moonScale} seed={8} />
        </group>
        {children}
      </group>
    </>
  );
};
