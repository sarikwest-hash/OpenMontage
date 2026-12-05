/**
 * Planet surfaces (Mars, Earth, Moon): toon-shaded 3D ground with flat painted
 * backdrop layers (2D cut-outs at different depths, so the moving camera
 * produces real parallax), sky gradient, sun, and per-planet props
 * (rocks + wind-blown dust on Mars, flat cut-out trees + clouds on Earth,
 * craters + black sky with stars on the Moon).
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {fbm, mulberry32} from '../engine/noise';
import {Part} from '../engine/cutout';

export type Theme = {
  skyTop: string;
  skyHorizon: string;
  haze: string;
  fogFar: number;
  ground: string;
  groundLight: string;
  groundDark: string;
  rock: string;
  far: [string, string, string];
  /** Apparent sun radius in scene units (scales with 1 / distance from the Sun). */
  sunSize: number;
  light: string;
  ambient: number;
  dust: boolean;
  trees: boolean;
  clouds: boolean;
  stars: boolean;
  rocks: number;
  craters?: boolean;
  /** Terrain roughness multiplier. */
  relief: number;
  /** Sun direction (scene position on the sky dome) and halo colour. */
  sunPos?: [number, number, number];
  sunHalo?: string;
};

export const MARS: Theme = {
  skyTop: '#c98b5c',
  skyHorizon: '#f2c49a',
  haze: '#e8b48a',
  fogFar: 220,
  ground: '#b5532f',
  groundLight: '#d77a45',
  groundDark: '#7e3420',
  rock: '#8c3b22',
  far: ['#d99a72', '#c4785a', '#a85c43'],
  sunSize: 9, // 1.52 AU: about 2/3 of the Sun's size seen from Earth
  light: '#fff1dc',
  ambient: 1.2,
  dust: true,
  trees: false,
  clouds: false,
  stars: false,
  rocks: 90,
  relief: 1,
};

export const EARTH: Theme = {
  skyTop: '#5aa9ff',
  skyHorizon: '#cfe9ff',
  haze: '#cfe4f5',
  fogFar: 260,
  ground: '#6fbf4e',
  groundLight: '#9ad35f',
  groundDark: '#3f8f3a',
  rock: '#8d8f96',
  far: ['#a9c9e8', '#86b3d6', '#5f9a8a'],
  sunSize: 13.7,
  light: '#fffaf0',
  ambient: 1.25,
  dust: false,
  trees: true,
  clouds: true,
  stars: false,
  rocks: 25,
  relief: 0.6,
};

export const MOON: Theme = {
  skyTop: '#05060d',
  skyHorizon: '#0b0d1a',
  haze: '#0b0d1a',
  fogFar: 900, // no air, no haze
  ground: '#9a9a9e',
  groundLight: '#c4c4c8',
  groundDark: '#6b6b72',
  rock: '#7a7a80',
  far: ['#8a8a90', '#a4a4aa', '#bdbdc2'],
  sunSize: 13.7,
  light: '#ffffff',
  ambient: 0.7,
  dust: false,
  trees: false,
  clouds: false,
  stars: true,
  craters: true,
  rocks: 70,
  relief: 0.8,
};

/**
 * Mars at sunset. Fine dust scatters red light away and lets blue through
 * near the Sun, so Martian sunsets glow blue (seen by Spirit, Curiosity, Perseverance).
 */
export const MARS_SUNSET: Theme = {
  ...MARS,
  skyTop: '#2a1c22',
  skyHorizon: '#8a5a4a',
  haze: '#6e4a44',
  fogFar: 200,
  ground: '#7a3a26',
  groundLight: '#94492e',
  groundDark: '#4e2218',
  rock: '#5a2a1c',
  far: ['#6a4a52', '#5a3a3e', '#4a2c2c'],
  light: '#a9c8ff',
  ambient: 0.75,
  sunSize: 7,
  sunPos: [50, 105, -620],
  sunHalo: '#6fa8ff',
};

/** Kept for older episodes. */
export const MARS_COLORS = MARS;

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

