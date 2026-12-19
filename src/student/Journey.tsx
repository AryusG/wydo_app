import {useState} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {firstName, lookOf, reachedOutcome, stageCourses, stageProgress} from '../data/access';
import {CourseLessons} from './CoursesTab';
import {newId, useStore} from '../data/store';
import type {Stage, Student, Transformation} from '../data/types';
import {hasReachedOutcome} from '../data/record';
import {Guide} from '../guide/Guide';
import {Nova} from '../guide/Nova';
import {voice} from '../guide/voice';
import {authorName, timeAgo} from '../shared/format';
import {FlagIcon, LockIcon} from '../shared/icons';
import {VideoPlayer} from '../shared/VideoPlayer';
import {FocusScreen} from './FocusScreen';

type NodeState = 'done' | 'current' | 'locked' | 'outcome';

function Node({state, student, size = 40}: {state: NodeState; student: Student; size?: number}) {
  if (state === 'current') {
    return (
      <Center width={size} height={size} className="journey-node journey-node-current">
        <Nova look={lookOf(student)} isHeadOnly isStill size={size - 6} />
      </Center>
    );
  }
  return (
    <Center width={size} height={size} className={`journey-node journey-node-${state}`}>
      <Icon icon={state === 'done' ? 'check' : state === 'outcome' ? FlagIcon : LockIcon} size="sm" color={state === 'locked' ? 'disabled' : 'inherit'} />
    </Center>
  );
}

const stateOf = (i: number, student: Student): NodeState => (i < student.stageIndex ? 'done' : i === student.stageIndex ? 'current' : 'locked');

/** The whole road on one line: stages, then the outcome. Tap to open it. */
export function JourneyStrip({student, onOpen}: {student: Student; onOpen: () => void}) {
  const {data} = useStore();
  return (
    <ClickableCard label="See your journey" variant="muted" padding={4} onClick={onOpen}>
      <VStack gap={3}>
        <HStack vAlign="center" gap={1}>
          {data.stages.map((s, i) => (
            <HStack key={s.id} vAlign="center" gap={1} width="100%">
              <Node state={stateOf(i, student)} student={student} size={i === student.stageIndex ? 44 : 32} />
              <StackItem size="fill">
                <Stack className={i < student.stageIndex ? 'journey-link journey-link-done' : 'journey-link'} />
              </StackItem>
            </HStack>
          ))}
          <Node state="outcome" student={student} size={36} />
        </HStack>
        <HStack hAlign="between" gap={2}>
          <Text type="supporting" color="secondary">Stage {student.stageIndex + 1} of {data.stages.length}</Text>
          <Text type="supporting" weight="semibold" color="accent" maxLines={1}>{data.outcome.title}</Text>
        </HStack>
      </VStack>
    </ClickableCard>
  );
}

/**
 * The journey overview: every stage in order, then the outcome. Only the
 * current stage is open; later ones stay locked, but you can see the wins
 * others shared there, and the outcome with real before-and-afters.
 */
