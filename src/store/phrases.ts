import { create } from 'zustand';
import { LIMITS } from '../constants/limits';
import { samePhrase } from '../utils/text';
import { useSettings } from './settings';
import { deviceStorage, load, save, type KeyValueStorage } from './storage';

export interface Phrase {
  id: string;
  en: string;
  es: string;
  createdAt: number;
}
export type PhraseList = 'saved' | 'recent';

export interface PhrasesState {
  /** Both lists are newest first. */
  saved: Phrase[];
  recent: Phrase[];
  toggleSaved(en: string, es: string): void;
  isSaved(en: string, es: string): boolean;
  recordRecent(en: string, es: string): void;
  remove(list: PhraseList, id: string): Phrase | undefined;
  restore(list: PhraseList, phrase: Phrase): void;
  clearRecent(): void;
}

function readPhrases(value: unknown): Phrase[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Phrase =>
      typeof item?.id === 'string' &&
      typeof item.en === 'string' &&
      typeof item.es === 'string' &&
      typeof item.createdAt === 'number',
  );
}

export function createPhrasesStore(storage: KeyValueStorage, keepHistory: () => boolean) {
  const stored = load(storage, 'phrases');
  return create<PhrasesState>()((set, get) => {
    const commit = (changes: Partial<Pick<PhrasesState, PhraseList>>) => {
      set(changes);
      const { saved, recent } = get();
      save(storage, 'phrases', { saved, recent });
    };
    /** Times always increase, so they give both the order and a unique id. */
    const newPhrase = (list: Phrase[], en: string, es: string): Phrase => {
      const createdAt = Math.max(Date.now(), (list[0]?.createdAt ?? 0) + 1);
      return { id: String(createdAt), en: en.trim(), es: es.trim(), createdAt };
    };
    return {
      saved: readPhrases(stored.saved),
      recent: readPhrases(stored.recent),
      isSaved: (en, es) => get().saved.some(phrase => samePhrase(phrase, { en, es })),
      toggleSaved(en, es) {
        const { saved } = get();
        const others = saved.filter(phrase => !samePhrase(phrase, { en, es }));
        commit({ saved: others.length < saved.length ? others : [newPhrase(saved, en, es), ...saved] });
      },
      recordRecent(en, es) {
        if (!keepHistory()) return;
        const { recent } = get();
        const others = recent.filter(phrase => !samePhrase(phrase, { en, es }));
        commit({ recent: [newPhrase(recent, en, es), ...others].slice(0, LIMITS.recentMax) });
      },
      remove(list, id) {
        const removed = get()[list].find(phrase => phrase.id === id);
        if (removed) commit({ [list]: get()[list].filter(phrase => phrase.id !== id) });
        return removed;
      },
      restore(list, phrase) {
        if (get()[list].some(other => other.id === phrase.id || samePhrase(other, phrase))) return;
        commit({ [list]: [...get()[list], phrase].sort((a, b) => b.createdAt - a.createdAt) });
      },
      clearRecent: () => commit({ recent: [] }),
    };
  });
}

export const usePhrases = createPhrasesStore(deviceStorage, () => useSettings.getState().keepHistory);
