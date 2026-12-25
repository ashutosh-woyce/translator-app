import { AppError } from '../api/errors';
import type { Lang, PlaybackApi, SpanishVoice, SpeechApi, SpeechLocale } from '../api/types';
import type { Settings } from '../store/settings';

const SLOW_RATE = 0.7;
/** In the order they are tried when the chosen one is missing. */
export const SPANISH_VOICES: SpanishVoice[] = ['es-MX', 'es-US', 'es-ES'];

/** The installed voice to speak with, or null when the phone has none for this language. */
export function pickVoice(installed: string[], lang: Lang, preferred: SpanishVoice): string | null {
  const wanted: string[] = lang === 'en' ? ['en-US'] : [preferred, ...SPANISH_VOICES];
  return (
    wanted.find(locale => installed.includes(locale)) ??
    installed.find(locale => locale.startsWith(`${lang}-`)) ??
    null
  );
}

/** The first installed variant to listen for, or else the first that can be obtained. */
export async function pickSpeechLocale(speech: Pick<SpeechApi, 'status'>, lang: Lang): Promise<SpeechLocale> {
  if (lang === 'en') return 'en-US';
  const statuses = await Promise.all(SPANISH_VOICES.map(locale => speech.status(locale)));
  const installed = statuses.indexOf('installed');
  const obtainable = statuses.findIndex(status => status !== 'unsupported');
  return SPANISH_VOICES[installed >= 0 ? installed : Math.max(obtainable, 0)];
}

/** Speaks with the person's voice and speed settings. Resolves when playback ends or is stopped. */
export async function speakText(
  playback: PlaybackApi,
  { spanishVoice, slow }: Pick<Settings, 'spanishVoice' | 'slow'>,
  text: string,
  lang: Lang,
  isCurrent: () => boolean,
): Promise<void> {
  const voice = pickVoice(await playback.installedLocales(), lang, spanishVoice);
  if (!isCurrent()) return;
  if (!voice) throw new AppError('voice_missing');
  await playback.speak(text, voice, slow ? SLOW_RATE : 1);
}