export function JourneyScreen({student, onClose, onOpenLesson, onOpenRecord}: {student: Student; onClose: () => void; onOpenLesson: (lessonId: string) => void; onOpenRecord: () => void}) {
  const {data} = useStore();
  const [isSharingWin, setIsSharingWin] = useState(false);
  const [isSharingAfter, setIsSharingAfter] = useState(false);
  const [openStage, setOpenStage] = useState<number | null>(null);
  const madeIt = reachedOutcome(data);
  const shown = data.transformations.filter(t => t.isShown);
  const mine = data.transformations.filter(t => t.studentId === student.id && !t.isShown);
  const reached = hasReachedOutcome(data, student);

  return (
    <FocusScreen screenKey="journey" direction="up" onClose={onClose}>
      <VStack gap={6} paddingBlockStart={2}>
        <HStack hAlign="between" vAlign="end" gap={3}>
          <VStack gap={1}>
            <Text color="secondary">Your journey</Text>
            <Heading level={1}>Where this leads</Heading>
          </VStack>
          <Button size="sm" variant="ghost" label="My record" onClick={onOpenRecord} />
        </HStack>
        <VStack className="wydo-stagger">
          {data.stages.map((stage, i) => (
            <StageRow key={stage.id} stage={stage} index={i} student={student} onShareWin={() => setIsSharingWin(true)} onOpen={() => setOpenStage(i)} />
          ))}
          <HStack gap={4} vAlign="start">
            <Node state="outcome" student={student} />
            <StackItem size="fill">
              <VStack gap={4} paddingBlockStart={1}>
                <VStack gap={1}>
                  <Text type="supporting" weight="semibold" color="accent">The outcome</Text>
                  <Heading level={2}>{data.outcome.title}</Heading>
                  <Text color="secondary">{data.outcome.description}</Text>
                </VStack>
                <Card variant="muted" padding={4}>
                  <HStack gap={3} vAlign="center">
                    <Heading level={2}>{madeIt}</Heading>
                    <Text color="secondary">{madeIt === 1 ? 'student has made it here' : 'students have made it here'}. You're next.</Text>
                  </HStack>
                </Card>
                <Guide mood="believe" line={shown.length ? voice.outcome : voice.outcomeEmpty} />
                {shown.map(t => (
                  <BeforeAfter key={t.id} t={t} />
                ))}
                {mine.length > 0 && <Text type="supporting" color="secondary">Your before and after is with your teacher. It shows here once they've seen it.</Text>}
                <HStack gap={2} wrap="wrap">
                  {reached && <Button variant="primary" label="See my certificate" onClick={onOpenRecord} />}
                  <Button label="Share my before and after" onClick={() => setIsSharingAfter(true)} />
                </HStack>
              </VStack>
            </StackItem>
          </HStack>
        </VStack>
      </VStack>
      <StageSheet student={student} index={openStage} onClose={() => setOpenStage(null)} onOpenLesson={onOpenLesson} />
      <ShareWin student={student} isOpen={isSharingWin} onClose={() => setIsSharingWin(false)} />
      <ShareTransformation student={student} isOpen={isSharingAfter} onClose={() => setIsSharingAfter(false)} />
    </FocusScreen>
  );
}

function StageRow({stage, index, student, onShareWin, onOpen}: {stage: Stage; index: number; student: Student; onShareWin: () => void; onOpen: () => void}) {
  const {data} = useStore();
  const state = stateOf(index, student);
  const wins = data.wins.filter(w => w.stageId === stage.id).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  const {done, total} = stageProgress(data, student);
  const isOpen = state !== 'locked';
  const here = data.students.filter(s => s.isOnboarded && s.stageIndex === index && s.id !== student.id);
  const names = here.slice(0, 2).map(s => firstName(s.name));
  const hereLine = here.length === 0 ? '' : here.length <= 2 ? `${names.join(' and ')} ${here.length === 1 ? 'is' : 'are'} here now` : `${names.join(', ')} and ${here.length - 2} more are here now`;
  return (
    <HStack gap={4} vAlign="stretch">
      <VStack hAlign="center" gap={1}>
        <Node state={state} student={student} />
        <StackItem size="fill">
          <Stack className={state === 'done' ? 'journey-rail journey-rail-done' : 'journey-rail'} height="100%" />
        </StackItem>
      </VStack>
      <StackItem size="fill">
        <VStack gap={3} paddingBlockStart={1} paddingBlockEnd={6}>
          <VStack gap={1}>
            {isOpen ? (
              <ClickableCard label={`Open ${stage.title}`} variant="muted" padding={3} className="stage-open" onClick={onOpen}>
                <HStack gap={2} vAlign="center">
                  <StackItem size="fill">
                    <VStack gap={1}>
                      <Text type="supporting" weight="semibold" color={state === 'current' ? 'accent' : 'secondary'}>{state === 'current' ? "You're here" : 'Passed'}</Text>
                      <Heading level={3}>{stage.title}</Heading>
                      {stage.goal && <Text color="secondary">{stage.goal}</Text>}
                    </VStack>
                  </StackItem>
                  <Icon icon="chevronRight" color="secondary" />
                </HStack>
              </ClickableCard>
            ) : (
              <VStack gap={1}>
                <Text type="supporting" weight="semibold" color="secondary">Locked</Text>
                <Heading level={3}>{`Stage ${index + 1}`}</Heading>
                <Text color="secondary">Opens when you pass {data.stages[index - 1]?.title ?? 'the stage before'}.</Text>
              </VStack>
            )}
            {here.length > 0 && (
              <HStack gap={2} vAlign="center" paddingBlockStart={1}>
                <HStack className="face-stack">
                  {here.slice(0, 6).map(s => (
                    <Center key={s.id} className="face-stack-item">
                      <Nova look={lookOf(s)} isHeadOnly isStill size={30} />
                    </Center>
                  ))}
                </HStack>
                <Text type="supporting" color="secondary">{hereLine}</Text>
              </HStack>
            )}
            {state === 'current' && total > 0 && <ProgressBar label={`${done} of ${total} steps`} value={Math.round((done / total) * 100)} />}
          </VStack>
          {wins.length > 0 && (
            <VStack gap={2}>
              <Text type="supporting" color="secondary">{state === 'locked' ? 'Wins waiting for you here' : 'Wins from this stage'}</Text>
              {wins.map(w => {
                const author = data.students.find(s => s.id === w.authorId);
                return (
                  <Card key={w.id} variant="muted" padding={3}>
                    <HStack gap={3} vAlign="start">
                      {author ? <Nova look={lookOf(author)} isHeadOnly isStill size={32} /> : <Nova isHeadOnly isStill size={32} look={{hat: 'none', color: 'ink', hair: 'none'}} />}
                      <StackItem size="fill">
                        <VStack gap={0.5}>
                          <Text>{w.body}</Text>
                          <Text type="supporting" color="secondary">
                            {w.authorId === student.id ? 'You' : firstName(authorName(data, w.authorId))} · {timeAgo(w.createdAt)}
                          </Text>
                        </VStack>
                      </StackItem>
                    </HStack>
                  </Card>
                );
              })}
            </VStack>
          )}
          {state === 'current' && (
            <HStack>
              <Button size="sm" label="Share a win" onClick={onShareWin} />
            </HStack>
          )}
        </VStack>
      </StackItem>
    </HStack>
  );
}

/** An open stage's lessons, so a student can go back to any of them. */
function StageSheet({student, index, onClose, onOpenLesson}: {student: Student; index: number | null; onClose: () => void; onOpenLesson: (lessonId: string) => void}) {
  const {data} = useStore();
  const stage = index == null ? null : data.stages[index];
  const courses = index == null ? [] : stageCourses(data, student, index);
  return (
    <BottomSheet label={stage?.title ?? 'Stage'} isOpen={stage != null} onOpenChange={open => !open && onClose()} height="hug" padding={5}>
      <VStack gap={6}>
        <VStack gap={1}>
          <Heading level={2}>{stage?.title}</Heading>
          {stage?.goal && <Text color="secondary">{stage.goal}</Text>}
        </VStack>
        {courses.length === 0 && <Text color="secondary">Nothing here for you yet.</Text>}
        {courses.map(c => (
          <VStack key={c.id} gap={3}>
            {courses.length > 1 && <Heading level={3}>{c.title}</Heading>}
            <CourseLessons course={c} student={student} onOpenLesson={onOpenLesson} />
          </VStack>
        ))}
      </VStack>
    </BottomSheet>
  );
}

function Frame({url, label}: {url: string; label: string}) {
  return (
    <VStack gap={1}>
      {url ? (
        <VideoPlayer url={url} title={label} />
      ) : (
        <AspectRatio ratio={4 / 5}>
          <Card variant="muted" padding={0} height="100%">
            <Center height="100%">
              <Text type="supporting" color="secondary">Video</Text>
            </Center>
          </Card>
        </AspectRatio>
      )}
      <Text type="supporting" weight="semibold" justify="center">{label}</Text>
    </VStack>
  );
}

function BeforeAfter({t}: {t: Transformation}) {
  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <Grid columns={2} gap={3}>
          <Frame url={t.beforeUrl} label="Before" />
          <Frame url={t.afterUrl} label="After" />
        </Grid>
        <VStack gap={0.5}>
          <Text weight="semibold">{t.name}</Text>
          {t.note && <Text color="secondary">{t.note}</Text>}
        </VStack>
      </VStack>
    </Card>
  );
}

