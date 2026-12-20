import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {cohortCourseIds, findStudent, stageProgress} from '../data/access';
import {useStore} from '../data/store';
import type {AppData, Student} from '../data/types';
import {ConfirmChange, type PendingChange} from './ConfirmChange';

function stageName(data: AppData, index: number): string {
  return data.stages[index]?.title || `Stage ${index + 1}`;
}

function coursesLabel(data: AppData, access: Student['courseAccess']): string {
  if (access === 'all') return 'All courses';
  if (access.length === 0) return 'No courses';
  return access.map(id => data.courses.find(c => c.id === id)?.title ?? 'Removed course').join(', ');
}

/** What would change, in plain words, for the confirm step. */
function describeChanges(data: AppData, before: Student, after: Student): string[] {
  const lines: string[] = [];
  const cohort = (id: string | null) => data.cohorts.find(c => c.id === id)?.name ?? 'No cohort';
  if (before.name !== after.name) lines.push(`Name: ${before.name} → ${after.name}`);
  if (before.cohortId !== after.cohortId) lines.push(`Cohort: ${cohort(before.cohortId)} → ${cohort(after.cohortId)}`);
  if (before.stageIndex !== after.stageIndex) lines.push(`Stage: ${stageName(data, before.stageIndex)} → ${stageName(data, after.stageIndex)}`);
  if (JSON.stringify(before.courseAccess) !== JSON.stringify(after.courseAccess)) {
    lines.push(`Courses: ${coursesLabel(data, before.courseAccess)} → ${coursesLabel(data, after.courseAccess)}`);
  }
  if (before.hasCommunity !== after.hasCommunity) lines.push(`Community board: ${before.hasCommunity ? 'on' : 'off'} → ${after.hasCommunity ? 'on' : 'off'}`);
  return lines;
}

/** Where the student is right now: their stage, and how far through it they are. */
function StageNow({student}: {student: Student}) {
  const {data} = useStore();
  const {done, total} = stageProgress(data, student);
  const stage = data.stages[student.stageIndex];
  return (
    <VStack gap={2}>
      <Text type="supporting" color="secondary">
        Right now
      </Text>
      <Heading level={3}>
        {student.isOnboarded ? `${stageName(data, student.stageIndex)} of ${data.stages.length}` : 'Not onboarded yet'}
      </Heading>
      {stage?.goal && <Text color="secondary">{stage.goal}</Text>}
      <ProgressBar variant="neutral" label="Lessons done in this stage" value={done} max={Math.max(total, 1)} hasValueLabel formatValueLabel={() => `${done} of ${total} lessons`} />
    </VStack>
  );
}

/**
 * Everything that decides what one student can see. Edits wait until saved;
 * saving a real student's changes asks the admin to type CHANGE first.
 * The example student saves straight away.
 */
