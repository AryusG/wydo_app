import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {applyMark, LINK_SECONDS, MAX_BYTES, sizeText, storagePath} from './recordings';
import {useStore} from './store';
import type {Recording, RecordingStatus} from './types';

/**
 * Where recordings live.
 *
 * Signed in (Supabase): rows in public.recordings and files in the private
 * "recordings" bucket. Row Level Security decides who sees what; the browser
 * only gets signed links that expire.
 *
 * Not signed in (the demo and previews): the list sits in the app's demo data
 * and the videos in this browser's IndexedDB, so nothing leaves the device.
 */

export type SendInput = {studentId: string; lessonId: string; blockId: string; title: string; file: Blob};

type Recordings = {
  list: Recording[];
  /** True when signed in and using Supabase. */
  isLive: boolean;
  send: (input: SendInput) => Promise<Recording>;
  mark: (id: string, status: RecordingStatus, note: string) => Promise<void>;
  setShared: (id: string, isShared: boolean) => Promise<void>;
  /** Take back one that hasn't been marked. */
  remove: (id: string) => Promise<void>;
  /** A link to play it. Expires after an hour when live. */
  linkOf: (rec: Recording) => Promise<string>;
  refresh: () => Promise<void>;
};

const Context = createContext<Recordings | null>(null);

// ---- Demo storage: videos in IndexedDB (falls back to memory when blocked) ----

const memory = new Map<string, Blob>();
const DB = 'wydo-recordings';
const STORE = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putFile(key: string, blob: Blob) {
  memory.set(key, blob);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Private mode or a sandboxed preview: it lives until the page reloads.
  }
}