function ShareWin({student, isOpen, onClose}: {student: Student; isOpen: boolean; onClose: () => void}) {
  const {data, update} = useStore();
  const [body, setBody] = useState('');
  const stage = data.stages[student.stageIndex];
  return (
    <BottomSheet label="Share a win" isOpen={isOpen} onOpenChange={open => !open && onClose()} purpose="form" height="hug" padding={5}>
      <VStack gap={4}>
        <Heading level={3}>Share a win</Heading>
        <Text color="secondary">Big or small. Someone behind you on the road will read it.</Text>
        <TextArea label="Your win" isLabelHidden placeholder="Today I finally..." value={body} onChange={setBody} rows={3} hasAutoFocus />
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Share"
            isDisabled={!body.trim() || !stage}
            onClick={() => {
              update(d => void d.wins.push({id: newId('w'), authorId: student.id, stageId: stage.id, body: body.trim(), createdAt: Date.now()}));
              setBody('');
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </BottomSheet>
  );
}

function ShareTransformation({student, isOpen, onClose}: {student: Student; isOpen: boolean; onClose: () => void}) {
  const {update} = useStore();
  const [beforeUrl, setBeforeUrl] = useState('');
  const [afterUrl, setAfterUrl] = useState('');
  const [note, setNote] = useState('');
  return (
    <BottomSheet label="Share your before and after" isOpen={isOpen} onOpenChange={open => !open && onClose()} purpose="form" height="hug" padding={5}>
      <VStack gap={4}>
        <Heading level={3}>Your before and after</Heading>
        <Text color="secondary">Your teacher sees it first, then it can inspire whoever comes next.</Text>
        <TextInput label="Before video link" placeholder="Paste a link" value={beforeUrl} onChange={setBeforeUrl} />
        <TextInput label="After video link" placeholder="Paste a link" value={afterUrl} onChange={setAfterUrl} />
        <TextArea label="What changed for you?" value={note} onChange={setNote} rows={2} />
        <HStack hAlign="end" gap={2}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label="Send to my teacher"
            isDisabled={!beforeUrl.trim() || !afterUrl.trim()}
            onClick={() => {
              update(d =>
                void d.transformations.push({
                  id: newId('t'),
                  studentId: student.id,
                  name: `${firstName(student.name)} ${student.name.split(' ')[1]?.[0] ?? ''}.`.replace(' .', ''),
                  beforeUrl: beforeUrl.trim(),
                  afterUrl: afterUrl.trim(),
                  note: note.trim(),
                  isShown: false,
                  createdAt: Date.now(),
                }),
              );
              setBeforeUrl('');
              setAfterUrl('');
              setNote('');
              onClose();
            }}
          />
        </HStack>
      </VStack>
    </BottomSheet>
  );
}
