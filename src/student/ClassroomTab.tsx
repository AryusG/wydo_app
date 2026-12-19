import {useState} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {classmatesIn, courseProgress, firstName, lookOf, referralsOf, visibleCourses} from '../data/access';
import {Card} from '@astryxdesign/core/Card';
import {StackItem} from '@astryxdesign/core/Stack';
import {CopyButton, JOIN_URL} from '../teacher/admin/Invite';
import {money} from '../teacher/admin/Affiliates';
import {useStore} from '../data/store';
import type {Course, Look, Student} from '../data/types';
import {Nova} from '../guide/Nova';
import {CharacterBuilder} from './CharacterBuilder';
import {CourseLessons} from './CoursesTab';

/**
 * Who you're learning with, one course at a time: your cohort first, then
 * everyone else in the school taking the same course.
 */
export function ClassroomTab({student, onOpenLesson}: {student: Student; onOpenLesson: (lessonId: string) => void}) {
  const {data} = useStore();
  const courses = visibleCourses(data, student);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [isEditing, setIsEditing] = useState(false);
  const [view, setView] = useState<'lessons' | 'people'>('lessons');
  const course = courses.find(c => c.id === courseId) ?? courses[0];
  if (!course) return <Text color="secondary">Your classroom opens with your first course.</Text>;

  const {cohort, school} = classmatesIn(data, course, student);
  const cohortName = data.cohorts.find(k => k.id === student.cohortId)?.name;

  return (
    <VStack gap={6} paddingBlockStart={2} className="wydo-stagger">
      <VStack gap={1}>
        <Heading level={1}>Classroom</Heading>
        <Text color="secondary">Your courses, and who's learning them with you.</Text>
      </VStack>
      {courses.length > 1 &&
        (courses.length <= 3 ? (
          <SegmentedControl label="Course" layout="fill" value={course.id} onChange={setCourseId}>
            {courses.map(c => (
              <SegmentedControlItem key={c.id} value={c.id} label={c.title} />
            ))}
          </SegmentedControl>
        ) : (
          <Selector label="Course" isLabelHidden value={course.id} onChange={v => v && setCourseId(v)} options={courses.map(c => ({value: c.id, label: c.title}))} />
        ))}
      <SegmentedControl label="Show" layout="fill" value={view} onChange={v => setView(v as 'lessons' | 'people')}>
        <SegmentedControlItem value="lessons" label="Lessons" />
        <SegmentedControlItem value="people" label="Classmates" />
      </SegmentedControl>
      {view === 'lessons' && <CourseLessons course={course} student={student} onOpenLesson={onOpenLesson} />}
      {view === 'people' && cohortName && (
        <People title={`Your cohort · ${cohortName}`} people={cohort} course={course} viewer={student} onEditMe={() => setIsEditing(true)} />
      )}
      {view === 'people' && <People
        title={cohortName ? 'Across the school' : 'Everyone in this course'}
        people={cohortName ? school : [...cohort, ...school]}
        course={course}
        viewer={student}
        onEditMe={() => setIsEditing(true)}
        empty="Nobody else yet. You're the trailblazer."
      />}
      <InviteFriends student={student} />
      <EditCharacter student={student} isOpen={isEditing} onClose={() => setIsEditing(false)} />
    </VStack>
  );
}

function People({title, people, course, viewer, onEditMe, empty}: {title: string; people: Student[]; course: Course; viewer: Student; onEditMe: () => void; empty?: string}) {
  return (
    <VStack gap={3}>
      <Text weight="semibold">{title}</Text>
      {people.length === 0 ? (
        <Text color="secondary">{empty ?? 'Nobody here yet.'}</Text>
      ) : (
        <Grid columns={{minWidth: 96}} gap={3}>
          {people.map(p => {
            const {done, total} = courseProgress(course, p);
            const isMe = p.id === viewer.id;
            const face = (
              <VStack hAlign="center" gap={1}>
                <Nova look={lookOf(p)} isHeadOnly isStill size={64} />
                <Text weight={isMe ? 'semibold' : 'normal'} justify="center">{isMe ? 'You' : firstName(p.name)}</Text>
                <Text type="supporting" color="secondary" justify="center">{done} of {total}</Text>
              </VStack>
            );
            return isMe ? (
              <ClickableCard key={p.id} label="Change my character" variant="muted" padding={3} onClick={onEditMe}>
                {face}
              </ClickableCard>
            ) : (
              <VStack key={p.id} padding={3}>{face}</VStack>
            );
          })}
        </Grid>
      )}
    </VStack>
  );
}

function EditCharacter({student, isOpen, onClose}: {student: Student; isOpen: boolean; onClose: () => void}) {
  const {updateStudent} = useStore();
  const [look, setLook] = useState<Look>(lookOf(student));
  return (
    <BottomSheet label="Your character" isOpen={isOpen} onOpenChange={open => !open && onClose()} purpose="form" height="hug" padding={5}>
      <VStack gap={5}>
        <Heading level={3}>Your character</Heading>
        <CharacterBuilder look={look} onChange={setLook} />
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Save"
            onClick={() => {
              updateStudent(student.id, s => void (s.look = look));
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </BottomSheet>
  );
}

/** Only when the teacher has turned affiliates on: your own invite link and what it has earned. */
function InviteFriends({student}: {student: Student}) {
  const {data} = useStore();
  if (data.affiliateRate === 0) return null;
  const link = `${JOIN_URL}?ref=${student.id}`;
  const {friends, earned} = referralsOf(data, student);
  return (
    <Card variant="muted" padding={5}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Text weight="semibold">Bring a friend</Text>
          <Text color="secondary">You get {data.affiliateRate}% of what they pay, every month they stay.</Text>
        </VStack>
        <HStack gap={3} vAlign="center">
          <StackItem size="fill">
            <Text color="accent" maxLines={1}>{link}</Text>
          </StackItem>
          <CopyButton text={link} label="Copy link" />
        </HStack>
        {friends.length > 0 && (
          <Text type="supporting" color="secondary">
            {friends.length} {friends.length === 1 ? 'friend' : 'friends'} joined · {money(earned)} earned
          </Text>
        )}
      </VStack>
    </Card>
  );
}
