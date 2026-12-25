import { useEffect } from 'react';
import type { SpeechApi } from '../api/types';
import { useServices } from '../services/appServices';

/** How many screens need the display on. Tabs stay mounted, so two can overlap during a switch. */
const holders = new WeakMap<SpeechApi, number>();

function hold(speech: SpeechApi, change: 1 | -1) {
  const before = holders.get(speech) ?? 0;
  const after = before + change;
  holders.set(speech, after);
  if (before === 0 || after === 0) speech.setKeepAwake(after > 0).catch(() => {});
}

/** Stops the phone from locking for as long as `on` is true. */
export function useKeepAwake(on: boolean) {
  const { speech } = useServices();
  useEffect(() => {
    if (!on) return;
    hold(speech, 1);
    return () => hold(speech, -1);
  }, [on, speech]);
}
