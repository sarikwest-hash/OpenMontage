/**
 * Flat "paper cut-out" parts: 2D vector shapes living in the 3D scene.
 * Each part gets an ink outline (same shape, inflated, drawn behind) and a
 * cel-shaded fill (hard light/shade split + paper grain) from one shader.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';

export type ShapeSpec =
  | {kind: 'circle'; r: number}
  | {kind: 'ellipse'; rx: number; ry: number}
  | {kind: 'roundRect'; w: number; h: number; r: number}
  /** Limb from (0,0) down to (0,-length) with radius r. */
  | {kind: 'capsule'; length: number; r: number}
  | {kind: 'poly'; points: [number, number][]}
  /** Ring segment (annulus) between r0 and r1, from a0 to a1 radians. */
  | {kind: 'arc'; r0: number; r1: number; a0: number; a1: number};

const TAU = Math.PI * 2;

export const makeShape = (spec: ShapeSpec, inflate = 0): THREE.Shape => {
  const s = new THREE.Shape();
  switch (spec.kind) {
    case 'circle':
      s.absarc(0, 0, spec.r + inflate, 0, TAU, false);
      return s;
    case 'ellipse':
      s.absellipse(0, 0, spec.rx + inflate, spec.ry + inflate, 0, TAU, false, 0);
      return s;
    case 'roundRect': {
      const w = spec.w / 2 + inflate;
      const h = spec.h / 2 + inflate;
      const r = Math.min(spec.r + inflate, w, h);
      s.moveTo(-w + r, -h);
      s.lineTo(w - r, -h);
      s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
      s.lineTo(w, h - r);
      s.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
      s.lineTo(-w + r, h);
      s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(-w, -h + r);
      s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }
    case 'capsule': {
      const r = spec.r + inflate;
      const L = spec.length;
      s.absarc(0, 0, r, 0, Math.PI, false);
      s.lineTo(-r, -L);
      s.absarc(0, -L, r, Math.PI, TAU, false);
      s.lineTo(r, 0);
      return s;
    }
    case 'poly': {
      // Inflate by pushing points away from the centroid (fine for convex-ish shapes).
      const cx = spec.points.reduce((a, p) => a + p[0], 0) / spec.points.length;
      const cy = spec.points.reduce((a, p) => a + p[1], 0) / spec.points.length;
      spec.points.forEach(([x, y], i) => {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy) || 1;
        const px = x + (dx / d) * inflate;
        const py = y + (dy / d) * inflate;
        if (i === 0) s.moveTo(px, py);
        else s.lineTo(px, py);
      });
      s.closePath();
      return s;
    }
    case 'arc': {
      const r0 = Math.max(0.001, spec.r0 - inflate);
      const r1 = spec.r1 + inflate;
      const pad = inflate / Math.max(r1, 0.001);
      s.absarc(0, 0, r1, spec.a0 - pad, spec.a1 + pad, false);
      s.absarc(0, 0, r0, spec.a1 + pad, spec.a0 - pad, true);
      s.closePath();
      return s;
    }
  }
};

const vertex = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uShade;
  uniform vec2 uCenter;
  uniform vec2 uHalf;
  uniform vec2 uDir;
  uniform float uThreshold;
  uniform float uOpacity;
  uniform float uGrain;
  varying vec2 vLocal;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = (vLocal - uCenter) / max(uHalf, vec2(1e-4));
    float s = dot(p, -normalize(uDir));
    vec3 c = s > uThreshold ? uShade : uColor;
    float n = hash(floor(gl_FragCoord.xy / 1.5));
    c *= 1.0 + (n - 0.5) * uGrain;
    gl_FragColor = vec4(c, uOpacity);
    #include <colorspace_fragment>
  }
`;

/** Light comes from the upper left in every Orbit Engine scene. */
export const LIGHT_DIR_2D: [number, number] = [-0.55, 0.85];

export type PartProps = {
  spec: ShapeSpec;
  color: string;
  /** Shade colour; defaults to a darker, slightly cooler version of color. */
  shade?: string | null;
  /** How far the shade reaches: higher = thinner shadow crescent. */
  threshold?: number;
  outline?: number;
  ink?: string;
  position?: [number, number, number];
  rotation?: number;
  scale?: [number, number];
  opacity?: number;
  grain?: number;
};

export const shadeOf = (hex: string, amount = 0.28) => {
  const c = new THREE.Color(hex);
  const hsl = {h: 0, s: 0, l: 0};
  c.getHSL(hsl);
  c.setHSL((hsl.h + 0.97) % 1, Math.min(1, hsl.s * 1.05), Math.max(0, hsl.l * (1 - amount)));
  return '#' + c.getHexString();
};

export const Part: React.FC<PartProps> = ({
  spec,
  color,
  shade,
  threshold = 0.25,
  outline = 0.018,
  ink = '#1d1420',
  position = [0, 0, 0],
  rotation = 0,
  scale = [1, 1],
  opacity = 1,
  grain = 0.06,
}) => {
  const specKey = JSON.stringify(spec);
  const {fill, line, uniforms} = useMemo(() => {
    const fillGeo = new THREE.ShapeGeometry(makeShape(spec), 24);
    fillGeo.computeBoundingBox();
    const bb = fillGeo.boundingBox!;
    const center = new THREE.Vector2((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2);
    const half = new THREE.Vector2((bb.max.x - bb.min.x) / 2, (bb.max.y - bb.min.y) / 2);
    const lineGeo = outline > 0 ? new THREE.ShapeGeometry(makeShape(spec, outline), 24) : null;
    return {
      fill: fillGeo,
      line: lineGeo,
      uniforms: {
        uColor: {value: new THREE.Color(color)},
        uShade: {value: new THREE.Color(shade === null ? color : shade ?? shadeOf(color))},
        uCenter: {value: center},
        uHalf: {value: half},
        uDir: {value: new THREE.Vector2(...LIGHT_DIR_2D)},
        uThreshold: {value: threshold},
        uOpacity: {value: opacity},
        uGrain: {value: grain},
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey, color, shade, threshold, outline, opacity, grain]);

  const transparent = opacity < 1;
  return (
    <group position={position} rotation={[0, 0, rotation]} scale={[scale[0], scale[1], 1]}>
      {line ? (
        <mesh geometry={line} position={[0, 0, -0.004]}>
          <meshBasicMaterial side={THREE.DoubleSide} color={ink} transparent={transparent} opacity={opacity} depthWrite={!transparent} />
        </mesh>
      ) : null}
      <mesh geometry={fill}>
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          transparent={transparent}
          depthWrite={!transparent}
        />
      </mesh>
    </group>
  );
};