function AccessForm({studentId, onRemoved}: {studentId: string; onRemoved?: () => void}) {
  const {data, update, updateStudent} = useStore();
  const student = findStudent(data, studentId);
  // Only the fields the admin has touched. Everything else follows the saved student.
  const [edits, setEdits] = useState<Partial<Student>>({});
  const [pending, setPending] = useState<PendingChange | null>(null);


  if (!student) return null;
  const draft: Student = {...student, ...edits};
  const isReal = !student.isExample;
  const edit = (recipe: (s: Student) => void) => {
    const next = structuredClone(draft);
    recipe(next);
    const touched: Partial<Student> = {};
    for (const key of ['name', 'cohortId', 'stageIndex', 'courseAccess', 'hasCommunity'] as const) {
      if (JSON.stringify(next[key]) !== JSON.stringify(student[key])) Object.assign(touched, {[key]: next[key]});
    }
    setEdits(touched);
  };
  const changes = describeChanges(data, student, draft);

  /** Runs a change now for the example student, or after CHANGE for a real one. */
  const guard = (change: PendingChange) => (isReal ? setPending(change) : change.apply());

  const save = () =>
    guard({
      title: `Change ${student.name}'s access?`,
      lines: changes,
      actionLabel: 'Save changes',
      apply: () => {
        updateStudent(student.id, s => {
          const stageMoved = s.stageIndex !== draft.stageIndex;
          s.name = draft.name;
          s.cohortId = draft.cohortId;
          s.stageIndex = draft.stageIndex;
          s.courseAccess = draft.courseAccess;
          s.hasCommunity = draft.hasCommunity;
          if (stageMoved) s.justUnlockedStageIndex = null;
        });
        setEdits({});
      },
    });

  const isAll = draft.courseAccess === 'all';
  const byCohort = cohortCourseIds(data, draft.cohortId);
  const cohortName = data.cohorts.find(c => c.id === draft.cohortId)?.name;

  return (
    <VStack gap={6}>
      <StageNow student={student} />

      <VStack gap={5}>
        <TextInput label="Name" value={draft.name} onChange={value => edit(s => void (s.name = value))} />
        <Selector
          label="Stage"
          description="Students only see what their stage has opened. Passing a stage moves them on by itself."
          value={String(draft.stageIndex)}
          onChange={value => edit(s => void (s.stageIndex = Number(value ?? 0)))}
          options={data.stages.map((_, index) => ({value: String(index), label: stageName(data, index)}))}
        />
        <Selector
          label="Cohort"
          description={byCohort === 'all' ? undefined : `${cohortName} can open: ${coursesLabel(data, byCohort)}.`}
          value={draft.cohortId ?? 'none'}
          onChange={value => edit(s => void (s.cohortId = value === 'none' || value == null ? null : value))}
          options={[{value: 'none', label: 'No cohort'}, ...data.cohorts.map(c => ({value: c.id, label: c.name}))]}
        />
        <VStack gap={3}>
          <Switch
            label="All courses"
            description="Follow the stages and cohort. Turn off to limit this student to chosen courses."
            value={isAll}
            onChange={checked => edit(s => void (s.courseAccess = checked ? 'all' : data.courses.map(c => c.id)))}
          />
          {!isAll && (
            <VStack gap={2} paddingInlineStart={4}>
              {data.courses.map(course => {
                const list = draft.courseAccess === 'all' ? [] : draft.courseAccess;
                return (
                  <CheckboxInput
                    key={course.id}
                    label={course.title}
                    value={list.includes(course.id)}
                    onChange={checked =>
                      edit(s => {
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
          value={draft.hasCommunity}
          onChange={checked => edit(s => void (s.hasCommunity = checked))}
        />
      </VStack>

      <HStack gap={2} hAlign="end">
        {changes.length > 0 && <Button variant="ghost" label="Undo edits" onClick={() => setEdits({})} />}
        <Button variant="primary" label="Save changes" isDisabled={changes.length === 0} onClick={save} />
      </HStack>

      <VStack gap={2}>
        <Text type="supporting" color="secondary">
          {student.isOnboarded ? 'Onboarded' : 'Not onboarded yet'} · {student.completedLessonIds.length} lessons done
        </Text>
        <HStack gap={2} wrap="wrap">
          <Button
            size="sm"
            label="Replay onboarding"
            onClick={() =>
              guard({
                title: `Replay onboarding for ${student.name}?`,
                lines: ['They see the welcome and character steps again next time they open the app.'],
                actionLabel: 'Replay onboarding',
                apply: () => updateStudent(student.id, s => void (s.isOnboarded = false)),
              })
            }
          />
          <Button
            size="sm"
            label="Reset progress"
            onClick={() =>
              guard({
                title: `Reset ${student.name}'s progress?`,
                lines: [`${student.completedLessonIds.length} finished lessons are cleared.`, `Stage goes back to ${stageName(data, 0)}.`],
                actionLabel: 'Reset progress',
                isDestructive: true,
                apply: () => {
                  setEdits({});
                  updateStudent(student.id, s => {
                    s.completedLessonIds = [];
                    s.stageIndex = 0;
                    s.isOnboarded = false;
                    s.justUnlockedStageIndex = null;
                  });
                },
              })
            }
          />
          {onRemoved && isReal && (
            <Button
              size="sm"
              variant="destructive"
              label="Remove student"
              onClick={() =>
                guard({
                  title: `Remove ${student.name}?`,
                  lines: ['They lose access to everything, and their progress is deleted.'],
                  actionLabel: 'Remove student',
                  isDestructive: true,
                  apply: () => {
                    update(d => {
                      d.students = d.students.filter(s => s.id !== student.id);
                    });
                    onRemoved();
                  },
                })
              }
            />
          )}
        </HStack>
      </VStack>

      <ConfirmChange change={pending} onClose={() => setPending(null)} />
    </VStack>
  );
}

/** One draft per student: switching student starts a fresh one. */
export function AccessEditor({studentId, onRemoved}: {studentId: string; onRemoved?: () => void}) {
  const {data} = useStore();
  const student = findStudent(data, studentId);
  if (!student) return null;
  return <AccessForm key={studentId} studentId={studentId} onRemoved={onRemoved} />;
}
