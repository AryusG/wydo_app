import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useStore} from '../data/store';

/** Everything that decides what one student can see. Each student has their own. */
export function AccessEditor({studentId, onRemoved}: {studentId: string; onRemoved?: () => void}) {
  const {data, update, updateStudent} = useStore();
  const student = data.students.find(s => s.id === studentId);
  if (!student) return null;
  const set = (recipe: Parameters<typeof updateStudent>[1]) => updateStudent(student.id, recipe);
  const isAll = student.courseAccess === 'all';

  return (
    <VStack gap={5}>
      <TextInput label="Name" value={student.name} onChange={value => set(s => void (s.name = value))} />
      <Selector
        label="Cohort"
        value={student.cohortId ?? 'none'}
        onChange={value => set(s => void (s.cohortId = value === 'none' || value == null ? null : value))}
        options={[{value: 'none', label: 'No cohort'}, ...data.cohorts.map(c => ({value: c.id, label: c.name}))]}
      />
      <Selector
        label="Stage"
        description="Students only see what their stage has opened. Passing a stage moves them on by itself."
        value={String(student.stageIndex)}
        onChange={value =>
          set(s => {
            s.stageIndex = Number(value ?? 0);
            s.justUnlockedStageIndex = null;
          })
        }
        options={data.stages.map((stage, index) => ({value: String(index), label: stage.title || `Stage ${index + 1}`}))}
      />
      <VStack gap={3}>
        <Switch
          label="All courses"
          description="Follow the stages. Turn off to limit this student to chosen courses."
          value={isAll}
          onChange={checked => set(s => void (s.courseAccess = checked ? 'all' : data.courses.map(c => c.id)))}
        />
        {!isAll && (
          <VStack gap={2} paddingInlineStart={4}>
            {data.courses.map(course => {
              const list = student.courseAccess === 'all' ? [] : student.courseAccess;
              return (
                <CheckboxInput
                  key={course.id}
                  label={course.title}
                  value={list.includes(course.id)}
                  onChange={checked =>
                    set(s => {
                      const current = s.courseAccess === 'all' ? [] : s.courseAccess;
                      s.courseAccess = checked ? [...current, course.id] : current.filter(id => id !== course.id);
                    })
                  }
                />
              );
            })}
          </VStack>
        )}
      </VStack>
      <Switch
        label="Community board"
        description="Shown once their stage opens it."
        value={student.hasCommunity}
        onChange={checked => set(s => void (s.hasCommunity = checked))}
      />
      <VStack gap={2}>
        <Text type="supporting" color="secondary">
          {student.isOnboarded ? 'Onboarded' : 'Not onboarded yet'} · {student.completedLessonIds.length} lessons done
        </Text>
        <HStack gap={2} wrap="wrap">
          <Button size="sm" label="Replay onboarding" onClick={() => set(s => void (s.isOnboarded = false))} />
          <Button
            size="sm"
            label="Reset progress"
            onClick={() =>
              set(s => {
                s.completedLessonIds = [];
                s.stageIndex = 0;
                s.isOnboarded = false;
                s.justUnlockedStageIndex = null;
              })
            }
          />
          {onRemoved && (
            <Button
              size="sm"
              variant="destructive"
              label="Remove student"
              onClick={() => {
                update(draft => {
                  draft.students = draft.students.filter(s => s.id !== student.id);
                });
                onRemoved();
              }}
            />
          )}
        </HStack>
      </VStack>
    </VStack>
  );
}
