/**
 * Optic Lens 02 — Curated 8-Hue Low-Saturation Tinted Plate Palette
 */
export const TINTED_HUE_PALETTE = [
  '#33415c', // Slate Indigo
  '#1f4b56', // Deep Teal
  '#28456c', // Cobalt Mist
  '#264d42', // Sage Pine
  '#694626', // Warm Amber
  '#633447', // Muted Rose
  '#47355c', // Plum Dusk
  '#323846', // Graphite
] as const;

/**
 * Deterministic FNV-1a 32-bit hash for stable hue selection across sessions.
 */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function getDeterministicHue(seed: string): string {
  const index = hashString(seed || 'bootly') % TINTED_HUE_PALETTE.length;
  return TINTED_HUE_PALETTE[index] ?? TINTED_HUE_PALETTE[0];
}

const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;
const LATIN_WORD_REGEX = /[A-Za-z0-9]+/g;

/**
 * Generates a crisp 1–2 char monogram from a site title (or fallback string).
 * - CJK titles: first meaningful CJK character
 * - Latin titles: up to 2 uppercase initials (or first 2 letters of single word)
 */
export function generateMonogram(title: string, fallback = 'B'): string {
  const clean = (title || '').trim();
  if (!clean) return fallback;

  const firstChar = clean[0] ?? '';
  if (CJK_REGEX.test(firstChar)) {
    return firstChar;
  }

  const words = clean.match(LATIN_WORD_REGEX);
  if (words && words.length > 0) {
    if (words.length >= 2) {
      return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
    }
    const word = words[0]!;
    if (word.length <= 3) {
      return word.toUpperCase();
    }
    return word.slice(0, 2).toUpperCase();
  }

  const cjkMatch = clean.match(CJK_REGEX);
  if (cjkMatch) return cjkMatch[0];

  return clean.slice(0, 2).toUpperCase();
}
