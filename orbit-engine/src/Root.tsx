import React from 'react';
import {Composition} from 'remotion';
import {makeMarsJump} from './episodes/mars_jump/MarsJump';
import {SHOWREEL_DURATION, WorldsShowreel} from './episodes/showreel/WorldsShowreel';
import {MarsTeaser, TEASER_DURATION} from './episodes/mars_teaser/MarsTeaser';
import {TURNTABLE_DURATION, TurnaroundSheet, Turntable} from './episodes/turnaround/Turnaround';
import {ExpressionSheet} from './episodes/expressions/ExpressionSheet';
import {GRAVITY_SHORT_DURATION, GravityShort} from './episodes/gravity_short/GravityShort';
import wideVoice from './episodes/mars_jump/voice.generated.json';
import shortVoice from './episodes/mars_jump/voice.short.generated.json';

const wide = makeMarsJump(wideVoice, false);
const short = makeMarsJump(shortVoice, true);

export const Root: React.FC = () => (
  <>
    <Composition id="MarsJumpSample" component={wide.Component} durationInFrames={wide.duration} fps={30} width={1920} height={1080} />
    <Composition id="MarsJumpShort" component={short.Component} durationInFrames={short.duration} fps={30} width={1080} height={1920} />
    <Composition id="WorldsShowreel" component={WorldsShowreel} durationInFrames={SHOWREEL_DURATION} fps={30} width={1920} height={1080} />
    <Composition id="TurnaroundOrbi" component={TurnaroundSheet} defaultProps={{who: 'orbi' as const}} durationInFrames={1} fps={30} width={2400} height={700} />
    <Composition id="GravityShort" component={GravityShort} durationInFrames={GRAVITY_SHORT_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="Expressions" component={ExpressionSheet} durationInFrames={1} fps={30} width={2400} height={1000} />
    <Composition id="TurnaroundNoa" component={TurnaroundSheet} defaultProps={{who: 'noa' as const}} durationInFrames={1} fps={30} width={2400} height={700} />
    <Composition id="Turntable" component={Turntable} durationInFrames={TURNTABLE_DURATION} fps={30} width={1920} height={1080} />
    <Composition id="MarsTeaser" component={MarsTeaser} durationInFrames={TEASER_DURATION} fps={30} width={1080} height={1920} />
  </>
);
