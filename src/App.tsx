import {useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Theme} from '@astryxdesign/core/theme';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {themes, defaultThemeSlug} from './astryx-themes';
import {EXAMPLE_STUDENT_ID, findStudent, firstName} from './data/access';
import {StoreProvider, useStore} from './data/store';
import {loadRemote, saveRemote} from './data/remote';
import type {AppData} from './data/types';
import {supabase} from './lib/supabase';
import {AuthPage, NewPasswordPage} from './auth/AuthPage';
import {AuthProvider, useAuth} from './auth/session';
import {StudentApp} from './student/StudentApp';
import {PreviewBarContext} from './student/previewBar';
import './guide/motion.css';
import {AccessEditor} from './teacher/AccessEditor';
import {TeacherApp} from './teacher/TeacherApp';

type Mode = 'admin' | 'student';

function ModeSwitch({mode, onChange}: {mode: Mode; onChange: (mode: Mode) => void}) {
  const isNarrow = useMediaQuery('(max-width: 600px)');
  return (
    <SegmentedControl label="View" value={mode} onChange={value => onChange(value as Mode)}>
      <SegmentedControlItem value="admin" label={isNarrow ? 'Admin' : 'Admin view'} />
      <SegmentedControlItem value="student" label={isNarrow ? 'Student' : 'Student view'} />
    </SegmentedControl>
  );
}

function Root() {
  const {data} = useStore();
  const [mode, setMode] = useState<Mode>('admin');
  // The student view always opens on the example student. A real student only by choice.
  const [studentId, setStudentId] = useState<string>(EXAMPLE_STUDENT_ID);
  const [isAccessOpen, setIsAccessOpen] = useState(false);
  const activeId = findStudent(data, studentId) ? studentId : EXAMPLE_STUDENT_ID;

  const preview = (id: string) => {
    setStudentId(id);
    setMode('student');
  };
  const modeSwitch = (
    <ModeSwitch
      mode={mode}
      onChange={next => {
        if (next === 'student') setStudentId(EXAMPLE_STUDENT_ID);
        setMode(next);
      }}
    />
  );

  if (mode === 'admin' || !findStudent(data, activeId)) return <TeacherApp modeSwitch={modeSwitch} onPreview={preview} />;
  return (
    <>
      <PreviewFrame studentId={activeId} onStudentChange={setStudentId} onOpenAccess={() => setIsAccessOpen(true)} modeSwitch={modeSwitch} />
      <BottomSheet label="Student access" isOpen={isAccessOpen} onOpenChange={setIsAccessOpen} height="tall" padding={5}>
        <VStack gap={5}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={2}>Access for {findStudent(data, activeId)?.name}</Heading>
            <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={() => setIsAccessOpen(false)} />
          </HStack>
          <AccessEditor studentId={activeId} />
        </VStack>
      </BottomSheet>
    </>
  );
}

/**
 * The student view as the admin sees it: a slim bar saying whose view this is,
 * a way to switch to a real student (or back), and their access.
 */
function PreviewFrame({studentId, onStudentChange, onOpenAccess, modeSwitch}: {studentId: string; onStudentChange: (id: string) => void; onOpenAccess: () => void; modeSwitch: ReactNode}) {
  const {data} = useStore();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const student = findStudent(data, studentId);
  const isExample = student ? student.isExample === true : true;
  const isNarrow = useMediaQuery('(max-width: 600px)');
  const bar = isNarrow ? (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Button size="sm" variant="ghost" label={isExample ? 'Example' : firstName(student?.name ?? '')} tooltip="View as another student" onClick={() => setIsPickerOpen(true)} />
        </StackItem>
        <Button size="sm" label="Access" onClick={onOpenAccess} />
        {modeSwitch}
      </HStack>
    </Stack>
  ) : (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Text type="supporting" weight="semibold" maxLines={1}>
            {isExample ? 'Example student' : `Viewing as ${student?.name}`}
          </Text>
        </StackItem>
        {isExample ? (
          <Button size="sm" variant="ghost" label="View as another student" onClick={() => setIsPickerOpen(true)} />
        ) : (
          <Button size="sm" variant="ghost" label="Back to example" onClick={() => onStudentChange(EXAMPLE_STUDENT_ID)} />
        )}
        <Button size="sm" label="Access" onClick={onOpenAccess} />
        {modeSwitch}
      </HStack>
    </Stack>
  );
  return (
    <PreviewBarContext.Provider value={bar}>
      <StudentApp key={studentId} studentId={studentId} isPreview />
      <Dialog isOpen={isPickerOpen} onOpenChange={setIsPickerOpen} width={420} padding={5}>
        <VStack gap={4}>
          <DialogHeader title="View as another student" subtitle="You'll see exactly what they see. Their access only changes if you type CHANGE." onOpenChange={setIsPickerOpen} />
          <List edge="flush">
            {!isExample && (
              <Item
                label="Example student"
                description="Safe to change. Not a real student."
                onClick={() => {
                  setIsPickerOpen(false);
                  onStudentChange(EXAMPLE_STUDENT_ID);
                }}
              />
            )}
            {data.students.map(s => (
              <Item
                key={s.id}
                label={s.name}
                isSelected={s.id === studentId}
                description={data.cohorts.find(c => c.id === s.cohortId)?.name ?? 'No cohort'}
                startContent={<Avatar name={s.name} size="sm" tooltip={false} />}
                onClick={() => {
                  setIsPickerOpen(false);
                  onStudentChange(s.id);
                }}
              />
            ))}
          </List>
        </VStack>
      </Dialog>
    </PreviewBarContext.Provider>
  );
}

