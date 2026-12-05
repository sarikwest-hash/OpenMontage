import {Config} from '@remotion/cli/config';

// CPU-only rendering: ANGLE on SwiftShader gives WebGL without a GPU.
// Override with REMOTION_GL=angle (GPU machine) or another Remotion GL backend.
Config.setChromiumOpenGlRenderer((process.env.REMOTION_GL as 'swangle') ?? 'swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
if (process.env.REMOTION_BROWSER) {
  Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
}
