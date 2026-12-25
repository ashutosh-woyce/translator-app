import { guard } from './errors';
import type { Spec } from './specs/NativePlayback';
import type { PlaybackApi } from './types';

export function createPlaybackApi(native: Spec): PlaybackApi {
  return {
    installedLocales: () => guard(() => native.installedLocales()),
    speak: (text, locale, rate) =>
      guard(async () => ((await native.speak(text, locale, rate)) === 'finished' ? 'finished' : 'stopped')),
    stop: () => guard(() => native.stop()),
    openVoiceInstaller: () => guard(() => native.openVoiceInstaller()),
  };
}
