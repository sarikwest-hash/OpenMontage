/**
 * Mars: a toon-shaded 3D ground with flat painted backdrop layers (2D cut-outs
 * at different depths, so the moving camera produces real parallax),
 * butterscotch sky, wind-blown dust driven by time.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {fbm, mulberry32} from '../engine/noise';

export const MARS_COLORS = {
  skyTop: '#c98b5c',
  skyHorizon: '#f2c49a',
  haze: '#e8b48a',
  ground: '#b5532f',
  groundLight: '#d77a45',
  groundDark: '#7e3420',
  rock: '#8c3b22',
  far: ['#d99a72', '#c4785a', '#a85c43'],
};

/** Flat play area of radius ~5 m around the origin, rolling dunes beyond. */
export const terrainHeight = (x: number, z: number) => {
  const d = Math.hypot(x, z * 1.3);
  const flat = THREE.MathUtils.smoothstep(d, 5, 16);
  const big = (fbm(x * 0.025 + 3.1, z * 0.025 + 7.7, 4) - 0.5) * 14;
  const small = (fbm(x * 0.18, z * 0.18, 3) - 0.5) * 0.9;
  return flat * big + small * (0.25 + flat);
};

const toonGradient = (() => {
  let tex: THREE.DataTexture | null = null;
  return () => {
    if (tex) return tex;
    const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
    tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  };
})();

const Sky: React.FC = () => {
  const uniforms = useMemo(
    () => ({
      top: {value: new THREE.Color(MARS_COLORS.skyTop)},
      horizon: {value: new THREE.Color(MARS_COLORS.skyHorizon)},
    }),
    [],
  );
  return (
    <mesh>
      <sphereGeometry args={[900, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `}
        fragmentShader={`uniform vec3 top; uniform vec3 horizon; varying vec3 vP;
          void main(){ float h = clamp(vP.y*2.2, 0.0, 1.0); vec3 c = mix(horizon, top, pow(h, 0.7));
          gl_FragColor = vec4(c,1.0);} `}
      />
    </mesh>
  );
};

const Sun: React.FC = () => (
  // Mars is 1.52 AU from the Sun: the disc looks ~2/3 the size seen from Earth.
  <group position={[-260, 230, -620]}>
    <mesh>
      <circleGeometry args={[9, 48]} />
      <meshBasicMaterial color="#fff6e0" fog={false} />
    </mesh>
    <mesh position={[0, 0, -1]}>
      <circleGeometry args={[30, 48]} />
      <meshBasicMaterial color="#ffe2b8" transparent opacity={0.35} fog={false} />
    </mesh>
  </group>
);

const Ground: React.FC = () => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(700, 700, 220, 220);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const light = new THREE.Color(MARS_COLORS.groundLight);
    const base = new THREE.Color(MARS_COLORS.ground);
    const dark = new THREE.Color(MARS_COLORS.groundDark);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
      const n = fbm(x * 0.07 + 11, z * 0.07 - 5, 3);
      if (n > 0.55) tmp.copy(base).lerp(light, (n - 0.55) * 3);
      else tmp.copy(base).lerp(dark, (0.55 - n) * 1.6);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g.toNonIndexed();
  }, []);
  useMemo(() => geo.computeVertexNormals(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshToonMaterial vertexColors gradientMap={toonGradient()} />
    </mesh>
  );
};

const Rocks: React.FC<{count?: number; seed?: number}> = ({count = 90, seed = 7}) => {
  const rocks = useMemo(() => {
    const rnd = mulberry32(seed);
    const out: {p: [number, number, number]; s: [number, number, number]; r: [number, number, number]; detail: number}[] = [];
    while (out.length < count) {
      const x = (rnd() - 0.5) * 90;
      const z = -rnd() * 70 + 12;
      if (Math.hypot(x, z) < 3.5) continue; // keep the stage clear
      const size = 0.12 + Math.pow(rnd(), 3) * 1.6;
      out.push({
        p: [x, terrainHeight(x, z) + size * 0.25, z],
        s: [size * (0.8 + rnd() * 0.6), size * (0.5 + rnd() * 0.4), size * (0.8 + rnd() * 0.5)],
        r: [rnd() * 3, rnd() * 3, rnd() * 3],
        detail: rnd() > 0.5 ? 1 : 0,
      });
    }
    return out;
  }, [count, seed]);
  return (
    <group>
      {rocks.map((k, i) => (
        <mesh key={i} position={k.p} scale={k.s} rotation={k.r}>
          <dodecahedronGeometry args={[1, k.detail]} />
          <meshToonMaterial color={MARS_COLORS.rock} gradientMap={toonGradient()} />
        </mesh>
      ))}
    </group>
  );
};

/** A flat painted ridge line: a 2D silhouette placed deep in the scene. */
const Ridge: React.FC<{z: number; color: string; height: number; seed: number; width?: number; y?: number}> = ({
  z,
  color,
  height,
  seed,
  width = 900,
  y = -2,
}) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const steps = 160;
    s.moveTo(-width / 2, -40);
    for (let i = 0; i <= steps; i++) {
      const x = -width / 2 + (width * i) / steps;
      const n = fbm(x * 0.006 + seed, seed * 0.37, 5);
      const mesa = Math.min(1, Math.max(0, (n - 0.45) * 5)); // flat-topped mesas, very Martian
      s.lineTo(x, height * (0.25 + 0.55 * n + 0.35 * mesa));
    }
    s.lineTo(width / 2, -40);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, [width, height, seed]);
  return (
    <mesh geometry={geo} position={[0, y, z]}>
      <meshBasicMaterial color={color} fog={false} />
    </mesh>
  );
};

const Dust: React.FC<{count?: number}> = ({count = 900}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const base = useMemo(() => {
    const rnd = mulberry32(42);
    const arr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) arr.set([rnd() * 40 - 20, rnd() * 6, rnd() * 30 - 22, rnd()], i * 4);
    return arr;
  }, [count]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < count; i++) {
    const [bx, by, bz, ph] = [base[i * 4], base[i * 4 + 1], base[i * 4 + 2], base[i * 4 + 3]];
    // Wind ~1.2 m/s along +x with a turbulent sway; wrap inside a 40 m box.
    const x = ((((bx + 1.2 * t + 20) % 40) + 40) % 40) - 20;
    const y = by + 0.25 * Math.sin(t * 0.8 + ph * 20);
    const z = bz + 0.3 * Math.sin(t * 0.5 + ph * 13);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  const dot = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial color="#ffe0c0" map={dot} size={0.035} transparent opacity={0.6} depthWrite={false} />
    </points>
  );
};

export const MarsWorld: React.FC = () => (
  <>
    <color attach="background" args={[MARS_COLORS.skyHorizon]} />
    <fog attach="fog" args={[MARS_COLORS.haze, 25, 220]} />
    <ambientLight intensity={1.2} color="#ffd9c2" />
    <hemisphereLight args={['#ffe6cc', '#7a3020', 0.6]} />
    <directionalLight position={[-30, 40, 25]} intensity={2.2} color="#fff1dc" />
    <Sky />
    <Sun />
    <Ridge z={-480} color={MARS_COLORS.far[0]} height={95} seed={1.7} width={2200} y={-10} />
    <Ridge z={-300} color={MARS_COLORS.far[1]} height={55} seed={4.2} width={1500} y={-8} />
    <Ridge z={-170} color={MARS_COLORS.far[2]} height={26} seed={8.9} width={900} y={-6} />
    <Ground />
    <Rocks />
    <Dust />
  </>
);
