import {useState} from 'react';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack, Stack} from '@astryxdesign/core/Stack';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Icon} from '@astryxdesign/core/Icon';
import {AppShell} from '@astryxdesign/core/AppShell';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {Text} from '@astryxdesign/core/Text';
import {Logo} from '../shared/Logo';
import {Nova} from '../guide/Nova';
import {firstName, lookOf} from '../data/access';
import {findStudent, hasCommunity, visibleCourses} from '../data/access';
import {useStore} from '../data/store';
import {useIsReadOnly} from '../data/readOnly';
import {Center} from '@astryxdesign/core/Center';
import {Guide} from '../guide/Guide';
import {CommunityBoard} from '../shared/CommunityBoard';
import {BellDotIcon, BellIcon, ChatIcon, HomeIcon, PeopleIcon, CalendarIcon} from '../shared/icons';
import {unreadCount} from '../data/notifications';
import {NotificationsTab} from './NotificationsTab';
import {ClassroomTab} from './ClassroomTab';
import {CalendarTab} from './CalendarTab';
import {eventsFor, isOver} from '../shared/calendar';
import {JourneyScreen} from './Journey';
import {LessonFlow} from './LessonFlow';
import {Onboarding} from './Onboarding';
import {InterviewScreen, MapScreen, PlanToday, TryScreen} from './Outcome';
import {usePreviewBar} from './previewBar';
import {CertificateMoment, RecordScreen} from './RecordScreen';
import '../guide/motion.css';

type TabId = 'today' | 'classroom' | 'calendar' | 'community' | 'alerts';

/**
 * The student's app. It shows one thing at a time: onboarding first, then an
 * unlock moment when a stage opens, then a lesson in focus, and only then the
 * tabs, which themselves appear only once there is something behind them.
 */
