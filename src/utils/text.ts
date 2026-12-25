type Pair = { en: string; es: string };

const normalize = (text: string) => text.trim().toLowerCase();

/** Lets a search for "donde" find "¿Dónde…?". */
const fold = (text: string) => normalize(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const samePhrase = (a: Pair, b: Pair) =>
  normalize(a.en) === normalize(b.en) && normalize(a.es) === normalize(b.es);

export function matchesSearch(phrase: Pair, query: string): boolean {
  const wanted = fold(query);
  return fold(phrase.en).includes(wanted) || fold(phrase.es).includes(wanted);
}
