import {describe, expect, it} from 'vitest';
import {detectPitch, midiOf, saidIt} from './ShiftCheck';

describe('shift check', () => {
  it('reads note names', () => {
    expect(midiOf('C4')).toBe(60);
    expect(midiOf('A4')).toBe(69);
    expect(midiOf('C2')).toBe(36); // cello open C
    expect(midiOf('Bb3')).toBe(58);
    expect(midiOf('F#3')).toBe(54);
    expect(midiOf('fourth')).toBeNull();
  });

  it('hears the pitch of a cello-range tone', () => {
    const rate = 44100;
    for (const f of [65.41, 146.83, 293.66, 587.33]) {
      const buf = new Float32Array(4096).map((_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / rate) + 0.2 * Math.sin((4 * Math.PI * f * i) / rate));
      const got = detectPitch(buf, rate)!;
      expect(Math.abs(1200 * Math.log2(got / f))).toBeLessThan(10);
    }
    expect(detectPitch(new Float32Array(4096), rate)).toBeNull();
  });

  it('matches what they say in any order or number style', () => {
    expect(saidIt('Fourth position', 'fourth position')).toBe(true);
    expect(saidIt('position four', 'fourth position')).toBe(true);
    expect(saidIt("I'm in 4th position", 'fourth position')).toBe(true);
    expect(saidIt('third position', 'fourth position')).toBe(false);
    expect(saidIt('half position', 'half position')).toBe(true);
  });
});
