import {useEffect, useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {newId} from '../data/store';
import type {Block, EmbedBlock, QuizBlock, RecordBlock, ShiftBlock} from '../data/types';
import {RecordBlockView, SendRecording, type LessonWho} from './Recordings';
import {ShiftCheck, midiOf} from './ShiftCheck';
import {PlusIcon} from './icons';

/** Blocks that must be passed before the lesson can be finished. */
export const checksIn = (blocks: Block[] = []) => blocks.filter(b => b.type === 'quiz' || b.isCheck).map(b => b.id);

/** The student side: each block in order. Reports which checks have been passed. */
/** `who`: the student doing the lesson, so recordings go out as them. Missing in the admin's own preview. */
export function BlocksView({blocks = [], onPassed, who}: {blocks?: Block[]; onPassed?: (ids: string[]) => void; who?: LessonWho}) {
  const [, setPassed] = useState<string[]>([]);
  const pass = (id: string) =>
    setPassed(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      onPassed?.(next);
      return next;
    });
  if (blocks.length === 0) return null;
  return (
    <VStack gap={5}>
      {blocks.map(b =>
        b.type === 'quiz' ? (
          <Quiz key={b.id} block={b} onPass={() => pass(b.id)} />
        ) : b.type === 'shift' ? (
          <ShiftCheck key={b.id} block={b} onPass={() => pass(b.id)} renderSend={take => <SendRecording who={who} blockId={b.id} title={b.title || 'Shift check'} file={take} />} />
        ) : b.type === 'record' ? (
          <RecordBlockView key={b.id} block={b} who={who} onPass={() => pass(b.id)} />
        ) : (
          <Embed key={b.id} block={b} onDone={() => pass(b.id)} />
        ),
      )}
    </VStack>
  );
}

function Quiz({block, onPass}: {block: QuizBlock; onPass: () => void}) {
  const [choice, setChoice] = useState<string | null>(null);
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  return (
    <Card padding={5} variant="muted">
      <VStack gap={4}>
        <VStack gap={1}>
          <Text type="supporting" weight="semibold" color="accent">Quick check</Text>
          <Heading level={3}>{block.question || 'Question'}</Heading>
        </VStack>
        <SelectableCardGroup label={block.question || 'Question'} isLabelHidden orientation="vertical" value={choice} onChange={v => {
          setChoice(v as string);
          setResult(null);
        }}>
          {block.options.map((o, i) => (
            <SelectableCard key={i} value={String(i)} label={o || `Option ${i + 1}`} padding={3}>
              <Text>{o || `Option ${i + 1}`}</Text>
            </SelectableCard>
          ))}
        </SelectableCardGroup>
        {result === 'right' && <Text weight="semibold" color="accent">That's it. {block.explain}</Text>}
        {result === 'wrong' && <Text weight="semibold">Not quite. Look again, what did the lesson say?</Text>}
        {result !== 'right' && (
          <HStack>
            <Button
              variant="primary"
              label="Check"
              isDisabled={choice == null}
              onClick={() => {
                const isRight = Number(choice) === block.answer;
                setResult(isRight ? 'right' : 'wrong');
                if (isRight) onPass();
              }}
            />
          </HStack>
        )}
      </VStack>
    </Card>
  );
}

/** The custom code runs in a sandboxed frame with no access to the app, the page or the student's data. */
function Embed({block, onDone}: {block: EmbedBlock; onDone: () => void}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === ref.current?.contentWindow && e.data && e.data.wydo === 'done') {
        setIsDone(true);
        onDone();
      }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onDone]);
  return (
    <VStack gap={2}>
      {block.title && <Text weight="semibold">{block.title}</Text>}
      <Card padding={0}>
        <iframe ref={ref} title={block.title || 'Interactive'} sandbox="allow-scripts" srcDoc={block.html} className="wydo-embed" style={{height: `${block.height}px`}} />
      </Card>
      {block.isCheck && <Text type="supporting" color={isDone ? 'accent' : 'secondary'}>{isDone ? 'Done' : 'Finish this to complete the lesson.'}</Text>}
    </VStack>
  );
}

