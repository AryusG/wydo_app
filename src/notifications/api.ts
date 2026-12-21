import {useCallback, useEffect, useState} from 'react';
import {supabase} from '../lib/supabase';
import type {Notice} from '../data/notifications';

/** A row of public.notifications (migration 0009). */
export type NotificationRow = {
  id: string;
  kind: 'welcome' | 'receipt' | 'payment_failed' | 'recording_reviewed' | 'practice_reminder' | 'call_reminder' | 'general';
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export type EmailSettings = {email_updates: boolean; email_reminders: boolean};

/** Where a stored link goes in the student app. Unknown links open the journey. */
export function targetOf(link: string | null): Notice['target'] {
  if (link?.startsWith('/calendar')) return 'calendar';
  if (link?.startsWith('/community')) return 'community';
  return 'journey';
}

export function toNotice(row: NotificationRow): Notice & {isRead: boolean} {
  return {
    id: `db-${row.id}`,
    at: Date.parse(row.created_at),
    kind: row.kind,
    fromId: null,
    text: row.body ? `${row.title}. ${row.body}` : row.title,
    target: targetOf(row.link),
    isRead: row.read_at !== null,
  };
}

/**
 * The signed-in user's stored notifications, kept live. Returns nothing when
 * Supabase isn't set up or nobody is signed in, so the demo keeps working on
 * its local data. Opening the app also records when the user was last seen,
 * which is what practice reminders go by.
 */
export function useServerNotifications() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let isCancelled = false;
    void client.auth.getUser().then(({data}) => !isCancelled && setUserId(data.user?.id ?? null));
    const {data: sub} = client.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => {
      isCancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    let isCancelled = false;
    void client
      .from('notifications')
      .select('id, kind, title, body, link, read_at, created_at')
      .order('created_at', {ascending: false})
      .limit(50)
      .then(({data}) => !isCancelled && setRows((data ?? []) as NotificationRow[]));
    void client.from('notification_settings').update({last_seen_at: new Date().toISOString()}).eq('user_id', userId);

    const channel = client
      .channel(`notifications-${userId}`)
      .on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}`}, payload =>
        setRows(prev => [payload.new as NotificationRow, ...prev.filter(r => r.id !== (payload.new as NotificationRow).id)]),
      )
      .subscribe();
    return () => {
      isCancelled = true;
      void client.removeChannel(channel);
    };
  }, [userId]);

  const markAllRead = useCallback(async () => {
    if (!supabase || !userId) return;
    const now = new Date().toISOString();
    setRows(prev => prev.map(r => (r.read_at ? r : {...r, read_at: now})));
    await supabase.from('notifications').update({read_at: now}).is('read_at', null).eq('user_id', userId);
  }, [userId]);

  // Signed out: show nothing, even if rows from the last user are still held.
  const mine = userId ? rows : [];
  return {notices: mine.map(toNotice), unread: mine.filter(r => !r.read_at).length, markAllRead, isSignedIn: userId !== null};
}

/** The signed-in user's email choices. Null until loaded, or when signed out. */
export function useEmailSettings() {
  const [settings, setSettings] = useState<(EmailSettings & {userId: string}) | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    void (async () => {
      const {data: auth} = await client.auth.getUser();
      if (!auth.user) return;
      const {data} = await client.from('notification_settings').select('email_updates, email_reminders').eq('user_id', auth.user.id).maybeSingle();
      if (data) setSettings({...(data as EmailSettings), userId: auth.user.id});
    })();
  }, []);

  const change = useCallback(
    async (patch: Partial<EmailSettings>) => {
      if (!supabase || !settings) return;
      setSettings({...settings, ...patch});
      await supabase.from('notification_settings').update(patch).eq('user_id', settings.userId);
    },
    [settings],
  );

  return {settings, change};
}
