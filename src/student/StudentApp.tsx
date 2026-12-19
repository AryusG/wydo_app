import {useState} from 'react';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Icon} from '@astryxdesign/core/Icon';
import {findStudent, hasCommunity, visibleCourses} from '../data/access';
import {useStore} from '../data/store';
import {CommunityBoard} from '../shared/CommunityBoard';
import {BellIcon, ChatIcon, HomeIcon, PeopleIcon, CalendarIcon} from '../shared/icons';
import {unreadCount} from '../data/notifications';
import {NotificationsTab} from './NotificationsTab';
import {ClassroomTab} from './ClassroomTab';
import {CalendarTab} from './CalendarTab';
import {eventsFor, isOver} from '../shared/calendar';
import {JourneyScreen} from './Journey';
import {LessonFlow} from './LessonFlow';
import {Onboarding} from './Onboarding';
import {TodayTab} from './TodayTab';
import {usePreviewBar} from './previewBar';
import {UnlockScreen} from './UnlockScreen';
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
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const isWide = useMediaQuery('(min-width: 768px)');
  const student = findStudent(data, studentId);
  if (!student) return null;

  if (!student.isOnboarded) {
    return <Onboarding student={student} isPreview={isPreview} onDone={() => updateStudent(student.id, s => void (s.isOnboarded = true))} />;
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
  if (student.justUnlockedStageIndex != null) {
    return (
      <UnlockScreen
        student={student}
        onDone={() => {
          updateStudent(student.id, s => void (s.justUnlockedStageIndex = null));
          setTab('today');
        }}
      />
    );
  }

  const newCert = (data.certificates ?? []).find(c => c.studentId === student.id && !c.isSeen);
  if (newCert) {
    return (
      <CertificateMoment
        cert={newCert}
        student={student}
        onDone={() => update(d => void d.certificates.forEach(c => c.id === newCert.id && (c.isSeen = true)))}
      />
    );
  }

  const courseCount = visibleCourses(data, student).length;
  const canSeeCommunity = hasCommunity(data, student);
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

  const tabList = (
    <TabList value={current} onChange={value => setTab(value as TabId)} layout={isWide ? 'hug' : 'fill'} size="lg" hasDivider={false}>
      {tabs.map(t => (
        <Tab
          key={t.id}
          value={t.id}
          label={t.label}
          isLabelHidden={!isWide && tabs.length > 3}
          icon={<Icon icon={t.icon} size="lg" />}
          endContent={t.id === 'alerts' && unread > 0 && current !== 'alerts' ? <StatusDot variant="error" label={`${unread} new`} /> : undefined}
        />
      ))}
    </TabList>
  );

  return (
    <Layout
      contentWidth={isWide ? 640 : 520}
      header={
        isWide ? (
          <LayoutHeader padding={3}>
            <VStack gap={2}>
              {previewBar}
              <HStack hAlign="center">{tabList}</HStack>
            </VStack>
          </LayoutHeader>
        ) : (previewBar ?? undefined)
      }
      content={
        <LayoutContent padding={isWide ? 8 : 5}>
          <Stack key={current} className="wydo-in-up">
            {current === 'today' && <TodayTab student={student} onStart={setLessonId} onOpenJourney={() => setIsJourneyOpen(true)} />}
            {current === 'classroom' && <ClassroomTab student={student} onOpenLesson={setLessonId} />}
            {current === 'calendar' && <CalendarTab student={student} />}
            {current === 'community' && (
              <Stack paddingBlockStart={2}>
                <CommunityBoard viewerId={student.id} cohort={student.cohortId} />
              </Stack>
            )}
            {current === 'alerts' && (
              <NotificationsTab
                student={student}
                onGo={target => (target === 'journey' ? setIsJourneyOpen(true) : setTab(target))}
              />
            )}
          </Stack>
        </LayoutContent>
      }
      footer={isWide ? undefined : <LayoutFooter padding={3} className="student-tabbar">{tabList}</LayoutFooter>}
    />
  );
}