export function StudentApp({studentId, isPreview}: {studentId: string; isPreview: boolean}) {
  const {data, update, updateStudent} = useStore();
  const previewBar = usePreviewBar();
  const [tab, setTab] = useState<TabId>('today');
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [isJourneyOpen, setIsJourneyOpen] = useState(false);
  const [outcomeScreen, setOutcomeScreen] = useState<'try' | 'interview' | 'map' | null>(null);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const isWide = useMediaQuery('(min-width: 768px)');
  const isReadOnly = useIsReadOnly();
  const student = findStudent(data, studentId);
  if (!student) return null;

  if (!student.isOnboarded && isReadOnly) {
    // A parent can't do the student's first steps for them.
    return (
      <Layout
        contentWidth={520}
        header={previewBar ?? undefined}
        content={
          <LayoutContent padding={5}>
            <Center height="70vh">
              <Guide mood="believe" line={`${firstName(student.name)} hasn't started yet. Once they've set up their account, you'll see everything they're learning here.`} />
            </Center>
          </LayoutContent>
        }
      />
    );
  }
  if (!student.isOnboarded) {
    return (
      <Onboarding
        student={student}
        isPreview={isPreview}
        onDone={mode => {
          updateStudent(student.id, s => {
            s.isOnboarded = true;
            s.learnMode = mode;
          });
          if (mode === 'try') setOutcomeScreen('try');
        }}
      />
    );
  }
  if (outcomeScreen === 'try') {
    return <TryScreen onClose={() => setOutcomeScreen(null)} onDone={() => setOutcomeScreen('interview')} />;
  }
  if (outcomeScreen === 'interview') {
    return (
      <InterviewScreen
        student={student}
        onClose={() => setOutcomeScreen(null)}
        onStart={id => {
          setOutcomeScreen(null);
          if (id) setLessonId(id);
        }}
      />
    );
  }
  if (outcomeScreen === 'map') {
    return (
      <MapScreen
        student={student}
        onClose={() => setOutcomeScreen(null)}
        onLearn={id => {
          setOutcomeScreen(null);
          setLessonId(id);
        }}
      />
    );
  }
  if (lessonId) {
    return <LessonFlow student={student} lessonId={lessonId} isPreview={isPreview} onExit={() => setLessonId(null)} />;
  }
  if (isRecordOpen) {
    return <RecordScreen student={student} onClose={() => setIsRecordOpen(false)} />;
  }
  if (isJourneyOpen) {
    return <JourneyScreen student={student} onClose={() => setIsJourneyOpen(false)} onOpenLesson={id => { setIsJourneyOpen(false); setLessonId(id); }} onOpenRecord={() => setIsRecordOpen(true)} />;
  }
  // Stages are off for now (Verdy, 2026-12-20), so the stage-unlock screen is skipped.

  const newCert = (data.certificates ?? []).find(c => c.studentId === student.id && !c.isSeen);
  if (newCert && !isReadOnly) {
    return (
      <CertificateMoment
        cert={newCert}
        student={student}
        onDone={() => update(d => void d.certificates.forEach(c => c.id === newCert.id && (c.isSeen = true)))}
      />
    );
  }

  const courseCount = visibleCourses(data, student).length;
  // Parents don't see the community: it holds other students' posts.
  const canSeeCommunity = hasCommunity(data, student) && !isReadOnly;
  const hasCalls = eventsFor(data, student.cohortId).some(e => !isOver(e));
  const tabs: {id: TabId; label: string; icon: typeof HomeIcon}[] = [
    {id: 'today', label: 'Today', icon: HomeIcon},
    ...(courseCount > 0 ? [{id: 'classroom' as const, label: 'Classroom', icon: PeopleIcon}] : []),
    ...(hasCalls ? [{id: 'calendar' as const, label: 'Calendar', icon: CalendarIcon}] : []),
    ...(canSeeCommunity ? [{id: 'community' as const, label: 'Community', icon: ChatIcon}] : []),
    {id: 'alerts', label: 'Notifications', icon: BellIcon},
  ];
  const unread = unreadCount(data, student);
  const current = tabs.some(t => t.id === tab) ? tab : 'today';

  const body = (
    <Stack key={current} className="wydo-in-up">
      {current === 'today' && <PlanToday student={student} onTry={() => setOutcomeScreen('try')} onOpenMap={() => setOutcomeScreen('map')} onLearn={setLessonId} />}
      {current === 'classroom' && <ClassroomTab student={student} />}
      {current === 'calendar' && <CalendarTab student={student} />}
      {current === 'community' && (
        <Stack paddingBlockStart={2}>
          <CommunityBoard viewerId={student.id} cohort={student.cohortId} />
        </Stack>
      )}
      {current === 'alerts' && <NotificationsTab student={student} onGo={target => (target === 'journey' ? setIsJourneyOpen(true) : setTab(target))} />}
    </Stack>
  );

  // Desktop and tablet: a full-width top bar, like the admin view, and roomier content.
  if (isWide) {
    const width = current === 'classroom' ? 1040 : current === 'today' ? 640 : current === 'alerts' ? 680 : 760;
    return (
      <AppShell
        variant="surface"
        banner={previewBar ?? undefined}
        topNav={
          <TopNav
            heading={<TopNavHeading logo={<Logo />} logoLabel="Cello Accelerator" />}
            centerContent={tabs.map(t => (
              <TopNavItem
                key={t.id}
                label={t.id === 'alerts' && unread > 0 && current !== 'alerts' ? `Notifications, ${unread} new` : t.label}
                isIconOnly={t.id === 'alerts'}
                icon={<Icon icon={t.id === 'alerts' && unread > 0 && current !== 'alerts' ? BellDotIcon : t.icon} />}
                isSelected={current === t.id}
                onClick={() => setTab(t.id)}
              />
            ))}
            endContent={
              <HStack gap={2} vAlign="center">
                <Nova look={lookOf(student)} isHeadOnly isStill size={36} />
                <Text weight="semibold">{firstName(student.name)}</Text>
              </HStack>
            }
          />
        }
      >
        <Layout contentWidth={width} content={<LayoutContent padding={8}>{body}</LayoutContent>} />
      </AppShell>
    );
  }

  return (
    <Layout
      contentWidth={520}
      header={previewBar ?? undefined}
      content={<LayoutContent padding={5}>{body}</LayoutContent>}
      footer={
        <LayoutFooter padding={3} className="student-tabbar">
          <TabList value={current} onChange={value => setTab(value as TabId)} layout="fill" size="lg" hasDivider={false}>
            {tabs.map(t => (
              <Tab
                key={t.id}
                value={t.id}
                label={t.label}
                isLabelHidden={tabs.length > 3}
                icon={<Icon icon={t.id === 'alerts' && unread > 0 && current !== 'alerts' ? BellDotIcon : t.icon} size="lg" />}
              />
            ))}
          </TabList>
        </LayoutFooter>
      }
    />
  );
}