const STARTER = `<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; text-align: center; }
  button { font: inherit; padding: 12px 20px; border-radius: 999px; border: none; background: #0E0A24; color: white; }
</style>
<p id="msg">Tap the button three times.</p>
<button id="go">Tap</button>
<script>
  let n = 0;
  document.getElementById('go').onclick = () => {
    n++;
    document.getElementById('msg').textContent = n < 3 ? n + ' of 3' : 'Nice!';
    if (n === 3) parent.postMessage({wydo: 'done'}, '*'); // tells the lesson it's finished
  };
</script>`;

/** Teacher side: add, edit, reorder and remove blocks. */
export function BlocksEditor({blocks, onChange}: {blocks: Block[]; onChange: (blocks: Block[]) => void}) {
  const set = (id: string, patch: Partial<Block>) => onChange(blocks.map(b => (b.id === id ? ({...b, ...patch} as Block) : b)));
  const move = (i: number, by: number) => {
    const next = [...blocks];
    const [b] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + by)), 0, b);
    onChange(next);
  };
  const add = (type: Block['type']) =>
    onChange([
      ...blocks,
      type === 'quiz'
        ? {id: newId('b'), type, question: '', options: ['', ''], answer: 0, explain: ''}
        : type === 'shift'
          ? {id: newId('b'), type, title: 'Shift and name it', from: 'first position', to: 'fourth position', note: 'D4', say: 'fourth position', tolerance: 30, isCheck: true, isRecording: true}
          : type === 'record'
            ? {id: newId('b'), type, title: 'Send me a recording', prompt: '', isCheck: true}
            : {id: newId('b'), type, title: 'Try it', html: STARTER, height: 240, isCheck: false},
    ]);

  return (
    <VStack gap={4}>
      {blocks.map((b, i) => (
        <Card key={b.id} variant="muted" padding={4}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center">
              <Text type="supporting" weight="semibold" color="accent">{b.type === 'quiz' ? 'Quiz' : b.type === 'shift' ? 'Shift check' : b.type === 'record' ? 'Recording' : 'Interactive code'}</Text>
              <MoreMenu
                label="Block options"
                size="sm"
                alignment="end"
                items={[
                  {label: 'Move up', isDisabled: i === 0, onClick: () => move(i, -1)},
                  {label: 'Move down', isDisabled: i === blocks.length - 1, onClick: () => move(i, 1)},
                  {type: 'divider'},
                  {label: 'Remove', variant: 'destructive', onClick: () => onChange(blocks.filter(x => x.id !== b.id))},
                ]}
              />
            </HStack>
            {b.type === 'quiz' ? (
              <QuizEditor block={b} onChange={patch => set(b.id, patch)} />
            ) : b.type === 'shift' ? (
              <ShiftEditor block={b} onChange={patch => set(b.id, patch)} />
            ) : b.type === 'record' ? (
              <RecordEditor block={b} onChange={patch => set(b.id, patch)} />
            ) : (
              <EmbedEditor block={b} onChange={patch => set(b.id, patch)} />
            )}
          </VStack>
        </Card>
      ))}
      <HStack gap={2} wrap="wrap">
        <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Quiz" onClick={() => add('quiz')} />
        <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Interactive code" onClick={() => add('embed')} />
        <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Shift check" onClick={() => add('shift')} />
        <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Recording" onClick={() => add('record')} />
      </HStack>
    </VStack>
  );
}

function QuizEditor({block, onChange}: {block: QuizBlock; onChange: (patch: Partial<QuizBlock>) => void}) {
  return (
    <VStack gap={3}>
      <TextInput label="Question" value={block.question} onChange={question => onChange({question})} />
      <RadioList label="Answers" description="Pick the right one." value={String(block.answer)} onChange={v => onChange({answer: Number(v)})}>
        {block.options.map((o, i) => (
          <RadioListItem
            key={i}
            value={String(i)}
            aria-label={`Answer ${i + 1} is right`}
            label={
              <HStack gap={2} vAlign="center">
                <StackItem size="fill">
                  <TextInput label={`Answer ${i + 1}`} isLabelHidden placeholder={`Answer ${i + 1}`} value={o} onChange={v => onChange({options: block.options.map((x, j) => (j === i ? v : x))})} />
                </StackItem>
                {block.options.length > 2 && (
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={`Remove answer ${i + 1}`}
                    icon={<Icon icon="close" />}
                    onClick={() => onChange({options: block.options.filter((_, j) => j !== i), answer: block.answer === i ? 0 : block.answer > i ? block.answer - 1 : block.answer})}
                  />
                )}
              </HStack>
            }
          />
        ))}
      </RadioList>
      {block.options.length < 5 && (
        <HStack>
          <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="Answer" onClick={() => onChange({options: [...block.options, '']})} />
        </HStack>
      )}
      <TextInput label="Shown when they get it right (optional)" value={block.explain} onChange={explain => onChange({explain})} />
    </VStack>
  );
}

