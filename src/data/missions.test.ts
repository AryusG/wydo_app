import {describe, expect, it} from 'vitest';
import {currentWeek, defaultMissionSettings, guaranteeOf, hasEarnedReward, tallyOf, WEEK, type MissionWeek} from './missions';
import type {Student} from './types';

const s = defaultMissionSettings;
const now = Date.UTC(2026, 11, 21);
const video = {name: 'v.mp4', size: 1, uploadedAt: now};
const done = (...weeks: number[]): MissionWeek[] => weeks.map(week => ({week, goal: 'g', setAt: now, video}));
const student = (weeksAgo: number, missions: MissionWeek[] = [], guarantee?: Student['guarantee']): Student => ({
  id: 'x', name: 'X', cohortId: null, courseAccess: 'all', hasCommunity: true, stageIndex: 0, isOnboarded: true,
  completedLessonIds: [], justUnlockedStageIndex: null, missionsStartAt: now - weeksAgo * WEEK, missions, guarantee,
});

describe('weekly missions', () => {
  it('counts weeks from the start, capped after the end', () => {
    expect(currentWeek(s, student(0), now)).toBe(1);
    expect(currentWeek(s, student(1.5), now)).toBe(2);
    expect(currentWeek(s, student(40), now)).toBe(13);
  });

  it('a goal without a video is not a done mission', () => {
    const t = tallyOf(s, student(2.5, [...done(1), {week: 2, goal: 'g', setAt: now}]), now);
    expect(t).toEqual({done: 1, due: 3, total: 12, missed: 1});
  });

  it('refund is earned only when every trial week has a video, and only inside the claim window', () => {
    expect(guaranteeOf(s, student(1.5, done(1, 2)), now).kind).toBe('trial');
    expect(guaranteeOf(s, student(2.2, done(1, 2)), now).kind).toBe('earned');
    expect(guaranteeOf(s, student(2.2, done(1)), now).kind).toBe('missed');
    expect(guaranteeOf(s, student(3.5, done(1, 2)), now).kind).toBe('expired');
  });

  it('a missed trial week takes the student off track during the trial', () => {
    expect(guaranteeOf(s, student(1.5, []), now)).toMatchObject({kind: 'trial', isOnTrack: false});
    expect(guaranteeOf(s, student(1.5, done(1)), now)).toMatchObject({kind: 'trial', isOnTrack: true});
  });

  it("the student's choice wins over the clock", () => {
    expect(guaranteeOf(s, student(2.2, done(1, 2), {refundRequestedAt: now}), now).kind).toBe('requested');
    expect(guaranteeOf(s, student(2.2, done(1, 2), {refundRequestedAt: now, refundedAt: now}), now).kind).toBe('refunded');
    expect(guaranteeOf(s, student(2.2, done(1, 2), {continuedAt: now}), now).kind).toBe('continued');
  });

  it('the reward call needs every week done', () => {
    const all = done(...Array.from({length: 12}, (_, i) => i + 1));
    expect(hasEarnedReward(s, student(12, all))).toBe(true);
    expect(hasEarnedReward(s, student(12, all.slice(1)))).toBe(false);
  });
});
