import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useStore} from '../data/store';
import type {AppData, Cohort} from '../data/types';
import {ConfirmChange, type PendingChange} from './ConfirmChange';

function coursesLabel(data: AppData, access: Cohort['courseAccess']): string {
  if (access == null || access === 'all') return 'All courses';
  if (access.length === 0) return 'No courses';
  return access.map(id => data.courses.find(c => c.id === id)?.title ?? 'Removed course').join(', ');
}

/**
 * A cohort's name and the courses it can open. Stages still decide when a
 * course opens; this decides which courses the cohort gets at all. Changes to
 * a cohort with students in it need CHANGE typed.
 */
function CohortForm({cohortId, onRemoved}: {cohortId: string; onRemoved: () => void}) {
  const {data, update} = useStore();
  const cohort = data.cohorts.find(c => c.id === cohortId);
  // Only the fields the admin has touched. Everything else follows the saved cohort.
  const [edits, setEdits] = useState<Partial<Cohort>>({});
  const [pending, setPending] = useState<PendingChange | null>(null);

  if (!cohort) return null;
  const draft: Cohort = {...cohort, ...edits};
  const members = data.students.filter(s => s.cohortId === cohort.id);
  const access = draft.courseAccess ?? 'all';
  const isAll = access === 'all';
  const edit = (recipe: (c: Cohort) => void) => {
    const next = structuredClone(draft);
    recipe(next);
    const touched: Partial<Cohort> = {};
    if (next.name !== cohort.name) touched.name = next.name;
    if (JSON.stringify(next.courseAccess ?? 'all') !== JSON.stringify(cohort.courseAccess ?? 'all')) touched.courseAccess = next.courseAccess;
    setEdits(touched);
  };
  const lines: string[] = [];
  if (draft.name !== cohort.name) lines.push(`Name: ${cohort.name} → ${draft.name}`);
  if (JSON.stringify(cohort.courseAccess ?? 'all') !== JSON.stringify(access)) {
    lines.push(`Courses: ${coursesLabel(data, cohort.courseAccess)} → ${coursesLabel(data, access)}`);
  }
  const who = members.length === 1 ? '1 student' : `${members.length} students`;
  const guard = (change: PendingChange) => (members.length > 0 ? setPending(change) : change.apply());

  return (
    <VStack gap={6}>
      <VStack gap={5}>
        <TextInput label="Name" value={draft.name} onChange={value => edit(c => void (c.name = value))} />
        <VStack gap={3}>
          <Switch
            label="All courses"
            description="The cohort follows the stages. Turn off to choose which courses this cohort can open."
            value={isAll}
            onChange={checked => edit(c => void (c.courseAccess = checked ? 'all' : data.courses.map(x => x.id)))}
          />
          {!isAll && (
            <VStack gap={2} paddingInlineStart={4}>
              {data.courses.map(course => (
                <CheckboxInput
                  key={course.id}
                  label={course.title}
                  value={access.includes(course.id)}
                  onChange={checked =>
                    edit(c => {
                      const current = c.courseAccess == null || c.courseAccess === 'all' ? [] : c.courseAccess;
                      c.courseAccess = checked ? [...current, course.id] : current.filter(id => id !== course.id);
                    })
                  }
                />
              ))}
            </VStack>
          )}
        </VStack>
        <Text type="supporting" color="secondary">
          {who} in this cohort. A student's own course limit still applies on top.
        </Text>
      </VStack>

      <HStack gap={2} hAlign="between" wrap="wrap">
        <Button
          size="sm"
          variant="destructive"
          label="Remove cohort"
          onClick={() =>
            guard({
              title: `Remove ${cohort.name}?`,
              lines: [`${who} move to No cohort and lose its spaces and calls.`],
              actionLabel: 'Remove cohort',
              isDestructive: true,
              apply: () => {
                update(d => {
                  d.cohorts = d.cohorts.filter(c => c.id !== cohort.id);
                  d.students.forEach(s => {
                    if (s.cohortId === cohort.id) s.cohortId = null;
                  });
                });
                onRemoved();
              },
            })
          }
        />
        <Button
          variant="primary"
          label="Save changes"
          isDisabled={lines.length === 0 || !draft.name.trim()}
          onClick={() =>
            guard({
              title: `Change ${cohort.name} for ${who}?`,
              lines,
              actionLabel: 'Save changes',
              apply: () => {
                update(d => {
                  const c = d.cohorts.find(x => x.id === cohort.id);
                  if (!c) return;
                  c.name = draft.name.trim();
                  c.courseAccess = access;
                });
                setEdits({});
              },
            })
          }
        />
      </HStack>
      <ConfirmChange change={pending} onClose={() => setPending(null)} />
    </VStack>
  );
}

/** One draft per cohort: switching cohort starts a fresh one. */
export function CohortEditor({cohortId, onRemoved}: {cohortId: string; onRemoved: () => void}) {
  const {data} = useStore();
  const cohort = data.cohorts.find(c => c.id === cohortId);
  if (!cohort) return null;
  return <CohortForm key={cohortId} cohortId={cohortId} onRemoved={onRemoved} />;
}