async function getFile(key: string): Promise<Blob | null> {
  const hit = memory.get(key);
  if (hit) return hit;
  try {
    const db = await openDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function dropFile(key: string) {
  memory.delete(key);
  try {
    const db = await openDb();
    db.transaction(STORE, 'readwrite').objectStore(STORE).delete(key);
  } catch {
    // Nothing to do.
  }
}

const links = new Map<string, string>();

// ---- Supabase rows ----

type Row = {
  id: string;
  student_id: string;
  lesson_id: string;
  block_id: string;
  title: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  status: RecordingStatus;
  admin_note: string;
  reviewed_at: string | null;
  is_shared_with_class: boolean;
  created_at: string;
};

const fromRow = (r: Row): Recording => ({
  id: r.id,
  studentId: r.student_id,
  lessonId: r.lesson_id,
  blockId: r.block_id,
  title: r.title,
  path: r.storage_path,
  mimeType: r.mime_type,
  sizeBytes: Number(r.size_bytes),
  status: r.status,
  adminNote: r.admin_note,
  reviewedAt: r.reviewed_at ? Date.parse(r.reviewed_at) : null,
  isSharedWithClass: r.is_shared_with_class,
  createdAt: Date.parse(r.created_at),
});

const BUCKET = 'recordings';

function tooBig(file: Blob) {
  if (file.size > MAX_BYTES) throw new Error(`This video is ${sizeText(file.size)}. The limit is ${sizeText(MAX_BYTES)}, so record a shorter take or trim it first.`);
  if (file.size === 0) throw new Error('The recording is empty. Try recording again.');
}

export function RecordingsProvider({children}: {children: ReactNode}) {
  const {data, update} = useStore();
  const [isLive, setIsLive] = useState(false);
  const [rows, setRows] = useState<Recording[]>([]);

  const refresh = useCallback(async () => {
    if (!supabase || !isLive) return;
    const {data: got, error} = await supabase.from('recordings').select('*').order('created_at', {ascending: false});
    if (!error && got) setRows((got as Row[]).map(fromRow));
  }, [isLive]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    void supabase.auth.getSession().then(({data: s}) => setIsLive(s.session != null));
    const {data: sub} = supabase.auth.onAuthStateChange((_event, session) => setIsLive(session != null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const demoList = useMemo(() => data.recordings ?? [], [data.recordings]);

  const send = useCallback(
    async ({studentId, lessonId, blockId, title, file}: SendInput): Promise<Recording> => {
      tooBig(file);
      const id = crypto.randomUUID();
      const mimeType = file.type || 'video/webm';
      const path = storagePath(studentId, id, mimeType);
      const rec: Recording = {
        id, studentId, lessonId, blockId, title, path, mimeType, sizeBytes: file.size,
        status: 'waiting', adminNote: '', reviewedAt: null, isSharedWithClass: false, createdAt: Date.now(),
      };
      if (isLive && supabase) {
        const up = await supabase.storage.from(BUCKET).upload(path, file, {contentType: mimeType, upsert: false});
        if (up.error) throw new Error(`Couldn't upload: ${up.error.message}`);
        const ins = await supabase.from('recordings').insert({
          id, student_id: studentId, lesson_id: lessonId, block_id: blockId, title, storage_path: path, mime_type: mimeType, size_bytes: file.size,
        }).select('*').single();
        if (ins.error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw new Error(`Couldn't save it: ${ins.error.message}`);
        }
        const saved = fromRow(ins.data as Row);
        setRows(prev => [saved, ...prev]);
        return saved;
      }
      await putFile(path, file);
      update(draft => {
        draft.recordings = [...(draft.recordings ?? []), rec];
      });
      return rec;
    },
    [isLive, update],
  );

  const mark = useCallback(
    async (id: string, status: RecordingStatus, note: string) => {
      if (isLive && supabase) {
        const {data: got, error} = await supabase.from('recordings').update({status, admin_note: note}).eq('id', id).select('*').single();
        if (error) throw new Error(error.message);
        const saved = fromRow(got as Row);
        setRows(prev => prev.map(r => (r.id === id ? saved : r)));
        return;
      }
      update(draft => {
        draft.recordings = (draft.recordings ?? []).map(r => (r.id === id ? applyMark(r, status, note) : r));
      });
    },
    [isLive, update],
  );

  const setShared = useCallback(
    async (id: string, isShared: boolean) => {
      if (isLive && supabase) {
        const {data: got, error} = await supabase.from('recordings').update({is_shared_with_class: isShared}).eq('id', id).select('*').single();
        if (error) throw new Error(error.message);
        const saved = fromRow(got as Row);
        setRows(prev => prev.map(r => (r.id === id ? saved : r)));
        return;
      }
      update(draft => {
        draft.recordings = (draft.recordings ?? []).map(r => (r.id === id && r.status === 'passed' ? {...r, isSharedWithClass: isShared} : r));
      });
    },
    [isLive, update],
  );

  const remove = useCallback(
    async (id: string) => {
      const rec = (isLive ? rows : demoList).find(r => r.id === id);
      if (!rec) return;
      if (isLive && supabase) {
        const {error} = await supabase.from('recordings').delete().eq('id', id);
        if (error) throw new Error(error.message);
        await supabase.storage.from(BUCKET).remove([rec.path]);
        setRows(prev => prev.filter(r => r.id !== id));
        return;
      }
      await dropFile(rec.path);
      update(draft => {
        draft.recordings = (draft.recordings ?? []).filter(r => r.id !== id);
      });
    },
    [isLive, rows, demoList, update],
  );

  const linkOf = useCallback(
    async (rec: Recording) => {
      if (isLive && supabase) {
        const {data: got, error} = await supabase.storage.from(BUCKET).createSignedUrl(rec.path, LINK_SECONDS);
        if (error || !got) throw new Error(error?.message ?? 'No link');
        return got.signedUrl;
      }
      const cached = links.get(rec.path);
      if (cached) return cached;
      const blob = await getFile(rec.path);
      if (!blob) throw new Error('This demo video was recorded in another browser, so it can\'t play here.');
      const url = URL.createObjectURL(blob);
      links.set(rec.path, url);
      return url;
    },
    [isLive],
  );

  const value = useMemo<Recordings>(
    () => ({list: isLive ? rows : demoList, isLive, send, mark, setShared, remove, linkOf, refresh}),
    [isLive, rows, demoList, send, mark, setShared, remove, linkOf, refresh],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useRecordings(): Recordings {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useRecordings must be used inside RecordingsProvider');
  return ctx;
}
