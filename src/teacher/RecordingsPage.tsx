import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Token} from '@astryxdesign/core/Token';
import {findStudent} from '../data/access';
import {formatDate} from '../data/record';
import {mayShareWithClass, queueOf, sizeText} from '../data/recordings';
import {useRecordings} from '../data/RecordingsProvider';
import {useStore} from '../data/store';
import type {AppData, Recording, RecordingStatus} from '../data/types';
import {RecordingPlayer, statusColor} from '../shared/Recordings';

const tabs: {id: RecordingStatus; label: string}[] = [
  {id: 'waiting', label: 'To mark'},
  {id: 'failed', label: 'Sent back'},
  {id: 'passed', label: 'Passed'},
];
const markedLabel: Record<RecordingStatus, string> = {waiting: 'Waiting', passed: 'Passed', failed: 'Sent back'};

/** Lesson title for a recording, found in the courses. */
function lessonTitle(data: AppData, lessonId: string): string {
  const walk = (list: {id: string; title: string; children?: unknown[]}[]): string | null => {
    for (const l of list) {
      if (l.id === lessonId) return l.title;
      const deeper = walk((l.children ?? []) as typeof list);
      if (deeper) return deeper;
    }
    return null;
  };
  for (const c of data.courses) for (const f of c.folders) {
    const t = walk(f.lessons);
    if (t) return t;
  }
  return '';
}

/**
 * The admin's marking queue. Oldest waiting first, so nobody waits longest.
 * Pass it, or send it back with a note saying what to work on.
 */
export function RecordingsPage({studentId}: {studentId?: string}) {
  const {data} = useStore();
  const {list, isLive} = useRecordings();
  const [tab, setTab] = useState<RecordingStatus>('waiting');
  const [openId, setOpenId] = useState<string | null>(null);
  const scoped = studentId ? list.filter(r => r.studentId === studentId) : list;
  const shown = queueOf(scoped, tab);
  const open = list.find(r => r.id === openId) ?? null;
  const count = (s: RecordingStatus) => scoped.filter(r => r.status === s).length;

  return (
    <VStack gap={5}>
      {!studentId && (
        <VStack gap={1}>
          <Heading level={2}>Recordings</Heading>
          <Text color="secondary">
            Takes students sent you. Private to them and you; a student can share a passed one with their class only.
            {isLive ? '' : ' Demo: these live in this browser.'}
          </Text>
        </VStack>
      )}
      <SegmentedControl label="Show" size="sm" value={tab} onChange={v => setTab(v as RecordingStatus)}>
        {tabs.map(t => (
          <SegmentedControlItem key={t.id} value={t.id} label={`${t.label}${count(t.id) ? ` (${count(t.id)})` : ''}`} />
        ))}
      </SegmentedControl>
      {shown.length === 0 ? (
        <Text color="secondary">{tab === 'waiting' ? 'Nothing to mark. You\'re all caught up.' : 'None yet.'}</Text>
      ) : (
        <List edge="flush">
          {shown.map(r => {
            const who = findStudent(data, r.studentId);
            return (
              <Item
                key={r.id}
                label={studentId ? r.title || 'Recording' : `${who?.name ?? 'A student'} · ${r.title || 'Recording'}`}
                description={[lessonTitle(data, r.lessonId), formatDate(r.createdAt), sizeText(r.sizeBytes)].filter(Boolean).join(' · ')}
                endContent={r.isSharedWithClass ? <Token size="sm" label="Shared with class" /> : undefined}
                onClick={() => setOpenId(r.id)}
              />
            );
          })}
        </List>
      )}
      <MarkDialog rec={open} onClose={() => setOpenId(null)} />
    </VStack>
  );
}

function MarkDialog({rec, onClose}: {rec: Recording | null; onClose: () => void}) {
  const {data} = useStore();
  const {mark} = useRecordings();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  if (rec && rec.id !== lastId) {
    setLastId(rec.id);
    setNote(rec.adminNote);
    setError(null);
  }
  const student = rec ? findStudent(data, rec.studentId) : undefined;

  const doMark = (status: RecordingStatus) => {
    if (!rec) return;
    setBusy(true);
    setError(null);
    mark(rec.id, status, note.trim()).then(
      () => {
        setBusy(false);
        onClose();
      },
      (e: Error) => {
        setBusy(false);
        setError(e.message);
      },
    );
  };

  return (
    <Dialog isOpen={rec != null} onOpenChange={o => !o && onClose()} width={560} padding={5}>
      {rec && (
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center">
            <VStack gap={0.5}>
              <Heading level={2}>{student?.name ?? 'A student'}</Heading>
              <Text type="supporting" color="secondary">{[rec.title, lessonTitle(data, rec.lessonId), formatDate(rec.createdAt)].filter(Boolean).join(' · ')}</Text>
            </VStack>
            <IconButton variant="ghost" label="Close" icon={<Icon icon="close" />} onClick={onClose} />
          </HStack>
          <RecordingPlayer rec={rec} />
          {rec.status !== 'waiting' && (
            <HStack gap={2} vAlign="center">
              <Token size="sm" label={markedLabel[rec.status]} color={statusColor[rec.status]} />
              {rec.reviewedAt && <Text type="supporting" color="secondary">{formatDate(rec.reviewedAt)}</Text>}
            </HStack>
          )}
          <TextArea
            label="Note to the student"
            description="Optional when you pass it. When you send it back, say what to work on, or which easier step to go deeper into."
            value={note}
            onChange={setNote}
            rows={3}
          />
          {student && !mayShareWithClass(student) && (
            <Text type="supporting" color="secondary">Under 18 with no parent consent: they can't share this with their class until a parent says yes (Contact tab).</Text>
          )}
          {error && <Text type="supporting" color="secondary">{error}</Text>}
          <HStack gap={2} hAlign="end" wrap="wrap">
            {rec.status !== 'waiting' && <Button variant="ghost" label="Back to waiting" isDisabled={busy} onClick={() => doMark('waiting')} />}
            <Button label="Send back" isDisabled={busy} onClick={() => doMark('failed')} />
            <Button variant="primary" label="Pass" isDisabled={busy} onClick={() => doMark('passed')} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
