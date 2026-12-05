import React from 'react';
import {Composition} from 'remotion';
import {makeMarsJump} from './episodes/mars_jump/MarsJump';
import {SHOWREEL_DURATION, WorldsShowreel} from './episodes/showreel/WorldsShowreel';
import wideVoice from './episodes/mars_jump/voice.generated.json';
import shortVoice from './episodes/mars_jump/voice.short.generated.json';

const wide = makeMarsJump(wideVoice, false);
const short = makeMarsJump(shortVoice, true);

export const Root: React.FC = () => (
  <>
    <Composition id="MarsJumpSample" component={wide.Component} durationInFrames={wide.duration} fps={30} width={1920} height={1080} />
    <Composition id="MarsJumpShort" component={short.Component} durationInFrames={short.duration} fps={30} width={1080} height={1920} />
    <Composition id="WorldsShowreel" component={WorldsShowreel} durationInFrames={SHOWREEL_DURATION} fps={30} width={1920} height={1080} />
  </>
);
