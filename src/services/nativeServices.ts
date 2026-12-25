import { createPlaybackApi } from '../api/playback';
import { createSpeechApi } from '../api/speech';
import NativePlayback from '../api/specs/NativePlayback';
import NativeSpeech from '../api/specs/NativeSpeech';
import NativeTranslator from '../api/specs/NativeTranslator';
import { createTranslatorApi } from '../api/translator';
import type { NativeServices } from './appServices';

export function createNativeServices(): NativeServices {
  if (!NativeSpeech || !NativeTranslator || !NativePlayback) {
    throw new Error('The VozPuente native modules are missing. Rebuild the app.');
  }
  return {
    speech: createSpeechApi(NativeSpeech),
    translator: createTranslatorApi(NativeTranslator),
    playback: createPlaybackApi(NativePlayback),
  };
}
