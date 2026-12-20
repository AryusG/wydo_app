import {ledgerLines, staffPosition} from './notes';

const GAP = 16; // between staff lines
const BOTTOM = 136; // y of the bottom line
const yOf = (position: number) => BOTTOM - (position * GAP) / 2;
const NOTE_X = 196;

type Props = {
  note: string;
  clef: 'bass';
  /** right / wrong colours the note after an answer. */
  state?: 'idle' | 'right' | 'wrong';
  /** Smaller staff, for the list of misses. */
  isSmall?: boolean;
};

/** One note on a five-line staff, drawn in SVG. */
export function Staff({note, clef, state = 'idle', isSmall = false}: Props) {
  const position = staffPosition(note, clef) ?? 4;
  const y = yOf(position);
  const isStemDown = position >= 4;
  const ink = state === 'right' ? 'var(--color-success)' : state === 'wrong' ? 'var(--color-error)' : 'var(--color-text-primary)';
  return (
    <svg
      viewBox="0 40 300 145"
      className={isSmall ? 'challenge-staff challenge-staff-small' : 'challenge-staff'}
      role="img"
      aria-label={isSmall ? `${note}` : 'A note on the staff. Name it.'}
    >
      {[0, 2, 4, 6, 8].map(p => (
        <line key={p} x1="16" x2="284" y1={yOf(p)} y2={yOf(p)} stroke="var(--color-text-secondary)" strokeWidth="2" opacity="0.55" />
      ))}
      <BassClef />
      {ledgerLines(position).map(p => (
        <line key={p} x1={NOTE_X - 22} x2={NOTE_X + 22} y1={yOf(p)} y2={yOf(p)} stroke="var(--color-text-secondary)" strokeWidth="2" />
      ))}
      <g className={state === 'wrong' ? 'challenge-note challenge-shake' : 'challenge-note'} fill={ink}>
        <ellipse cx={NOTE_X} cy={y} rx="11" ry="8" transform={`rotate(-20 ${NOTE_X} ${y})`} />
        {isStemDown ? <rect x={NOTE_X - 11} y={y} width="3" height="56" /> : <rect x={NOTE_X + 8} y={y - 56} width="3" height="56" />}
      </g>
    </svg>
  );
}

/** A bass (F) clef: the curl starts on the F line, two dots either side of it. */
function BassClef() {
  const f = yOf(6);
  return (
    <g fill="var(--color-text-primary)" stroke="var(--color-text-primary)">
      <circle cx="42" cy={f} r="6" stroke="none" />
      <path d={`M38 ${f} C36 ${f - 22} 76 ${f - 26} 76 ${f + 2} C76 ${f + 30} 56 ${f + 48} 30 ${f + 58}`} fill="none" strokeWidth="5" strokeLinecap="round" />
      <circle cx="90" cy={f - GAP / 2} r="3.5" stroke="none" />
      <circle cx="90" cy={f + GAP / 2} r="3.5" stroke="none" />
    </g>
  );
}