const Sky: React.FC<{theme: Theme}> = ({theme}) => {
  const uniforms = useMemo(
    () => ({
      top: {value: new THREE.Color(theme.skyTop)},
      horizon: {value: new THREE.Color(theme.skyHorizon)},
    }),
    [theme],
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

const Sun: React.FC<{size: number; pos?: [number, number, number]; halo?: string}> = ({size, pos = [-260, 230, -620], halo = '#ffe2b8'}) => (
  <group position={pos}>
    <mesh>
      <circleGeometry args={[size, 48]} />
      <meshBasicMaterial color="#fff6e0" fog={false} />
    </mesh>
    <mesh position={[0, 0, -1]}>
      <circleGeometry args={[size * 3.3, 48]} />
      <meshBasicMaterial color={halo} transparent opacity={0.35} fog={false} />
    </mesh>
    <mesh position={[0, 0, -2]}>
      <circleGeometry args={[size * 12, 64]} />
      <meshBasicMaterial color={halo} transparent opacity={0.22} fog={false} />
    </mesh>
  </group>
);

const Ground: React.FC<{theme: Theme}> = ({theme}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(700, 700, 220, 220);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const light = new THREE.Color(theme.groundLight);
    const base = new THREE.Color(theme.ground);
    const dark = new THREE.Color(theme.groundDark);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z) * theme.relief);
      const n = fbm(x * 0.07 + 11, z * 0.07 - 5, 3);
      if (n > 0.55) tmp.copy(base).lerp(light, (n - 0.55) * 3);
      else tmp.copy(base).lerp(dark, (0.55 - n) * 1.6);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g.toNonIndexed();
  }, [theme]);
  useMemo(() => geo.computeVertexNormals(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshToonMaterial vertexColors gradientMap={toonGradient()} />
    </mesh>
  );
};

const Rocks: React.FC<{count?: number; seed?: number; color: string; relief: number}> = ({count = 90, seed = 7, color, relief}) => {
  const rocks = useMemo(() => {
    const rnd = mulberry32(seed);
    const out: {p: [number, number, number]; s: [number, number, number]; r: [number, number, number]; detail: number}[] = [];
    while (out.length < count) {
      const x = (rnd() - 0.5) * 90;
      const z = -rnd() * 70 + 12;
      if (Math.hypot(x, z) < 3.5) continue; // keep the stage clear
      const size = 0.12 + Math.pow(rnd(), 3) * 1.6;
      out.push({
        p: [x, terrainHeight(x, z) * relief + size * 0.25, z],
        s: [size * (0.8 + rnd() * 0.6), size * (0.5 + rnd() * 0.4), size * (0.8 + rnd() * 0.5)],
        r: [rnd() * 3, rnd() * 3, rnd() * 3],
        detail: rnd() > 0.5 ? 1 : 0,
      });
    }
    return out;
  }, [count, seed, relief]);
  return (
    <group>
      {rocks.map((k, i) => (
        <mesh key={i} position={k.p} scale={k.s} rotation={k.r}>
          <dodecahedronGeometry args={[1, k.detail]} />
          <meshToonMaterial color={color} gradientMap={toonGradient()} />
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

/** Flat cut-out tree: trunk + layered canopy blobs, facing the camera axis. */
const Trees: React.FC<{count?: number; seed?: number; relief: number}> = ({count = 40, seed = 11, relief}) => {
  const trees = useMemo(() => {
    const rnd = mulberry32(seed);
    const out: {p: [number, number, number]; s: number; hue: number}[] = [];
    while (out.length < count) {
      const x = (rnd() - 0.5) * 120;
      const z = -8 - rnd() * 80;
      out.push({p: [x, terrainHeight(x, z) * relief, z], s: 2.5 + rnd() * 3.5, hue: rnd()});
    }
    return out.sort((a, b) => a.p[2] - b.p[2]);
  }, [count, seed, relief]);
  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={t.p} scale={t.s}>
          <Part spec={{kind: 'roundRect', w: 0.12, h: 0.7, r: 0.04}} color="#7a5232" position={[0, 0.35, 0]} outline={0.03} />
          <Part spec={{kind: 'circle', r: 0.42}} color={t.hue > 0.5 ? '#4f9e45' : '#3f8a4a'} position={[0, 0.95, 0.01]} outline={0.03} threshold={0.2} />
          <Part spec={{kind: 'circle', r: 0.3}} color={t.hue > 0.5 ? '#5fb24f' : '#4d9d52'} position={[-0.25, 0.8, 0.02]} outline={0.03} threshold={0.2} />
          <Part spec={{kind: 'circle', r: 0.28}} color={t.hue > 0.5 ? '#5fb24f' : '#4d9d52'} position={[0.27, 0.78, 0.02]} outline={0.03} threshold={0.2} />
        </group>
      ))}
    </group>
  );
};

/** Flat cartoon clouds drifting with the wind (constant velocity, deterministic). */
const Clouds: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const clouds = useMemo(() => {
    const rnd = mulberry32(5);
    return Array.from({length: 9}, () => ({x: (rnd() - 0.5) * 500, y: 45 + rnd() * 60, z: -200 - rnd() * 200, s: 10 + rnd() * 14}));
  }, []);
  return (
    <group>
      {clouds.map((c, i) => (
        <group key={i} position={[((c.x + t * 2 + 250) % 500) - 250, c.y, c.z]} scale={c.s}>
          <Part spec={{kind: 'ellipse', rx: 1.6, ry: 0.5}} color="#ffffff" shade="#dfeaf5" outline={0} position={[0, 0, 0]} />
          <Part spec={{kind: 'circle', r: 0.7}} color="#ffffff" shade="#dfeaf5" outline={0} position={[-0.4, 0.35, 0.01]} />
          <Part spec={{kind: 'circle', r: 0.55}} color="#ffffff" shade="#dfeaf5" outline={0} position={[0.5, 0.3, 0.01]} />
        </group>
      ))}
    </group>
  );
};

