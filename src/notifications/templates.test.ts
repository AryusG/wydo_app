import mine from './templates.ts?raw';
import server from '../../supabase/functions/send-emails/templates.ts?raw';
import {describe, expect, it} from 'vitest';
import {escapeHtml, render, safeUrl, SAMPLE_DATA, TEMPLATE_INFO, type TemplateId} from './templates';
import {targetOf} from './api';

const ids = Object.keys(TEMPLATE_INFO) as TemplateId[];

describe('email templates', () => {
  it('the Edge Function copy matches this file (run npm run sync:emails)', () => {
    expect(server).toBe(mine);
  });

  it.each(ids)('%s renders a subject, plain text and HTML', id => {
    const e = render(id, SAMPLE_DATA[id] as never);
    expect(e.subject.length).toBeGreaterThan(5);
    expect(e.text).toContain('Hi Mia,');
    expect(e.html).toContain('<!doctype html>');
    expect(e.html).toContain('Change which emails you get');
  });

  it('escapes names and notes so they cannot inject HTML', () => {
    const e = render('recording_reviewed', {name: '<script>x</script>', lesson: 'A & B', passed: true, note: '"><img src=x onerror=alert(1)>'});
    expect(e.html).not.toContain('<script>');
    expect(e.html).not.toContain('<img');
    expect(e.html).toContain('A &amp; B');
    expect(escapeHtml(`<'">&`)).toBe('&lt;&#39;&quot;&gt;&amp;');
  });

  it('only links to https, falling back to the app', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('https://app.wydo.uk');
    expect(safeUrl('http://example.com')).toBe('https://app.wydo.uk');
    expect(safeUrl('https://meet.google.com/abc')).toBe('https://meet.google.com/abc');
    const e = render('call_reminder', {title: 'Group call', when: 'Tue', meetUrl: 'javascript:alert(1)'});
    expect(e.html).not.toContain('javascript:');
  });

  it('a trial receipt says when the first charge is', () => {
    const e = render('receipt', SAMPLE_DATA.receipt);
    expect(e.subject).toBe('Your 12-week challenge trial has started');
    expect(e.text).toContain("won't be charged until 4 Jan 2027");
  });

  it('a failed recording asks for another go, a pass does not', () => {
    expect(render('recording_reviewed', {lesson: 'Scales', passed: false}).text).toContain('record it again');
    expect(render('recording_reviewed', {lesson: 'Scales', passed: true}).text).not.toContain('record it again');
    expect(render('recording_reviewed', {lesson: 'Scales', passed: true}).text).toContain('Hi there,');
  });

  it('stored links open the right tab', () => {
    expect(targetOf('/calendar')).toBe('calendar');
    expect(targetOf('/community/post/1')).toBe('community');
    expect(targetOf('/journey')).toBe('journey');
    expect(targetOf(null)).toBe('journey');
  });
});
