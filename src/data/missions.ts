import type {AppData, Student} from './types';

/**
 * Weekly missions and the commitment guarantee.
 *
 * Each week a student sets their own goal. Uploading one video of what they're
 * working on that week completes the mission: they don't have to reach the
 * goal. After the trial weeks, a student who did every mission can claim a
 * full refund of the trial payment; everyone else is offered the rest of the
 * challenge. Doing every mission to the end unlocks a short call with the
 * teacher.
 *
 * Prototype: nothing is charged or refunded, and videos stay on this device.
 * Real uploads go to the private recordings bucket; real refunds go through Stripe.
 */

export type MissionSettings = {
  isOn: boolean;
  /** How long the whole challenge runs, in weeks. */
  weeks: number;
  /** The paid trial at the start, in weeks. The guarantee covers these. */
  trialWeeks: number;
  /** What the trial costs, in whole pounds. This is what a refund pays back. */
  trialPrice: number;
  /** How many days after the trial the refund can still be claimed. */
  claimDays: number;
  /** Length of the reward call, in minutes. */
  rewardMinutes: number;
  /** Where students book the reward call: a booking page or a Google Meet link. */
  rewardLink: string;
};

export type MissionVideo = {name: string; size: number; uploadedAt: number; /** This device only, for the demo. */ url?: string};

export type MissionWeek = {week: number; goal: string; setAt: number; video?: MissionVideo};

export type Guarantee = {
  /** The student asked for their trial payment back. */
  refundRequestedAt?: number;
  /** The admin sent the refund. */
  refundedAt?: number;
  /** The student chose to carry on with the rest of the challenge. */
  continuedAt?: number;
  /** The student opened the booking link for their reward call. */
  callBookedAt?: number;
};

export const defaultMissionSettings: MissionSettings = {
  isOn: true,
  weeks: 12,
  trialWeeks: 2,
  trialPrice: 49,
  claimDays: 7,
  rewardMinutes: 20,
  rewardLink: '',
};

const DAY = 24 * 60 * 60 * 1000;
export const WEEK = 7 * DAY;

export function missionSettingsOf(data: AppData): MissionSettings {
  return {...defaultMissionSettings, ...data.missionSettings};
}

/** Missions start when the admin starts them for a student (or they join the challenge). */
export function isOnMissions(student: Student): boolean {
  return student.missionsStartAt != null;
}

/** When the student's week 1 began. */
export function missionStart(student: Student): number {
  return student.missionsStartAt ?? Date.now();
}

/** The week they're in now, from 1. Past the end it is weeks + 1. */
export function currentWeek(settings: MissionSettings, student: Student, now = Date.now()): number {
  const week = Math.floor(Math.max(0, now - missionStart(student)) / WEEK) + 1;
  return Math.min(week, settings.weeks + 1);
}

export function missionFor(student: Student, week: number): MissionWeek | undefined {
  return (student.missions ?? []).find(m => m.week === week);
}

export const isMissionDone = (m: MissionWeek | undefined) => m?.video != null;

export type Tally = {
  /** Missions done so far. */
  done: number;
  /** Weeks that have started so far (including this one), up to the end. */
  due: number;
  /** Every week of the challenge. */
  total: number;
  /** Weeks that ended without a video. */
  missed: number;
};

export function tallyOf(settings: MissionSettings, student: Student, now = Date.now()): Tally {
  const week = currentWeek(settings, student, now);
  const due = Math.min(week, settings.weeks);
  let done = 0;
  let missed = 0;
  for (let w = 1; w <= due; w++) {
    if (isMissionDone(missionFor(student, w))) done++;
    else if (w < week) missed++;
  }
  return {done, due, total: settings.weeks, missed};
}

export type GuaranteeState =
  /** Still inside the trial. `isOnTrack` is false once a trial week ended without a video. */
  | {kind: 'trial'; isOnTrack: boolean; weeksLeft: number}
  /** Trial over and every trial mission done: they may claim the refund until `until`. */
  | {kind: 'earned'; until: number}
  /** Trial over but a mission was missed: no refund, offer the rest of the challenge. */
  | {kind: 'missed'}
  | {kind: 'requested'; at: number}
  | {kind: 'refunded'; at: number}
  | {kind: 'continued'; at: number}
  /** The claim window closed without a choice. They carry on. */
  | {kind: 'expired'};

export function trialMissionsDone(settings: MissionSettings, student: Student): boolean {
  for (let w = 1; w <= settings.trialWeeks; w++) if (!isMissionDone(missionFor(student, w))) return false;
  return true;
}

export function guaranteeOf(settings: MissionSettings, student: Student, now = Date.now()): GuaranteeState {
  const g = student.guarantee ?? {};
  if (g.refundedAt) return {kind: 'refunded', at: g.refundedAt};
  if (g.refundRequestedAt) return {kind: 'requested', at: g.refundRequestedAt};
  if (g.continuedAt) return {kind: 'continued', at: g.continuedAt};
  const trialEnds = missionStart(student) + settings.trialWeeks * WEEK;
  const allDone = trialMissionsDone(settings, student);
  if (now < trialEnds) {
    const week = currentWeek(settings, student, now);
    let isOnTrack = true;
    for (let w = 1; w < week; w++) if (!isMissionDone(missionFor(student, w))) isOnTrack = false;
    return {kind: 'trial', isOnTrack, weeksLeft: settings.trialWeeks - week + 1};
  }
  if (!allDone) return {kind: 'missed'};
  const until = trialEnds + settings.claimDays * DAY;
  return now < until ? {kind: 'earned', until} : {kind: 'expired'};
}

/** Every mission of the whole challenge done: the reward call is theirs. */
export function hasEarnedReward(settings: MissionSettings, student: Student): boolean {
  for (let w = 1; w <= settings.weeks; w++) if (!isMissionDone(missionFor(student, w))) return false;
  return true;
}

/** For use inside update(): the student's mission for a week, made if missing. */
export function draftMission(student: Student, week: number, now = Date.now()): MissionWeek {
  student.missions ??= [];
  let m = student.missions.find(x => x.week === week);
  if (!m) {
    m = {week, goal: '', setAt: now};
    student.missions.push(m);
    student.missions.sort((a, b) => a.week - b.week);
  }
  return m;
}

/** A short line for lists: "Week 3 of 12 · 2 of 3 missions". */
export function tallyText(settings: MissionSettings, student: Student, now = Date.now()): string {
  const t = tallyOf(settings, student, now);
  const week = currentWeek(settings, student, now);
  const where = week > settings.weeks ? 'Finished' : `Week ${week} of ${settings.weeks}`;
  return `${where} · ${t.done} of ${t.due} missions`;
}

export function guaranteeText(state: GuaranteeState): string {
  switch (state.kind) {
    case 'trial':
      return state.isOnTrack ? 'Trial, on track' : 'Trial, missed one';
    case 'earned':
      return 'Refund earned';
    case 'missed':
      return 'Missed trial';
    case 'requested':
      return 'Refund requested';
    case 'refunded':
      return 'Refunded';
    case 'continued':
      return 'Continuing';
    case 'expired':
      return 'Claim window closed';
  }
}
