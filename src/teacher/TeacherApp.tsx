import {useState, type ReactNode} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {CommunityBoard} from '../shared/CommunityBoard';
import {CoursesPage} from './CoursesPage';
import {StagesPage} from './StagesPage';
import {CalendarPage} from './CalendarPage';
import {AdminPage} from './admin/AdminPage';
import {StudentsPage} from './StudentsPage';

type PageId = 'students' | 'courses' | 'stages' | 'calendar' | 'community' | 'admin';

const pages: {id: PageId; label: string}[] = [
  {id: 'students', label: 'Students'},
  {id: 'courses', label: 'Courses'},
  {id: 'stages', label: 'Stages'},
  {id: 'calendar', label: 'Calendar'},
  {id: 'community', label: 'Community'},
  {id: 'admin', label: 'Admin'},
];

export function TeacherApp({modeSwitch, onPreview}: {modeSwitch: ReactNode; onPreview: (studentId: string) => void}) {
    const [page, setPage] = useState<PageId>('students');

  return (
    <AppShell
      variant="surface"
      topNav={
        <TopNav
          heading={<TopNavHeading heading="WYDO" subheading="Teacher" />}
          centerContent={pages.map(p => (
            <TopNavItem key={p.id} label={p.label} isSelected={page === p.id} onClick={() => setPage(p.id)} />
          ))}
          endContent={modeSwitch}
        />
      }
    >
      <Layout
        contentWidth={page === 'courses' || page === 'community' || page === 'admin' ? 1040 : 720}
        content={
          <LayoutContent padding={5}>
            {page === 'students' && <StudentsPage onPreview={onPreview} />}
            {page === 'courses' && <CoursesPage />}
            {page === 'stages' && <StagesPage />}
            {page === 'calendar' && <CalendarPage />}
            {page === 'admin' && <AdminPage />}
            {page === 'community' && <CommunityBoard viewerId="teacher" cohort="all" />}
          </LayoutContent>
        }
      />
    </AppShell>
  );
}
