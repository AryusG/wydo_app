import {useState, type ReactNode} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {CommunityBoard} from '../shared/CommunityBoard';
import {StagesPage} from './StagesPage';
import {CalendarPage} from './CalendarPage';
import {Logo} from '../shared/Logo';
import {AdminPage} from './admin/AdminPage';
import {Dashboard} from './admin/Dashboard';
import {StudentsPage} from './StudentsPage';
import {MapPage} from './MapPage';

type PageId = 'dashboard' | 'students' | 'map' | 'stages' | 'calendar' | 'community' | 'admin';

const pages: {id: PageId; label: string}[] = [
  {id: 'dashboard', label: 'Dashboard'},
  {id: 'students', label: 'Students'},
  {id: 'map', label: 'Learning Map'},
  {id: 'stages', label: 'Stages'},
  {id: 'calendar', label: 'Calendar'},
  {id: 'community', label: 'Community'},
  {id: 'admin', label: 'Sales'},
];

export function TeacherApp({modeSwitch, onPreview}: {modeSwitch: ReactNode; onPreview: (studentId: string) => void}) {
  const [page, setPage] = useState<PageId>('dashboard');

  return (
    <AppShell
      variant="surface"
      topNav={
        <TopNav
          heading={<TopNavHeading logo={<Logo />} logoLabel="Cello Accelerator" />}
          centerContent={pages.map(p => (
            <TopNavItem key={p.id} label={p.label} isSelected={page === p.id} onClick={() => setPage(p.id)} />
          ))}
          endContent={modeSwitch}
        />
      }
    >
      {page === 'map' ? (
        <MapPage />
      ) : (
        <Layout
          contentWidth={page === 'dashboard' || page === 'community' || page === 'admin' ? 1040 : 720}
          content={
            <LayoutContent padding={5}>
              {page === 'dashboard' && <Dashboard />}
              {page === 'students' && <StudentsPage onPreview={onPreview} />}
              {page === 'stages' && <StagesPage />}
              {page === 'calendar' && <CalendarPage />}
              {page === 'admin' && <AdminPage />}
              {page === 'community' && <CommunityBoard viewerId="teacher" cohort="all" />}
            </LayoutContent>
          }
        />
      )}
    </AppShell>
  );
}
