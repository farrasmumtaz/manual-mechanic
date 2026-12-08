import { Composition, staticFile } from 'remotion';
import { Pitch, type PitchProps } from './Video';
import { scenes, totalFrames, fps } from './story.mjs';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';

const defaults: PitchProps = { scenes, captures: {}, music: null, narration: null, audioSegments: [], subtitles: [], draft: true };

export function RemotionRoot() {
  return <Composition id="ManualMechanic" component={Pitch} width={1920} height={1080} fps={fps} durationInFrames={totalFrames()} defaultProps={defaults}
    calculateMetadata={async () => {
      const response = await fetch(staticFile('capture-manifest.json'));
      if (!response.ok) throw new Error('Jalankan npm run capture sebelum render.');
      const manifest = await response.json();
      const voice = manifest.voice ?? {};
      const items = voice.scenes ?? scenes;
      return { durationInFrames: totalFrames(items), props: { ...defaults, scenes: items, captures: manifest.captures, music: manifest.audio?.music ?? null, narration: manifest.audio?.narration ?? null, audioSegments: voice.audioSegments ?? [], subtitles: voice.subtitles ?? [], draft: manifest.draft !== false } };
    }} />;
}
