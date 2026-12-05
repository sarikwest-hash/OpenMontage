/** Physics particles: ballistic dust that obeys the planet's gravity (no air drag on Mars to speak of). */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {mulberry32} from './noise';

export const DustBurst: React.FC<{
  /** Seconds since impact (negative = not yet). */
  t: number;
  origin: [number, number, number];
  g: number;
  /** Impact speed (m/s): scales the ejecta speed. */
  strength: number;
  count?: number;
  color?: string;
  seed?: number;
}> = ({t, origin, g, strength, count = 260, color = '#d9925f', seed = 3}) => {
  const base = useMemo(() => {
    const rnd = mulberry32(seed);
    return Array.from({length: count}, () => {
      const a = rnd() * Math.PI * 2;
      const up = 0.25 + rnd() * 0.9;
      const sp = 0.25 + rnd() * 0.55;
      return {vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: up, life: 1.2 + rnd() * 1.6};
    });
  }, [count, seed]);
  const geo = useMemo(() => {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return gg;
  }, [count]);
  const dot = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d')!;
    const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);
  if (t < 0 || t > 3.5) return null;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  base.forEach((p, i) => {
    const vx = p.vx * strength;
    const vy = p.vy * strength;
    const vz = p.vz * strength;
    // Ballistic flight until the grain comes back down, then it rests.
    const tf = Math.min(t, (2 * vy) / g);
    pos.setXYZ(i, origin[0] + vx * tf, origin[1] + Math.max(0, vy * tf - 0.5 * g * tf * tf), origin[2] + vz * tf);
  });
  pos.needsUpdate = true;
  const fade = Math.max(0, 1 - t / 3.5);
  return (
    <points geometry={geo}>
      <pointsMaterial map={dot} color={color} size={0.09} transparent opacity={0.9 * fade} depthWrite={false} />
    </points>
  );
};
