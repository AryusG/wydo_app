import {describe, expect, it} from 'vitest';
import {ledgerLines, letterHeard, makeRound, midiToNatural, staffPosition} from './notes';

describe('challenge notes', () => {
  it('places bass clef notes on the staff', () => {
    expect(staffPosition('G2', 'bass')).toBe(0); // bottom line
    expect(staffPosition('A3', 'bass')).toBe(8); // top line
    expect(staffPosition('C4', 'bass')).toBe(10); // middle C, one ledger line above
    expect(staffPosition('C2', 'bass')).toBe(-4); // two ledger lines below
    expect(staffPosition('E4', 'treble')).toBe(0);
  });

  it('draws ledger lines outside the staff only', () => {
    expect(ledgerLines(4)).toEqual([]);
    expect(ledgerLines(10)).toEqual([10]);
    expect(ledgerLines(-3)).toEqual([-2]);
    expect(ledgerLines(-4)).toEqual([-2, -4]);
  });

  it('understands spoken letter names', () => {
    expect(letterHeard('see')).toBe('C');
    expect(letterHeard("it's a G")).toBe('G');
    expect(letterHeard('B')).toBe('B');
    expect(letterHeard('um, eff')).toBe('F');
    expect(letterHeard('hello there')).toBeNull();
  });

  it('names played pitches', () => {
    expect(midiToNatural(48)).toBe('C3');
    expect(midiToNatural(43)).toBe('G2');
    expect(midiToNatural(49)).toBeNull(); // C#3
  });

  it('never repeats a note twice in a row', () => {
    const round = makeRound(['C2', 'D2'], 20);
    expect(round).toHaveLength(20);
    for (let i = 1; i < round.length; i++) expect(round[i]).not.toBe(round[i - 1]);
  });
});
