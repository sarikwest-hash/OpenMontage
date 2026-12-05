import React from 'react';
import {Composition} from 'remotion';
import {MARS_JUMP_DURATION, MarsJump} from './episodes/mars_jump/MarsJump';

export const Root: React.FC = () => (
  <>
    <Composition id="MarsJumpSample" component={MarsJump} durationInFrames={MARS_JUMP_DURATION} fps={30} width={1920} height={1080} />
  </>
);
