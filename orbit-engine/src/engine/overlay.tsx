/** 2D overlays: captions, HUD cards, 3D text labels. */
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useCameraState} from './camera';
import {useThree} from '@react-three/fiber';

/** Fredoka (SIL OFL 1.1), bundled in public/fonts so renders work offline. */
export const FONT = 'Fredoka';
if (typeof document !== 'undefined') {
  const handle = delayRender('Fredoka font');
  const face = new FontFace(FONT, `url(${staticFile('fonts/Fredoka-latin.woff2')}) format('woff2')`, {weight: '300 700'});
  face
    .load()
    .then((f) => document.fonts.add(f))
    .catch((e) => console.warn('font load failed', e))
    .finally(() => continueRender(handle));
}

export type VoiceWord = {word: string; start: number; end: number};
export type VoiceLine = {id: string; text: string; file: string; start: number; duration: number; words: VoiceWord[]; speaker: string};

/** Karaoke captions: short chunks (≤ maxWords), current word highlighted. */
export const Captions: React.FC<{lines: VoiceLine[]; maxWords?: number; bottom?: number; size?: number; highlight?: string; pop?: number}> = ({
  lines,
  maxWords = 6,
  bottom = 90,
  size = 54,
  highlight = '#ffd23f',
  pop: popAmount = 0.08,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const line = lines.find((l) => t >= l.start && t <= l.start + l.duration + 0.25);
  if (!line) return null;
  const local = t - line.start;
  const chunks: VoiceWord[][] = [];
  let cur: VoiceWord[] = [];
  for (const w of line.words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.!?,]$/.test(w.word)) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  const chunk = chunks.find((c) => local <= c[c.length - 1].end + 0.15) ?? chunks[chunks.length - 1];
  const chunkStart = chunk[0].start;
  const pop = spring({frame: Math.round((local - chunkStart) * fps), fps, config: {damping: 14, stiffness: 180}});
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        display: 'flex',
        justifyContent: 'center',
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: size,
        transform: `scale(${1 - popAmount + popAmount * pop})`,
      }}
    >
      <div style={{display: 'flex', gap: size * 0.28, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '80%'}}>
        {chunk.map((w, i) => {
          const active = local >= w.start && local <= w.end + 0.05;
          return (
            <span
              key={i}
              style={{
                color: active ? highlight : '#ffffff',
                WebkitTextStroke: `${size * 0.11}px #1d1420`,
                paintOrder: 'stroke fill',
                textShadow: '0 6px 0 rgba(29,20,32,0.55)',
                transform: active ? 'translateY(-4px)' : undefined,
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** Rounded HUD card that pops in at `from` and out at `to` (seconds). */
export const Card: React.FC<{
  from: number;
  to?: number;
  style?: React.CSSProperties;
  accent?: string;
  children: React.ReactNode;
}> = ({from, to = Infinity, style, accent = '#2ec4b6', children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const inP = spring({frame: frame - Math.round(from * fps), fps, config: {damping: 13, stiffness: 160}});
  const out = to === Infinity ? 0 : interpolate(frame, [to * fps, to * fps + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const v = inP * (1 - out);
  if (v <= 0.001) return null;
  return (
    <div
      style={{
        position: 'absolute',
        fontFamily: FONT,
        color: '#1d1420',
        background: '#fff8ee',
        border: '5px solid #1d1420',
        borderRadius: 22,
        boxShadow: `8px 8px 0 ${accent}`,
        padding: '14px 24px',
        opacity: Math.min(1, v * 1.4),
        transform: `scale(${0.7 + 0.3 * v}) rotate(${(1 - v) * -4}deg)`,
        transformOrigin: 'top left',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Text on a flat plane inside the 3D world (drawn to a canvas texture once). */
export const Label3D: React.FC<{
  text: string;
  position: [number, number, number];
  height?: number;
  color?: string;
  bg?: string;
  opacity?: number;
}> = ({text, position, height = 0.16, color = '#1d1420', bg = '#fff8ee', opacity = 1}) => {
  // Wait for the font, draw the label, and only release the frame after three.js has re-rendered.
  const [ready, setReady] = useState(false);
  // ThreeCanvas renders on demand (frameloop 'never'), so force one render once the label exists.
  const advance = useThree((st) => st.advance);
  const [handle] = useState(() => delayRender('Label3D font'));
  useEffect(() => {
    document.fonts
      .load(`700 96px ${FONT}`)
      .catch(() => undefined)
      .then(() => setReady(true));
  }, []);
  useEffect(() => {
    if (!ready) return;
    requestAnimationFrame(() => {
      advance(performance.now());
      continueRender(handle);
    });
  }, [ready, advance, handle]);
  const cam = useCameraState();
  const yaw = Math.atan2(cam.position.x - position[0], cam.position.z - position[2]);
  const {texture, aspect} = useMemo(() => {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = `700 96px ${FONT}, sans-serif`;
    g.font = font;
    const w = Math.ceil(g.measureText(text).width) + 90;
    c.width = w;
    c.height = 150;
    g.font = font;
    g.fillStyle = '#1d1420';
    g.beginPath();
    g.roundRect(4, 4, w - 8, 142, 44);
    g.fill();
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(14, 14, w - 28, 122, 36);
    g.fill();
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(text, w / 2, 80);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return {texture: t, aspect: w / 150};
  }, [text, color, bg, ready]);
  return (
    <mesh position={position} rotation={[0, yaw, 0]} visible={ready && opacity > 0.001}>
      <planeGeometry args={[height * aspect, height]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};