const fullPage: CSSProperties = {minHeight: '100dvh', backgroundColor: 'var(--color-background-body)'};
const toastStyle: CSSProperties = {position: 'fixed', insetInline: 0, bottom: 'var(--spacing-5)', zIndex: 50, pointerEvents: 'none'};

function Loading() {
  return (
    <Center axis="both" style={fullPage}>
      <Spinner label="Loading" />
    </Center>
  );
}

/** A full-page message with a way out, for accounts that can't open anything yet. */
function Message({title, text}: {title: string; text: string}) {
  const auth = useAuth();
  return (
    <Center axis="both" padding={6} style={fullPage}>
      <Card padding={8} width={420}>
        <VStack gap={4}>
          <Heading level={2}>{title}</Heading>
          <Text color="secondary">{text}</Text>
          <HStack>
            <Button label="Sign out" variant="secondary" onClick={() => void auth.signOut()} />
          </HStack>
        </VStack>
      </Card>
    </Center>
  );
}

/**
 * Loads the signed-in user's data from Supabase and saves changes back,
 * a moment after each one so typing doesn't send a write per key.
 */
function LiveData({children}: {children: ReactNode}) {
  const auth = useAuth();
  const isAdmin = auth.profile?.role === 'admin';
  const [initial, setInitial] = useState<AppData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const base = useRef<AppData | null>(null);
  const pending = useRef<AppData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSaving = useRef(false);

  useEffect(() => {
    loadRemote(supabase!, isAdmin)
      .then(data => {
        base.current = data;
        setInitial(data);
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [isAdmin]);

  const flush = useCallback(async () => {
    if (isSaving.current || !pending.current || !base.current) return;
    const next = pending.current;
    isSaving.current = true;
    try {
      await saveRemote(supabase!, base.current, next, {isAdmin, myStudentId: auth.studentId});
      base.current = next;
      setSaveError(null);
    } catch (e) {
      // Keep the last saved version as the base, so the next change retries this one too.
      setSaveError((e as {message?: string}).message ?? 'Could not save.');
    } finally {
      isSaving.current = false;
      if (pending.current !== base.current) timer.current = setTimeout(flush, 700);
    }
  }, [isAdmin, auth.studentId]);

  const onChange = useCallback(
    (_prev: AppData, next: AppData) => {
      pending.current = next;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush],
  );

  // Don't lose the last change when the tab closes.
  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [flush]);

  if (loadError) return <Message title="Couldn’t load your school" text={`Check your connection and reload. (${loadError})`} />;
  if (!initial) return <Loading />;
  return (
    <StoreProvider persistence={{initial, onChange}}>
      {children}
      {saveError && (
        <Center style={toastStyle}>
          <Banner status="error" title="Couldn’t save your last change" description={`It will try again with your next change. (${saveError})`} />
        </Center>
      )}
    </StoreProvider>
  );
}

/** A signed-in student sees only their own app. */
function StudentRoot() {
  const auth = useAuth();
  const {data} = useStore();
  if (!auth.studentId || !findStudent(data, auth.studentId)) {
    return <Message title="Your account is ready" text="We couldn’t find your student place yet. If you’ve just paid, give it a minute and reload, or reply to your welcome email and we’ll sort it out." />;
  }
  return <StudentApp studentId={auth.studentId} isPreview={false} onSignOut={() => void auth.signOut()} />;
}

function Gate() {
  const auth = useAuth();
  if (auth.isLoading) return <Loading />;
  if (auth.isRecovering) return <NewPasswordPage />;
  if (!auth.profile) return <AuthPage />;
  if (auth.mode === 'demo') {
    return (
      <StoreProvider>
        <Root />
      </StoreProvider>
    );
  }
  if (auth.profile.role === 'parent') {
    // The parent view (src/parent/ParentApp, launch work) plugs in here with auth.childIds.
    return <Message title="Parent view is on its way" text="Soon you’ll see your child’s progress here. For now, ask your teacher for an update." />;
  }
  return <LiveData>{auth.profile.role === 'admin' ? <Root /> : <StudentRoot />}</LiveData>;
}

export default function App() {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </Theme>
  );
}