function EmbedEditor({block, onChange}: {block: EmbedBlock; onChange: (patch: Partial<EmbedBlock>) => void}) {
  return (
    <VStack gap={3}>
      <TextInput label="Title" value={block.title} onChange={title => onChange({title})} />
      <Stack className="wydo-code">
      <TextArea
        label="HTML, CSS and JavaScript"
        description="Runs sealed off from the app. Call parent.postMessage({wydo: 'done'}, '*') when the student finishes."
        value={block.html}
        onChange={html => onChange({html})}
        rows={10}
      />
      </Stack>
      <HStack gap={4} vAlign="end" wrap="wrap">
        <Selector
          label="Height"
          value={String(block.height)}
          onChange={v => v && onChange({height: Number(v)})}
          options={[160, 240, 360, 480, 640].map(h => ({value: String(h), label: `${h} px`}))}
        />
        <Switch label="Must finish to complete the lesson" value={block.isCheck} onChange={isCheck => onChange({isCheck})} />
      </HStack>
      <Text type="supporting" color="secondary">Preview</Text>
      <Embed block={block} onDone={() => undefined} />
    </VStack>
  );
}

function ShiftEditor({block, onChange}: {block: ShiftBlock; onChange: (patch: Partial<ShiftBlock>) => void}) {
  const isNote = midiOf(block.note) != null;
  return (
    <VStack gap={3}>
      <TextInput label="Title" value={block.title} onChange={title => onChange({title})} />
      <HStack gap={3} wrap="wrap">
        <StackItem size="fill">
          <TextInput label="Start in" value={block.from} onChange={from => onChange({from})} placeholder="first position" />
        </StackItem>
        <StackItem size="fill">
          <TextInput label="Shift to" value={block.to} onChange={to => onChange({to})} placeholder="fourth position" />
        </StackItem>
      </HStack>
      <HStack gap={3} wrap="wrap" vAlign="start">
        <StackItem size="fill">
          <TextInput
            label="Note to land on"
            description={isNote ? 'Middle C is C4. Use # or b for sharps and flats.' : 'Write it like D4 or F#3.'}
            value={block.note}
            onChange={note => onChange({note})}
          />
        </StackItem>
        <Selector
          label="How close"
          value={String(block.tolerance)}
          onChange={v => v && onChange({tolerance: Number(v)})}
          options={[
            {value: '15', label: 'Strict (15 cents)'},
            {value: '30', label: 'Normal (30 cents)'},
            {value: '50', label: 'Loose (50 cents)'},
          ]}
        />
      </HStack>
      <TextInput label="They say" description="Any order and number style counts: “position four” matches “fourth position”." value={block.say} onChange={say => onChange({say})} />
      <HStack gap={4} wrap="wrap">
        <Switch label="Record the camera for me to review" value={block.isRecording} onChange={isRecording => onChange({isRecording})} />
        <Switch label="Must pass to complete the lesson" value={block.isCheck} onChange={isCheck => onChange({isCheck})} />
      </HStack>
    </VStack>
  );
}

function RecordEditor({block, onChange}: {block: RecordBlock; onChange: (patch: Partial<RecordBlock>) => void}) {
  return (
    <VStack gap={3}>
      <TextInput label="Title" value={block.title} onChange={title => onChange({title})} />
      <TextArea label="What to record" description="Such as: play bars 1 to 8 at 60 bpm, bow hand in view." value={block.prompt} onChange={prompt => onChange({prompt})} rows={3} />
      <Switch
        label="I must pass it to complete the lesson"
        description="The student films a take and sends it. It lands in Students > Recordings for you to pass or send back."
        value={block.isCheck}
        onChange={isCheck => onChange({isCheck})}
      />
    </VStack>
  );
}
