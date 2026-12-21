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
import {learnable, learnedCount} from '../data/skills';
import {CohortEditor} from './CohortEditor';
import {StudentProfile, type ProfileTab} from './StudentProfile';
import {enrolmentOf} from '../data/sales';
import {certificatesOf} from '../data/record';
import {guaranteeOf, isOnMissions, missionSettingsOf, tallyOf} from '../data/missions';

export function StudentsPage({onPreview}: {onPreview: (studentId: string) => void}) {
  const {data, update, reset} = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const matches = data.students.filter(student => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const cohort = data.cohorts.find(c => c.id === student.cohortId)?.name ?? '';
    return [student.name, student.email, student.parent?.name, student.parent?.email, cohort].some(v => v?.toLowerCase().includes(q));
  });
  const [profileTab, setProfileTab] = useState<ProfileTab>('access');
  const open = (id: string, tab: ProfileTab) => {
    setProfileTab(tab);
    setEditingId(id);
  };
  const [newCohort, setNewCohort] = useState('');
  const [cohortId, setCohortId] = useState<string | null>(null);

  const cohortCourses = (access: 'all' | string[] | undefined) =>
    access == null || access === 'all' ? 'All courses' : access.length === 1 ? '1 course' : `${access.length} courses`;

  const addStudent = () => {
    const id = newId('u');
    update(draft => {
      draft.students.push({
        id, name: 'New student', cohortId: draft.cohorts[0]?.id ?? null, courseAccess: 'all', hasCommunity: true,
        stageIndex: 0, isOnboarded: false, completedLessonIds: [], justUnlockedStageIndex: null,
      });
    });
    open(id, 'contact');
  };

  return (
    <VStack gap={8}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={1}>Students</Heading>
          <Button variant="primary" label="Add student" onClick={addStudent} />
        </HStack>
        <Text color="secondary">Open a student for their access, progress and certificates, billing, and parent's details. Changes to a real student's access ask you to type CHANGE first.</Text>
        <TextInput label="Search students" isLabelHidden placeholder="Search by name, email, parent or cohort" startIcon="search" hasClear value={query} onChange={setQuery} />
        {matches.length === 0 && <Text color="secondary">No students match "{query.trim()}".</Text>}
        <List edge="flush">
          {matches.map(student => {
            const cohort = data.cohorts.find(c => c.id === student.cohortId)?.name ?? 'No cohort';
            const where = student.isOnboarded ? `${learnedCount(data, student)} of ${learnable(data).length} on the map learned` : 'Not onboarded';
            const limited = student.courseAccess !== 'all' ? ' · limited courses' : '';
            const enrolment = enrolmentOf(data, student.id);
            const isWaiting = enrolment?.status === 'waiting' && !enrolment.cancelledAt;
            const certs = certificatesOf(data, student.id).length;
            const certText = certs ? ` · ${certs} certificate${certs === 1 ? '' : 's'}` : '';
            const missions = missionSettingsOf(data);
            const tally = missions.isOn && isOnMissions(student) ? tallyOf(missions, student) : null;
            const missionText = tally ? ` · missions ${tally.done}/${tally.due}` : '';
            const wantsRefund = missions.isOn && guaranteeOf(missions, student).kind === 'requested';
            return (
              <Item
                key={student.id}
                label={student.name}
                description={`${cohort} · ${where}${limited}${certText}${missionText}`}
                startContent={<Avatar name={student.name} size="md" tooltip={false} />}
                endContent={
                  <HStack gap={2}>
                    <Button size="sm" variant="ghost" label="Preview" onClick={() => onPreview(student.id)} />
                    {wantsRefund && <Button size="sm" variant="ghost" label="Refund asked" onClick={() => open(student.id, 'missions')} />}
                    {isWaiting && (
                      <Button size="sm" variant="ghost" label="Waiting to pay" onClick={() => open(student.id, 'billing')} />
                    )}
                    <Button size="sm" label="Profile" onClick={() => open(student.id, 'access')} />
                  </HStack>
                }
                onClick={() => open(student.id, 'access')}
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
                description={`${count === 1 ? '1 student' : `${count} students`} · ${cohortCourses(cohort.courseAccess)}`}
                endContent={<Button size="sm" label="Access" onClick={() => setCohortId(cohort.id)} />}
                onClick={() => setCohortId(cohort.id)}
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

      <Dialog isOpen={cohortId != null} onOpenChange={open => !open && setCohortId(null)} width={480} padding={5}>
        {cohortId && (
          <VStack gap={5}>
            <HStack hAlign="between" vAlign="center">
              <Heading level={2}>Cohort access</Heading>
              <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={() => setCohortId(null)} />
            </HStack>
            <CohortEditor cohortId={cohortId} onRemoved={() => setCohortId(null)} />
          </VStack>
        )}
      </Dialog>

      <StudentProfile key={editingId ?? 'none'} studentId={editingId} initialTab={profileTab} onClose={() => setEditingId(null)} onPreview={onPreview} />
    </VStack>
  );
}
