/**
 * The sign-up sight-reading challenge. Set here in code, like the welcome
 * video: Verdy picks the notes, how many, and the time per note. These are
 * placeholders until Verdy sets the real ones.
 */
export const challenge = {
  title: 'The sight-reading challenge',
  /** Which clef the notes are written in. */
  clef: 'bass' as const,
  /** Notes the round is drawn from (letter + octave, middle C is C4). Naturals only for now. */
  pool: ['C2', 'D2', 'E2', 'F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4'],
  /** Notes in one round. Every one must be right to pass. */
  count: 10,
  /** Seconds per note. Running out of time counts as a miss. */
  secondsPerNote: 8,
  /** Where "Continue" goes after a pass. Empty: the button is hidden. Will be the plans page. */
  nextUrl: '',
};
