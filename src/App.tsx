import {useState, type ReactNode} from 'react';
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
import {ReadOnly} from './data/readOnly';
import {StudentApp} from './student/StudentApp';
import {PreviewBarContext} from './student/previewBar';
import './guide/motion.css';
import {AccessEditor} from './teacher/AccessEditor';
import {TeacherApp} from './teacher/TeacherApp';

type Mode = 'admin' | 'student' | 'parent';

function ModeSwitch({mode, onChange}: {mode: Mode; onChange: (mode: Mode) => void}) {
  const isNarrow = useMediaQuery('(max-width: 600px)');
  return (
    <SegmentedControl label="View" value={mode} onChange={value => onChange(value as Mode)}>
      <SegmentedControlItem value="admin" label={isNarrow ? 'Admin' : 'Admin view'} />
      <SegmentedControlItem value="student" label={isNarrow ? 'Student' : 'Student view'} />
      <SegmentedControlItem value="parent" label={isNarrow ? 'Parent' : 'Parent view'} />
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
        if (next !== 'admin' && mode === 'admin') setStudentId(EXAMPLE_STUDENT_ID);
        setMode(next);
      }}
    />
  );

  if (mode === 'admin' || !findStudent(data, activeId)) return <TeacherApp modeSwitch={modeSwitch} onPreview={preview} />;
  return (
    <>
      <PreviewFrame studentId={activeId} isParent={mode === 'parent'} onStudentChange={setStudentId} onOpenAccess={() => setIsAccessOpen(true)} modeSwitch={modeSwitch} />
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
function PreviewFrame({studentId, isParent, onStudentChange, onOpenAccess, modeSwitch}: {studentId: string; isParent: boolean; onStudentChange: (id: string) => void; onOpenAccess: () => void; modeSwitch: ReactNode}) {
  const {data} = useStore();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const student = findStudent(data, studentId);
  const isExample = student ? student.isExample === true : true;
  const isNarrow = useMediaQuery('(max-width: 600px)');
  const bar = isNarrow ? (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Button size="sm" variant="ghost" label={`${isExample ? 'Example' : firstName(student?.name ?? '')}${isParent ? ', read only' : ''}`} tooltip={isParent ? 'Parent view, read only. Pick another student' : 'View as another student'} onClick={() => setIsPickerOpen(true)} />
        </StackItem>
        {!isParent && <Button size="sm" label="Access" onClick={onOpenAccess} />}
        {modeSwitch}
      </HStack>
    </Stack>
  ) : (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Text type="supporting" weight="semibold" maxLines={1}>
            {isParent ? `Parent view of ${isExample ? 'the example student' : student?.name}. Read only.` : isExample ? 'Example student' : `Viewing as ${student?.name}`}
          </Text>
        </StackItem>
        {isExample ? (
          <Button size="sm" variant="ghost" label="View as another student" onClick={() => setIsPickerOpen(true)} />
        ) : (
          <Button size="sm" variant="ghost" label="Back to example" onClick={() => onStudentChange(EXAMPLE_STUDENT_ID)} />
        )}
        {!isParent && <Button size="sm" label="Access" onClick={onOpenAccess} />}
        {modeSwitch}
      </HStack>
    </Stack>
  );
  return (
    <PreviewBarContext.Provider value={bar}>
      {isParent ? (
        <ReadOnly>
          <StudentApp key={`parent-${studentId}`} studentId={studentId} isPreview />
        </ReadOnly>
      ) : (
        <StudentApp key={studentId} studentId={studentId} isPreview />
      )}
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

export default function App() {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <StoreProvider>
        <Root />
      </StoreProvider>
    </Theme>
  );
}
