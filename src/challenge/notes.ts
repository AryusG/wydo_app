/** Note helpers for the challenge: where a note sits on the staff, and what a spoken answer means. */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];

/** "G2" → {letter: 'G', octave: 2}. Null if it isn't a natural note name. */
export function parseNote(note: string): {letter: Letter; octave: number} | null {
  const m = note.trim().match(/^([A-Ga-g])(-?\d)$/);
  return m ? {letter: m[1].toUpperCase() as Letter, octave: Number(m[2])} : null;
}

/** Steps up from C0, counting every line and space. */
export function stepOf(note: string): number | null {
  const n = parseNote(note);
  return n ? n.octave * 7 + LETTERS.indexOf(n.letter) : null;
}

/** The bottom line of each clef, as a step (bass: G2, treble: E4). */
export const BOTTOM_LINE = {bass: 18, treble: 30} as const;

/**
 * Where a note sits: 0 is the bottom line, 1 the space above it, 8 the top
 * line. Below 0 or above 8 needs ledger lines.
 */
export function staffPosition(note: string, clef: keyof typeof BOTTOM_LINE): number | null {
  const s = stepOf(note);
  return s == null ? null : s - BOTTOM_LINE[clef];
}

/** The ledger lines a note needs, as staff positions (even numbers outside 0 to 8). */
export function ledgerLines(position: number): number[] {
  const lines: number[] = [];
  for (let p = -2; p >= position; p -= 2) lines.push(p);
  for (let p = 10; p <= position; p += 2) lines.push(p);
  return lines;
}

/** What speech recognition writes for each letter name. */
const SOUNDS: Record<string, Letter> = {
  a: 'A', ay: 'A', eh: 'A', hey: 'A',
  b: 'B', be: 'B', bee: 'B', bea: 'B',
  c: 'C', see: 'C', sea: 'C', si: 'C', cee: 'C',
  d: 'D', dee: 'D', de: 'D',
  e: 'E', ee: 'E',
  f: 'F', ef: 'F', eff: 'F',
  g: 'G', gee: 'G', ji: 'G', jee: 'G',
};

/** The last note letter in what was heard ("it's a G" → G). Null if none. */
export function letterHeard(heard: string): Letter | null {
  const words = heard.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    const l = SOUNDS[words[i]];
    if (l) return l;
  }
  return null;
}

/** The nearest note name for a MIDI number, as letter + octave, and whether it's a natural. */
const CHROMA = ['C', null, 'D', null, 'E', 'F', null, 'G', null, 'A', null, 'B'] as const;
export function midiToNatural(midi: number): string | null {
  const l = CHROMA[((midi % 12) + 12) % 12];
  return l ? `${l}${Math.floor(midi / 12) - 1}` : null;
}

/** A round: `count` notes from the pool, never the same note twice in a row. */
export function makeRound(pool: string[], count: number, random = Math.random): string[] {
  const notes: string[] = [];
  for (let i = 0; i < count; i++) {
    const options = pool.length > 1 ? pool.filter(n => n !== notes[i - 1]) : pool;
    notes.push(options[Math.floor(random() * options.length)]);
  }
  return notes;
}
