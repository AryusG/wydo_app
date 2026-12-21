import {describe, expect, it} from 'vitest';
import {applyMark, extensionOf, hasPassed, mayShareWithClass, queueOf, shareBlockedReason, sharedWithClass, storagePath} from './recordings';
import {seedData} from './seed';
import type {AppData, Recording, Student} from './types';

const year = new Date().getFullYear();
const rec = (over: Partial<Recording>): Recording => ({
  id: 'r1', studentId: 'a', lessonId: 'l1', blockId: 'b1', title: 'Take', path: 'a/r1.webm', mimeType: 'video/webm', sizeBytes: 1000,
  status: 'waiting', adminNote: '', reviewedAt: null, isSharedWithClass: false, createdAt: 1, ...over,
});
const student = (over: Partial<Student>): Student => ({
  id: 'a', name: 'Ann', cohortId: 'c1', courseAccess: 'all', hasCommunity: true, stageIndex: 0, isOnboarded: true,
  completedLessonIds: [], justUnlockedStageIndex: null, ...over,
});

describe('class sharing consent', () => {
  it('lets adults and students with no birth year share', () => {
    expect(mayShareWithClass({birthYear: year - 30})).toBe(true);
    expect(mayShareWithClass({})).toBe(true);
  });
  it('needs a parent yes for under 18s', () => {
    expect(mayShareWithClass({birthYear: year - 12})).toBe(false);
    expect(mayShareWithClass({birthYear: year - 12, parentConsent: true})).toBe(true);
  });
  it('only passed recordings can be shared', () => {
    expect(shareBlockedReason(rec({status: 'waiting'}), {})).toMatch(/passes/);
    expect(shareBlockedReason(rec({status: 'passed'}), {birthYear: year - 12})).toMatch(/parent/);
    expect(shareBlockedReason(rec({status: 'passed'}), {})).toBeNull();
  });
});

describe('who sees shared takes', () => {
  const data: AppData = {
    ...structuredClone(seedData),
    students: [
      student({id: 'a', cohortId: 'c1'}),
      student({id: 'b', name: 'Ben', cohortId: 'c1'}),
      student({id: 'c', name: 'Cat', cohortId: 'c2'}),
      student({id: 'd', name: 'Dee', cohortId: 'c1', birthYear: year - 12}),
      student({id: 'e', name: 'Eve', cohortId: null}),
    ],
  };
  const list = [
    rec({id: '1', studentId: 'a', status: 'passed', isSharedWithClass: true}),
    rec({id: '2', studentId: 'a', status: 'passed', isSharedWithClass: false}),
    rec({id: '3', studentId: 'a', status: 'failed', isSharedWithClass: true}),
    rec({id: '4', studentId: 'd', status: 'passed', isSharedWithClass: true}),
  ];
  it('shows a classmate only passed and shared takes from their own class', () => {
    expect(sharedWithClass(data, list, data.students[1]).map(r => r.id)).toEqual(['1']);
  });
  it('never shows another class or a student with no class', () => {
    expect(sharedWithClass(data, list, data.students[2])).toEqual([]);
    expect(sharedWithClass(data, list, data.students[4])).toEqual([]);
  });
  it('leaves out your own', () => {
    expect(sharedWithClass(data, list, data.students[0]).map(r => r.id)).toEqual([]);
  });
});

describe('marking', () => {
  it('failing takes it back from the class', () => {
    const r = applyMark(rec({status: 'passed', isSharedWithClass: true}), 'failed', 'Slower', 5);
    expect(r).toMatchObject({status: 'failed', adminNote: 'Slower', reviewedAt: 5, isSharedWithClass: false});
  });
  it('back to waiting clears the review time', () => {
    expect(applyMark(rec({status: 'passed', reviewedAt: 3}), 'waiting', '').reviewedAt).toBeNull();
  });
  it('a check passes once any take passes', () => {
    expect(hasPassed([rec({status: 'failed'}), rec({id: '2', status: 'passed'})], 'a', 'b1')).toBe(true);
    expect(hasPassed([rec({status: 'failed'})], 'a', 'b1')).toBe(false);
  });
  it('the queue shows the longest waiting first', () => {
    const q = queueOf([rec({id: 'new', createdAt: 9}), rec({id: 'old', createdAt: 2}), rec({id: 'p', status: 'passed'})], 'waiting');
    expect(q.map(r => r.id)).toEqual(['old', 'new']);
  });
});

describe('storage paths', () => {
  it('puts the file in the student folder with the right extension', () => {
    expect(storagePath('u1', 'x', 'video/webm;codecs=vp9')).toBe('u1/x.webm');
    expect(storagePath('u1', 'x', 'video/mp4')).toBe('u1/x.mp4');
    expect(extensionOf('video/quicktime')).toBe('mov');
  });
});
