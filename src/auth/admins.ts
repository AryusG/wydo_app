import {supabase} from '../lib/supabase';
import {isDemo} from './session';

/**
 * Who can open the admin view. An admin is anyone whose profile role is
 * 'admin'. Inviting an email with no account yet keeps an invite; signing up
 * with that email makes them an admin. The database stops anyone removing
 * the owner, or their own access.
 */
export type Admin = {id: string; email: string; name: string; isOwner: boolean};
export type Invite = {email: string; createdAt: number};
export type AdminList = {admins: Admin[]; invites: Invite[]};

const DEMO_KEY = 'wydo-demo-admins';
const demoStart: AdminList = {admins: [{id: 'demo-admin', email: 'you@wydo.uk', name: 'You', isOwner: true}], invites: []};

function readDemo(): AdminList {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw) as AdminList;
  } catch {
    // Storage blocked: start fresh.
  }
  return structuredClone(demoStart);
}
function writeDemo(list: AdminList) {
  try {
    window.localStorage.setItem(DEMO_KEY, JSON.stringify(list));
  } catch {
    // Same as above.
  }
}

export async function listAdmins(): Promise<AdminList> {
  if (isDemo) return readDemo();
  const db = supabase!;
  const [admins, invites] = await Promise.all([
    db.from('profiles').select('id, email, display_name, is_owner').eq('role', 'admin').order('created_at'),
    db.from('admin_invites').select('email, created_at').order('created_at'),
  ]);
  if (admins.error) throw admins.error;
  if (invites.error) throw invites.error;
  return {
    admins: admins.data.map(a => ({id: a.id, email: a.email, name: a.display_name, isOwner: a.is_owner})),
    invites: invites.data.filter(i => i.email).map(i => ({email: i.email, createdAt: new Date(i.created_at).getTime()})),
  };
}

/** Gives admin access to an email. Returns what happened, in words for the admin. */
export async function grantAdmin(rawEmail: string, myId: string): Promise<string> {
  const email = rawEmail.trim().toLowerCase();
  if (isDemo) {
    const list = readDemo();
    if (list.admins.some(a => a.email === email) || list.invites.some(i => i.email === email)) return `${email} already has admin access.`;
    list.invites.push({email, createdAt: Date.now()});
    writeDemo(list);
    return `Invite saved. ${email} becomes an admin when they create an account.`;
  }
  const db = supabase!;
  const {data: existing, error} = await db.from('profiles').select('id, role').eq('email', email).maybeSingle();
  if (error) throw error;
  if (existing?.role === 'admin') return `${email} is already an admin.`;
  if (existing) {
    const {error: e} = await db.from('profiles').update({role: 'admin'}).eq('id', existing.id);
    if (e) throw e;
    return `${email} is now an admin. They’ll see the admin view next time they open the app.`;
  }
  const {error: e} = await db.from('admin_invites').insert({email, invited_by: myId});
  if (e && !/duplicate/i.test(e.message)) throw e;
  return `Invite saved. ${email} becomes an admin as soon as they create an account with that email.`;
}

export async function removeAdmin(id: string): Promise<void> {
  if (isDemo) {
    const list = readDemo();
    if (list.admins.find(a => a.id === id)?.isOwner) throw new Error('The owner always keeps admin access.');
    list.admins = list.admins.filter(a => a.id !== id);
    writeDemo(list);
    return;
  }
  const {error} = await supabase!.from('profiles').update({role: 'student'}).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function cancelInvite(email: string): Promise<void> {
  if (isDemo) {
    const list = readDemo();
    list.invites = list.invites.filter(i => i.email !== email);
    writeDemo(list);
    return;
  }
  const {error} = await supabase!.from('admin_invites').delete().eq('email', email);
  if (error) throw error;
}
