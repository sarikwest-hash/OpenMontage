/**
 * "Look" = the finishing pass that the reference shorts have and our first
 * renders lacked: soft bloom on bright things, shallow depth of field that keeps
 * the speaker sharp and melts the background, a richer grade (saturation +
 * contrast) and a vignette that pulls the eye to the centre.
 * All of it runs in WebGL on the CPU renderer; DOF is the expensive part, so it
 * can be switched off for wide establishing shots.
 */
import React from 'react';
import {Bloom, BrightnessContrast, DepthOfField, EffectComposer, HueSaturation, Noise, Vignette} from '@react-three/postprocessing';
import {BlendFunction, KernelSize} from 'postprocessing';
import * as THREE from 'three';

export type LookProps = {
  /** World point kept in focus (usually the speaking character's head). */
  focus?: [number, number, number];
  /** Background blur strength (0 = no DOF). */
  bokeh?: number;
  /** Depth range around focus that stays sharp (scene units). */
  focusRange?: number;
  bloom?: number;
  saturation?: number;
  contrast?: number;
  vignette?: number;
  grain?: number;
};

export const Look: React.FC<LookProps> = ({focus, bokeh = 3, focusRange = 2.5, bloom = 0.45, saturation = 0.18, contrast = 0.1, vignette = 0.55, grain = 0.035}) => {
  const target = React.useMemo(() => (focus ? new THREE.Vector3(...focus) : undefined), [focus?.[0], focus?.[1], focus?.[2]]);
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {focus && bokeh > 0 ? <DepthOfField target={target} focalLength={0.02} bokehScale={bokeh} worldFocusRange={focusRange} /> : <></>}
      <Bloom intensity={bloom} luminanceThreshold={0.72} luminanceSmoothing={0.2} mipmapBlur kernelSize={KernelSize.MEDIUM} />
      <HueSaturation saturation={saturation} />
      <BrightnessContrast contrast={contrast} brightness={0.01} />
      <Noise opacity={grain} blendFunction={BlendFunction.OVERLAY} />
      <Vignette offset={0.28} darkness={vignette} />
    </EffectComposer>
  );
};
