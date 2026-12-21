import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import type {Session} from '@supabase/supabase-js';
import {supabase} from '../lib/supabase';

/**
 * Who is signed in, and how.
 *
 * - live: real accounts in Supabase. Everything is saved in the database.
 * - demo: the preview. Sign-in is pretend (you're always the admin) and the
 *   data stays in this browser. Used when Supabase isn't set up, in the
 *   artifact preview (VITE_DEMO=1), or with ?demo in the address.
 */
export type Role = 'admin' | 'student' | 'parent';
export type Profile = {id: string; email: string; displayName: string; role: Role; isOwner: boolean};

export const isDemo =
  !supabase || import.meta.env.VITE_DEMO === '1' || new URLSearchParams(window.location.search).has('demo');

const DEMO_SIGNED_IN = 'wydo-demo-signed-in';
const DEMO_PROFILE: Profile = {id: 'demo-admin', email: 'you@wydo.uk', displayName: 'You', role: 'admin', isOwner: true};

type AuthState = {
  mode: 'demo' | 'live';
  /** Still finding out whether someone is signed in. */
  isLoading: boolean;
  profile: Profile | null;
  /** Their student record, for students. */
  studentId: string | null;
  /** The students a parent account is linked to. */
  childIds: string[];
  /** Opened from a password reset email: ask for a new password. */
  isRecovering: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<{error: string | null; needsConfirm: boolean}>;
  sendReset: (email: string) => Promise<string | null>;
  setPassword: (password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function readDemo(): boolean {
  try {
    return window.localStorage.getItem(DEMO_SIGNED_IN) !== 'no';
  } catch {
    return true;
  }
}
function writeDemo(isIn: boolean) {
  try {
    window.localStorage.setItem(DEMO_SIGNED_IN, isIn ? 'yes' : 'no');
  } catch {
    // Storage blocked: sign-in just won't be remembered.
  }
}

/** Plain-English versions of Supabase's sign-in errors. */
export function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match. Try again, or reset your password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
  if (m.includes('already registered')) return 'There’s already an account with this email. Sign in instead.';
  if (m.includes('password should be')) return 'Use a password of at least 8 characters.';
  if (m.includes('rate limit')) return 'Too many tries. Wait a minute and try again.';
  return message;
}

type Who = {profile: Profile | null; studentId: string | null; childIds: string[]};

async function fetchProfile(session: Session): Promise<Who> {
  const db = supabase!;
  const [{data: p}, {data: s}, links] = await Promise.all([
    db.from('profiles').select('id, email, display_name, role, is_owner').eq('id', session.user.id).maybeSingle(),
    db.from('students').select('id').eq('user_id', session.user.id).maybeSingle(),
    db.from('parent_links').select('student_id').eq('parent_user', session.user.id),
  ]);
  if (!p) return {profile: null, studentId: null, childIds: []};
  return {
    profile: {id: p.id, email: p.email || session.user.email || '', displayName: p.display_name, role: p.role as Role, isOwner: p.is_owner},
    studentId: s?.id ?? null,
    // parent_links may not exist yet on an older database: no children then.
    childIds: links.error ? [] : (links.data ?? []).map(l => l.student_id as string),
  };
}

const redirectTo = () => `${window.location.origin}${window.location.pathname}`;

export function AuthProvider({children}: {children: ReactNode}) {
  const [isLoading, setIsLoading] = useState(!isDemo);
  const [profile, setProfile] = useState<Profile | null>(isDemo && readDemo() ? DEMO_PROFILE : null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [childIds, setChildIds] = useState<string[]>([]);
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    if (isDemo) return;
    const db = supabase!;
    let isActive = true;
    const apply = async (session: Session | null) => {
      if (!session) {
        if (isActive) {
          setProfile(null);
          setStudentId(null);
          setChildIds([]);
          setIsLoading(false);
        }
        return;
      }
      const next = await fetchProfile(session);
      if (!isActive) return;
      setProfile(next.profile);
      setStudentId(next.studentId);
      setChildIds(next.childIds);
      setIsLoading(false);
    };
    db.auth.getSession().then(({data}) => apply(data.session));
    const {data: sub} = db.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true);
      // Supabase asks not to await other calls inside this callback.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') setTimeout(() => apply(session), 0);
    });
    return () => {
      isActive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (isDemo) {
      writeDemo(true);
      setProfile(DEMO_PROFILE);
      return null;
    }
    const {error} = await supabase!.auth.signInWithPassword({email: email.trim(), password});
    return error ? friendly(error.message) : null;
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    if (isDemo) {
      writeDemo(true);
      setProfile(DEMO_PROFILE);
      return {error: null, needsConfirm: false};
    }
    const {data, error} = await supabase!.auth.signUp({
      email: email.trim(),
      password,
      options: {data: {name: name.trim()}, emailRedirectTo: redirectTo()},
    });
    if (error) return {error: friendly(error.message), needsConfirm: false};
    return {error: null, needsConfirm: !data.session};
  }, []);

  const sendReset = useCallback(async (email: string) => {
    if (isDemo) return null;
    const {error} = await supabase!.auth.resetPasswordForEmail(email.trim(), {redirectTo: redirectTo()});
    return error ? friendly(error.message) : null;
  }, []);

  const setPassword = useCallback(async (password: string) => {
    if (isDemo) return null;
    const {error} = await supabase!.auth.updateUser({password});
    if (!error) setIsRecovering(false);
    return error ? friendly(error.message) : null;
  }, []);

  const signOut = useCallback(async () => {
    if (isDemo) {
      writeDemo(false);
      setProfile(null);
      return;
    }
    await supabase!.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({mode: isDemo ? 'demo' : 'live', isLoading, profile, studentId, childIds, isRecovering, signIn, signUp, sendReset, setPassword, signOut}),
    [isLoading, profile, studentId, childIds, isRecovering, signIn, signUp, sendReset, setPassword, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
