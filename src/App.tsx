import {useState, type ReactNode} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import {StoreProvider, useStore} from './data/store';
import {StudentApp} from './student/StudentApp';
import {PreviewBarContext} from './student/previewBar';
import './guide/motion.css';
import {AccessEditor} from './teacher/AccessEditor';
import {TeacherApp} from './teacher/TeacherApp';

type Mode = 'teacher' | 'student';

function ModeSwitch({mode, onChange}: {mode: Mode; onChange: (mode: Mode) => void}) {
  return (
    <SegmentedControl label="View" size="sm" value={mode} onChange={value => onChange(value as Mode)}>
      <SegmentedControlItem value="teacher" label="Teacher" />
      <SegmentedControlItem value="student" label="Student" />
    </SegmentedControl>
  );
}

function Root() {
  const {data} = useStore();
  const [mode, setMode] = useState<Mode>('teacher');
  const [studentId, setStudentId] = useState<string>(data.students[0]?.id ?? '');
  const [isAccessOpen, setIsAccessOpen] = useState(false);
  const activeId = data.students.some(s => s.id === studentId) ? studentId : data.students[0]?.id;

  const preview = (id: string) => {
    setStudentId(id);
    setMode('student');
  };
  const modeSwitch = <ModeSwitch mode={mode} onChange={next => (next === 'student' && !activeId ? undefined : setMode(next))} />;

  if (mode === 'teacher' || !activeId) return <TeacherApp modeSwitch={modeSwitch} onPreview={preview} />;
  return (
    <>
      <PreviewFrame studentId={activeId} onStudentChange={setStudentId} onOpenAccess={() => setIsAccessOpen(true)} modeSwitch={modeSwitch} />
      <BottomSheet label="Student access" isOpen={isAccessOpen} onOpenChange={setIsAccessOpen} height="tall" padding={5}>
        <VStack gap={5}>
          <Heading level={2}>Access for this student</Heading>
          <AccessEditor studentId={activeId} />
          <Button variant="primary" label="Done" onClick={() => setIsAccessOpen(false)} />
        </VStack>
      </BottomSheet>
    </>
  );
}

/** The student view as the teacher sees it: a slim bar to pick a student and change their access. */
function PreviewFrame({studentId, onStudentChange, onOpenAccess, modeSwitch}: {studentId: string; onStudentChange: (id: string) => void; onOpenAccess: () => void; modeSwitch: ReactNode}) {
  const {data} = useStore();
  const bar = (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
    <HStack gap={2} vAlign="center">
      <StackItem size="fill">
        <Selector
          label="Previewing as"
          isLabelHidden
          variant="ghost"
          size="sm"
          value={studentId}
          onChange={value => value && onStudentChange(value)}
          options={data.students.map(s => ({value: s.id, label: s.name}))}
        />
      </StackItem>
      <Button size="sm" label="Access" onClick={onOpenAccess} />
      {modeSwitch}
    </HStack>
    </Stack>
  );
  return (
    <PreviewBarContext.Provider value={bar}>
      <StudentApp key={studentId} studentId={studentId} isPreview />
    </PreviewBarContext.Provider>
  );
}

export default function App() {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <StoreProvider>
        <Root />
      </StoreProvider>
    </Theme>
  );
}
