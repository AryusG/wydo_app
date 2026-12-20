import type {AppData} from '../data/types';

const letters = 'abcdefghijkmnopqrstuvwxyz';
const pick = (n: number) => Array.from({length: n}, () => letters[Math.floor(Math.random() * letters.length)]).join('');

/**
 * A Meet link in Google's own shape. In the demo it is made up; once Google is
 * really connected, the Calendar API makes the real one when the call is saved.
 */
export const newMeetLink = () => `https://meet.google.com/${pick(3)}-${pick(4)}-${pick(3)}`;

export const isGoogleConnected = (data: AppData) => data.google?.isConnected === true;

/** Connect Google, and give every call that has no link one straight away. */
export function connectGoogle(d: AppData) {
  d.google = {isConnected: true};
  d.events.forEach(e => {
    if (!e.link) e.link = newMeetLink();
  });
}
