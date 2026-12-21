import {useState, type ReactNode} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {VStack} from '@astryxdesign/core/Stack';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {CommunityBoard} from '../shared/CommunityBoard';
import {StagesPage} from './StagesPage';
import {CalendarPage} from './CalendarPage';
import {Logo} from '../shared/Logo';
import {AdminPage} from './admin/AdminPage';
import {Dashboard} from './admin/Dashboard';
import {StudentsPage} from './StudentsPage';
import {MapPage} from './MapPage';
import {SettingsPage} from './SettingsPage';

type PageId = 'dashboard' | 'students' | 'map' | 'stages' | 'calendar' | 'community' | 'admin' | 'settings';

/**
 * Five tabs, Learning Map second. Related pages share a tab and switch with a
 * small control at the top: Students holds Sales, Community holds Calendar.
 */
const groups: {label: string; pages: {id: PageId; label: string}[]}[] = [
  {label: 'Dashboard', pages: [{id: 'dashboard', label: 'Dashboard'}]},
  {label: 'Learning Map', pages: [{id: 'map', label: 'Learning Map'}]},
  {label: 'Students', pages: [{id: 'students', label: 'Students'}, {id: 'admin', label: 'Sales'}]},
  {label: 'Community', pages: [{id: 'community', label: 'Feed'}, {id: 'calendar', label: 'Calendar'}]},
  {label: 'Settings', pages: [{id: 'settings', label: 'Settings'}]},
];
const groupOf = (page: PageId) => groups.find(g => g.pages.some(p => p.id === page)) ?? groups[0];

export function TeacherApp({modeSwitch, onPreview}: {modeSwitch: ReactNode; onPreview: (studentId: string) => void}) {
  const [page, setPage] = useState<PageId>('dashboard');

  return (
    <AppShell
      variant="surface"
      topNav={
        <TopNav
          heading={<TopNavHeading logo={<Logo />} logoLabel="Cello Accelerator" />}
          centerContent={groups.map(g => (
            <TopNavItem key={g.label} label={g.label} isSelected={groupOf(page) === g} onClick={() => setPage(g.pages[0].id)} />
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
              <VStack gap={5}>
              {groupOf(page).pages.length > 1 && (
                <SegmentedControl label={groupOf(page).label} size="sm" value={page} onChange={v => setPage(v as PageId)}>
                  {groupOf(page).pages.map(p => (
                    <SegmentedControlItem key={p.id} value={p.id} label={p.label} />
                  ))}
                </SegmentedControl>
              )}
              {page === 'dashboard' && <Dashboard />}
              {page === 'students' && <StudentsPage onPreview={onPreview} />}
              {page === 'stages' && <StagesPage />}
              {page === 'calendar' && <CalendarPage />}
              {page === 'admin' && <AdminPage />}
              {page === 'settings' && <SettingsPage />}
              {page === 'community' && <CommunityBoard viewerId="teacher" cohort="all" />}
              </VStack>
            </LayoutContent>
          }
        />
      )}
    </AppShell>
  );
}
