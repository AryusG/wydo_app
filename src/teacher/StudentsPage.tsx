import {useState} from 'react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {newId, useStore} from '../data/store';
import {AccessEditor} from './AccessEditor';

export function StudentsPage({onPreview}: {onPreview: (studentId: string) => void}) {
  const {data, update, reset} = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCohort, setNewCohort] = useState('');

  const addStudent = () => {
    const id = newId('u');
    update(draft => {
      draft.students.push({
        id, name: 'New student', cohortId: draft.cohorts[0]?.id ?? null, courseAccess: 'all', hasCommunity: true,
        stageIndex: 0, isOnboarded: false, completedLessonIds: [], justUnlockedStageIndex: null,
      });
    });
    setEditingId(id);
  };

  return (
    <VStack gap={8}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={1}>Students</Heading>
          <Button variant="primary" label="Add student" onClick={addStudent} />
        </HStack>
        <Text color="secondary">Each student has their own cohort, stage and access. Preview any of them to see exactly what they see.</Text>
        <List edge="flush">
          {data.students.map(student => {
            const cohort = data.cohorts.find(c => c.id === student.cohortId)?.name ?? 'No cohort';
            const stage = data.stages[student.stageIndex]?.title ?? '';
            const limited = student.courseAccess !== 'all' ? ' · limited courses' : '';
            return (
              <Item
                key={student.id}
                label={student.name}
                description={`${cohort} · ${student.isOnboarded ? stage : 'Not onboarded'}${limited}`}
                startContent={<Avatar name={student.name} size="md" tooltip={false} />}
                endContent={<Button size="sm" label="Preview" onClick={() => onPreview(student.id)} />}
                onClick={() => setEditingId(student.id)}
              />
            );
          })}
        </List>
      </VStack>

      <VStack gap={4}>
        <Heading level={2}>Cohorts</Heading>
        <List edge="flush">
          {data.cohorts.map(cohort => {
            const count = data.students.filter(s => s.cohortId === cohort.id).length;
            return (
              <Item
                key={cohort.id}
                label={cohort.name}
                description={count === 1 ? '1 student' : `${count} students`}
                endContent={
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={`Remove ${cohort.name}`}
                    icon={<Icon icon="close" />}
                    onClick={() =>
                      update(draft => {
                        draft.cohorts = draft.cohorts.filter(c => c.id !== cohort.id);
                        draft.students.forEach(s => {
                          if (s.cohortId === cohort.id) s.cohortId = null;
                        });
                      })
                    }
                  />
                }
              />
            );
          })}
        </List>
        <HStack gap={2} vAlign="end">
          <StackItem size="fill">
            <TextInput label="New cohort" isLabelHidden placeholder="New cohort name" value={newCohort} onChange={setNewCohort} />
          </StackItem>
          <Button
            label="Add"
            isDisabled={!newCohort.trim()}
            onClick={() => {
              update(draft => void draft.cohorts.push({id: newId('k'), name: newCohort.trim()}));
              setNewCohort('');
            }}
          />
        </HStack>
      </VStack>

      <HStack>
        <Button size="sm" variant="ghost" label="Reset demo data" onClick={reset} />
      </HStack>

      <Dialog isOpen={editingId != null} onOpenChange={open => !open && setEditingId(null)} width={480} padding={5}>
        {editingId && (
          <VStack gap={5}>
            <HStack hAlign="between" vAlign="center">
              <Heading level={2}>Access</Heading>
              <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={() => setEditingId(null)} />
            </HStack>
            <AccessEditor studentId={editingId} onRemoved={() => setEditingId(null)} />
            <Button variant="primary" label="Preview as this student" onClick={() => { const id = editingId; setEditingId(null); onPreview(id); }} />
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}