/** Flat painted craters lying on the ground: dark bowl + sunlit rim. */
const Craters: React.FC<{relief: number; count?: number}> = ({relief, count = 60}) => {
  const list = useMemo(() => {
    const rnd = mulberry32(21);
    const out: {p: [number, number, number]; r: number}[] = [];
    while (out.length < count) {
      const x = (rnd() - 0.5) * 80;
      const z = 6 - rnd() * 70;
      if (Math.hypot(x, z) < 3) continue;
      out.push({p: [x, terrainHeight(x, z) * relief + 0.03, z], r: 0.3 + Math.pow(rnd(), 2.5) * 4});
    }
    return out;
  }, [relief, count]);
  return (
    <group>
      {list.map((c, i) => (
        <group key={i} position={c.p} rotation={[-Math.PI / 2, 0, 0]}>
          <Part spec={{kind: 'circle', r: c.r * 1.12}} color="#c9c9cd" shade={null} outline={0} />
          <Part spec={{kind: 'circle', r: c.r}} color="#7d7d84" shade="#5d5d64" threshold={-0.1} outline={0} position={[0, 0, 0.01]} />
        </group>
      ))}
    </group>
  );
};

/** Fixed starfield on a far sphere (seeded). */
export const Stars: React.FC<{count?: number; radius?: number}> = ({count = 2500, radius = 850}) => {
  const geo = useMemo(() => {
    const rnd = mulberry32(99);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      arr.set([radius * r * Math.cos(th), radius * Math.abs(u) * 0.95 + 5, radius * r * Math.sin(th)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [count, radius]);
  return (
    <points geometry={geo}>
      <pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} fog={false} />
    </points>
  );
};

/** Fog override for weather (e.g. an approaching dust storm): [colour, near, far]. */
export const Planetscape: React.FC<{theme: Theme; fog?: [string, number, number]}> = ({theme, fog}) => (
  <>
    <color attach="background" args={[theme.skyHorizon]} />
    <fog attach="fog" args={fog ?? [theme.haze, 25, theme.fogFar]} />
    <ambientLight intensity={theme.ambient} color={theme.stars ? '#ffffff' : '#ffe6d6'} />
    <hemisphereLight args={[theme.skyHorizon, theme.groundDark, 0.6]} />
    <directionalLight position={[-30, 40, 25]} intensity={2.2} color={theme.light} />
    <Sky theme={theme} />
    {theme.stars ? <Stars /> : null}
    <Sun size={theme.sunSize} pos={theme.sunPos} halo={theme.sunHalo} />
    {theme.clouds ? <Clouds /> : null}
    <Ridge z={-480} color={theme.far[0]} height={95} seed={1.7} width={2200} y={-10} />
    <Ridge z={-300} color={theme.far[1]} height={55} seed={4.2} width={1500} y={-8} />
    <Ridge z={-170} color={theme.far[2]} height={26} seed={8.9} width={900} y={-6} />
    <Ground theme={theme} />
    <Rocks count={theme.rocks} color={theme.rock} relief={theme.relief} />
    {theme.trees ? <Trees relief={theme.relief} /> : null}
    {theme.craters ? <Craters relief={theme.relief} /> : null}
    {theme.dust ? <Dust /> : null}
  </>
);

export const MarsWorld: React.FC = () => <Planetscape theme={MARS} />;

/** Ground height for a theme (use this to stand characters on the surface). */
export const groundHeight = (theme: Theme, x: number, z: number) => terrainHeight(x, z) * theme.relief;
