import {useState, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {firstName} from '../data/access';
import {currentPlan, easierOf, isLearned, isStep, lastTry, learnable, learnedCount, nodeById, stepOf, stepsOf, suggestPlan, tagsOf, type Skill} from '../data/skills';
import {NodePreview, TagRow} from '../shared/NodePreview';
import {useStore} from '../data/store';
import {useIsReadOnly} from '../data/readOnly';
import type {Feel, Student} from '../data/types';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import {FlagIcon, MapIcon} from '../shared/icons';
import {VideoPlayer} from '../shared/VideoPlayer';
import {timeAgo} from '../shared/format';
import {FocusScreen} from './FocusScreen';

/**
 * Home, outcome first. The goal sits at the top with "Try the final level"
 * always one tap away. Under it, only the two or three things the guide says
 * to work on now. The whole map is there for anyone who wants to look.
 */
export function PlanToday({student, onTry, onOpenMap, onLearn}: {student: Student; onTry: () => void; onOpenMap: () => void; onLearn: (lessonId: string) => void}) {
  const {data} = useStore();
  const isReadOnly = useIsReadOnly();
  const tried = lastTry(student);
  const plan = currentPlan(data, student).map(id => nodeById(data, id)).filter((s): s is Skill => s != null);
  const isFresh = student.learnMode === 'try' && !tried;
  const total = learnable(data).length;
  const learned = learnedCount(data, student);

  const name = firstName(student.name);
  const line = isReadOnly
    ? tried
      ? `This is what ${name} is working on now, picked from their last try at the final level. Tap any of it to see the lesson.`
      : learned > 0
        ? `Here's what ${name} is working on next. Tap any of it to see the lesson.`
        : `${name} is at the start. Tap "Show map" to see everything they'll learn on the way to the goal.`
    : isFresh
    ? `Let's see where you are, ${firstName(student.name)}. Have a go at the real thing first. It's meant to be hard.`
    : tried
      ? 'This is what stood between you and the final level last time. Knock these out, then try again.'
      : "Step by step it is. Here's where to start. You can try the final level whenever you like.";

  return (
    <VStack gap={8} paddingBlockStart={2} className="wydo-stagger">
      <Guide mood={isFresh ? 'believe' : 'happy'} line={line} />

      <Card elevation="med" padding={5} className="outcome-card">
        <VStack gap={4}>
          <HStack gap={3} vAlign="center">
            <Center width={44} height={44} className="journey-node journey-node-outcome">
              <Icon icon={FlagIcon} color="inherit" />
            </Center>
            <StackItem size="fill">
              <VStack gap={0.5}>
                <Text type="supporting" weight="semibold" color="accent">{isReadOnly ? `${name}'s goal` : 'Your goal'}</Text>
                <Heading level={2}>{data.outcome.title}</Heading>
              </VStack>
            </StackItem>
          </HStack>
          <Text color="secondary">
            {tried ? `Last try ${timeAgo(tried.at)}. ${learned} of ${total} topics learned so far.` : isReadOnly ? `${learned} of ${total} topics learned so far.` : 'This is the final level. Everything else is here to get you to it.'}
          </Text>
          {!isReadOnly && <Button variant={isFresh ? 'primary' : 'secondary'} size="lg" width="100%" label={tried ? 'Try the final level again' : 'Try the final level'} onClick={onTry} />}
        </VStack>
      </Card>

      {(!isFresh || isReadOnly) && (
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={3}>{isReadOnly ? `${name}'s plan` : 'Your plan'}</Heading>
            <Button variant="ghost" size="sm" icon={<Icon icon={MapIcon} />} label="Show map" onClick={onOpenMap} />
          </HStack>
          {plan.length === 0 ? (
            <Text color="secondary">Nothing left on the map. Time to nail the final level.</Text>
          ) : (
            plan.map((s, i) => (
              <ClickableCard key={s.id} label={`Learn ${s.title}`} variant={i === 0 ? 'default' : 'muted'} elevation={i === 0 ? 'low' : 'none'} padding={4} className="stage-open" onClick={() => s.lessonId && onLearn(s.lessonId)}>
                <HStack gap={3} vAlign="center">
                  <Center width={40} height={40} className={i === 0 ? 'knowledge-node knowledge-node-root' : 'knowledge-node'}>
                    <Text weight="semibold" color="inherit">{i + 1}</Text>
                  </Center>
                  <StackItem size="fill">
                    <VStack gap={0.5}>
                      <Text weight="semibold">{s.title}</Text>
                      <Text type="supporting" color="secondary">{isStep(data, s.id) ? 'Part of the final level' : `Makes ${stepOf(data, s.id)?.title ?? 'a step'} easier`}</Text>
                    </VStack>
                  </StackItem>
                  <Icon icon="chevronRight" color="secondary" />
                </HStack>
              </ClickableCard>
            ))
          )}
        </VStack>
      )}
      {isFresh && !isReadOnly && (
        <HStack hAlign="center">
          <Button variant="ghost" icon={<Icon icon={MapIcon} />} label="See everything you'll learn" onClick={onOpenMap} />
        </HStack>
      )}
    </VStack>
  );
}

/** Have a go at the real thing. It's fine if it falls apart: that's how the guide finds what to work on. */
export function TryScreen({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const {data} = useStore();
  return (
    <FocusScreen screenKey="try" direction="up" onClose={onClose} primaryLabel="I've had a go" onPrimary={onDone}>
      <VStack gap={6} paddingBlockStart={2}>
        <VStack gap={1}>
          <Text type="supporting" weight="semibold" color="accent">Final level</Text>
          <Heading level={1}>{data.outcome.title}</Heading>
        </VStack>
        <VideoPlayer url="" title="What it sounds like" />
        <Guide mood="believe" line="Watch it once, then play it on your cello. All of it, as far as you can get. Stumbling is the point: it shows us what to work on." />
      </VStack>
    </FocusScreen>
  );
}

const FEELS: {value: Feel; label: string}[] = [
  {value: 'easy', label: 'Easy'},
  {value: 'okay', label: 'Okay, a bit shaky'},
  {value: 'hard', label: 'Hard'},
];

/**
 * The guide's interview after a try: one question per part, one tap each.
 * Then the plan: what to work on, hardest first.
 */
export function InterviewScreen({student, onClose, onStart}: {student: Student; onClose: () => void; onStart: (lessonId: string | null) => void}) {
  const {data, updateStudent} = useStore();
  const steps = stepsOf(data);
  const [answers, setAnswers] = useState<Record<string, Feel>>({});
  const [index, setIndex] = useState(0);
  const [lastIndex, setLastIndex] = useState(0);
  const part = steps[index];
  const isDone = index >= steps.length;
  const direction = index >= lastIndex ? 'forward' : 'back';

  if (isDone) {
    const plan = suggestPlan(data, student, answers).map(id => nodeById(data, id)).filter((s): s is Skill => s != null);
    const allEasy = plan.length === 0 || Object.values(answers).every(a => a === 'easy');
    return (
      <FocusScreen
        screenKey="plan"
        direction="up"
        onClose={onClose}
        primaryLabel={plan[0] ? `Start with ${plan[0].title}` : 'Back home'}
        onPrimary={() => onStart(plan[0]?.lessonId ?? null)}
        footerExtra={plan[0] ? <Button variant="ghost" width="100%" label="Later" onClick={() => onStart(null)} /> : undefined}
      >
        {allEasy && <Confetti />}
        <VStack gap={6} paddingBlockStart={2}>
          <Guide
            mood={allEasy ? 'cheer' : 'proud'}
            line={allEasy ? "All easy? Then you've made it. Play it for your teacher at the next call." : `Thanks for being honest. Here's what we'll work on${plan.length > 1 ? ', in this order' : ''}.`}
          />
          <VStack gap={3}>
            {plan.map((s, i) => (
              <Card key={s.id} variant={i === 0 ? 'default' : 'muted'} elevation={i === 0 ? 'low' : 'none'} padding={4}>
                <HStack gap={3} vAlign="center">
                  <Center width={36} height={36} className={i === 0 ? 'knowledge-node knowledge-node-root' : 'knowledge-node'}>
                    <Text weight="semibold" color="inherit">{i + 1}</Text>
                  </Center>
                  <VStack gap={0.5}>
                    <Text weight="semibold">{s.title}</Text>
                    <Text type="supporting" color="secondary">
                      {isStep(data, s.id) ? `${s.title} felt` : `Under ${stepOf(data, s.id)?.title}, which felt`} {answers[stepOf(data, s.id)?.id ?? ''] === 'hard' ? 'hard' : 'a bit shaky'}
                    </Text>
                  </VStack>
                </HStack>
              </Card>
            ))}
          </VStack>
        </VStack>
      </FocusScreen>
    );
  }

  return (
    <FocusScreen
      screenKey={`ask-${part.id}`}
      direction={direction}
      progress={(index + 1) / (steps.length + 1)}
      onClose={index === 0 ? onClose : undefined}
      onBack={
        index > 0
          ? () => {
              setLastIndex(index);
              setIndex(index - 1);
            }
          : undefined
      }
    >
      <VStack gap={6} vAlign="center" minHeight="58dvh">
        <Guide layout="stage" mood="think" size={120} line={`How was ${part.title}?${part.note ? ` ${part.note}` : ''}`} />
        <VStack gap={2} className="wydo-stagger">
          {FEELS.map(f => (
            <Button
              key={f.value}
              size="lg"
              width="100%"
              variant={answers[part.id] === f.value ? 'primary' : 'secondary'}
              label={f.label}
              onClick={() => {
                const next = {...answers, [part.id]: f.value};
                setAnswers(next);
                setLastIndex(index);
                setIndex(index + 1);
                if (index + 1 >= steps.length) {
                  updateStudent(student.id, s => {
                    s.tries = [...(s.tries ?? []), {at: Date.now(), answers: next}];
                    s.plan = suggestPlan(data, s, next);
                  });
                }
              }}
            />
          ))}
        </VStack>
      </VStack>
    </FocusScreen>
  );
}

/**
 * Everything they'll learn, for students and parents: the goal at the top,
 * the parts under it, the foundations under each. Lit when learned. No order.
 */
export function MapScreen({student, onClose, onLearn}: {student: Student; onClose: () => void; onLearn: (lessonId: string) => void}) {
  const {data} = useStore();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = previewId ? data.map.nodes.find(n => n.id === previewId) : undefined;
  const plan = new Set(currentPlan(data, student));
  const node = (s: Skill, isPart: boolean) => {
    const learned = isLearned(student, s);
    const tags = tagsOf(data, s);
    return (
      <ClickableCard label={`See ${s.title}`} variant="muted" padding={3} className="stage-open" onClick={() => setPreviewId(s.id)}>
        <HStack gap={3} vAlign="center">
          <Center width={isPart ? 32 : 26} height={isPart ? 32 : 26} className={learned ? 'knowledge-node knowledge-node-done' : 'knowledge-node'}>
            {learned && <Icon icon="check" size="sm" color="inherit" />}
          </Center>
          <StackItem size="fill">
            <VStack gap={1}>
              <Text weight={isPart ? 'semibold' : 'normal'}>{s.title}</Text>
              <TagRow tags={tags} />
            </VStack>
          </StackItem>
          {plan.has(s.id) && <Token label="In your plan" size="sm" />}
        </HStack>
      </ClickableCard>
    );
  };
  // Each step, then what's underneath it. A concept shared by two steps shows under both.
  const branch = (s: Skill, isPart: boolean, seen: Set<string>): ReactNode => {
    const kids = easierOf(data, s).filter(k => !seen.has(k.id));
    const next = new Set([...seen, s.id]);
    return (
      <VStack key={s.id} gap={2}>
        {node(s, isPart)}
        {kids.length > 0 && <VStack gap={2} className="knowledge-branch">{kids.map(k => branch(k, false, next))}</VStack>}
      </VStack>
    );
  };
  return (
    <FocusScreen screenKey="map" direction="up" onClose={onClose}>
      <VStack gap={6} paddingBlockStart={2}>
        <VStack gap={1}>
          <Text color="secondary">Map</Text>
          <Heading level={1}>Everything you'll learn</Heading>
          <Text color="secondary">Not in order. The guide picks what you need next from how your last try went.</Text>
        </VStack>
        <HStack gap={3} vAlign="center">
          <Center width={44} height={44} className="journey-node journey-node-outcome">
            <Icon icon={FlagIcon} color="inherit" />
          </Center>
          <VStack gap={0}>
            <Text weight="semibold">{data.outcome.title}</Text>
            <Text type="supporting" color="secondary">{learnedCount(data, student)} of {learnable(data).length} learned</Text>
          </VStack>
        </HStack>
        <VStack gap={4} className="knowledge-branch">
          {stepsOf(data).map(step => branch(step, true, new Set()))}
        </VStack>
      </VStack>
      <NodePreview
        node={preview}
        onClose={() => setPreviewId(null)}
        actions={
          preview?.lessonId ? (
            <Button
              variant="primary"
              label={preview && isLearned(student, preview) ? 'Do it again' : 'Start the lesson'}
              onClick={() => {
                const id = preview.lessonId!;
                setPreviewId(null);
                onLearn(id);
              }}
            />
          ) : (
            <Text type="supporting" color="secondary">Your teacher hasn't added the lesson yet.</Text>
          )
        }
      />
    </FocusScreen>
  );
}
