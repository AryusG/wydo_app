import {useEffect, useRef, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {firstName} from '../data/access';
import {formatDate} from '../data/record';
import {MAX_BYTES, VIDEO_BITS_PER_SECOND, hasPassed, recordingsOf, shareBlockedReason, sharedWithClass, sizeText, statusLabel} from '../data/recordings';
import {useRecordings} from '../data/RecordingsProvider';
import {useStore} from '../data/store';
import type {RecordBlock, Recording, RecordingStatus, Student} from '../data/types';
import {authorName} from './format';

/** Who is doing a lesson, so blocks can send recordings as them. Missing: the admin's own preview. */
export type LessonWho = {student: Student; lessonId: string};

export const statusColor: Record<RecordingStatus, 'default' | 'green' | 'orange'> = {waiting: 'default', passed: 'green', failed: 'orange'};

/** Plays a recording through a link that expires (or this browser's copy in the demo). */
export function RecordingPlayer({rec}: {rec: Recording}) {
  const {linkOf} = useRecordings();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    setUrl(null);
    setError(null);
    linkOf(rec).then(
      u => isCurrent && setUrl(u),
      (e: Error) => isCurrent && setError(e.message),
    );
    return () => {
      isCurrent = false;
    };
  }, [rec, linkOf]);
  if (error) return <Text type="supporting" color="secondary">{error}</Text>;
  if (!url) return <Text type="supporting" color="secondary">Loading the video...</Text>;
  return <video src={url} controls playsInline preload="metadata" className="shift-video" aria-label={rec.title || 'Recording'} />;
}

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
}

/** Film a take with the camera, or pick a video. Hands back the file to send. */
export function RecordingCapture({onReady}: {onReady: (file: Blob | null) => void}) {
  const [state, setState] = useState<'idle' | 'live' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [seconds, setSeconds] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef(0);

  const stopStream = () => {
    window.clearInterval(timer.current);
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
  };
  useEffect(() => stopStream, []);

  const start = async () => {
    setError(null);
    setPicked(null);
    onReady(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user'}, audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        void video.current.play();
      }
      const mimeType = pickMime();
      const r = new MediaRecorder(s, {mimeType, videoBitsPerSecond: VIDEO_BITS_PER_SECOND});
      const chunks: Blob[] = [];
      r.ondataavailable = e => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const blob = new Blob(chunks, {type: (r.mimeType || 'video/webm').split(';')[0]});
        setPreview(URL.createObjectURL(blob));
        setState('done');
        onReady(blob);
      };
      r.start(1000);
      recorder.current = r;
      setSeconds(0);
      const startedAt = Date.now();
      timer.current = window.setInterval(() => {
        const s2 = Math.round((Date.now() - startedAt) / 1000);
        setSeconds(s2);
        // Stop before the file gets too big to send.
        if ((s2 * VIDEO_BITS_PER_SECOND) / 8 > MAX_BYTES * 0.9) stop();
      }, 500);
      setState('live');
    } catch {
      setError('The camera or microphone is blocked. Allow them in the browser, or choose a video instead. In this preview they may be blocked; they work in the app.');
    }
  };
  const stop = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    stopStream();
  };

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <VStack gap={3}>
      <video ref={video} muted playsInline className="shift-video" aria-label="Your camera" hidden={state !== 'live'} />
      {state === 'done' && preview && <video src={preview} controls playsInline className="shift-video" aria-label="Your take" />}
      {error && <Text type="supporting" color="secondary">{error}</Text>}
      <HStack gap={2} wrap="wrap" vAlign="center">
        {state === 'live' ? (
          <>
            <Button variant="primary" label="Stop recording" onClick={stop} />
            <Text type="supporting" color="secondary">Recording {mmss}</Text>
          </>
        ) : (
          <Button variant={state === 'done' ? 'secondary' : 'primary'} label={state === 'done' ? 'Record again' : 'Start recording'} onClick={() => void start()} />
        )}
      </HStack>
      {state !== 'live' && (
        <FileInput
          label="Or choose a video"
          accept="video/*,audio/*"
          maxSize={MAX_BYTES}
          description={`Up to ${sizeText(MAX_BYTES)}. Phone videos get big fast, so keep it short.`}
          value={picked}
          onChange={f => {
            const file = Array.isArray(f) ? (f[0] ?? null) : f;
            setPicked(file);
            if (file) {
              setPreview(null);
              setState('idle');
            }
            onReady(file);
          }}
        />
      )}
    </VStack>
  );
}

/** One recording with its status and the teacher's note. */
function RecordingRow({rec, student, isOpen, onToggle}: {rec: Recording; student: Student; isOpen: boolean; onToggle: () => void}) {
  const {setShared, remove} = useRecordings();
  const [error, setError] = useState<string | null>(null);
  const blocked = shareBlockedReason(rec, student);
  return (
    <VStack gap={3}>
      <Item
        label={rec.title || 'Recording'}
        description={`${formatDate(rec.createdAt)} · ${sizeText(rec.sizeBytes)}`}
        endContent={<Token size="sm" label={statusLabel[rec.status]} color={statusColor[rec.status]} />}
        onClick={onToggle}
      />
      {isOpen && (
        <VStack gap={3} paddingInlineStart={3}>
          <RecordingPlayer rec={rec} />
          {rec.adminNote && (
            <VStack gap={1}>
              <Text type="supporting" weight="semibold">From your teacher</Text>
              <Text>{rec.adminNote}</Text>
            </VStack>
          )}
          {rec.status === 'passed' && (
            <Switch
              label="Share with my class"
              description={blocked ?? 'Only your class sees it. Never the whole school.'}
              value={rec.isSharedWithClass}
              isDisabled={blocked != null}
              onChange={on => void setShared(rec.id, on).catch((e: Error) => setError(e.message))}
            />
          )}
          {rec.status === 'waiting' && (
            <HStack>
              <Button size="sm" variant="ghost" label="Take it back" onClick={() => void remove(rec.id).catch((e: Error) => setError(e.message))} />
            </HStack>
          )}
          {error && <Text type="supporting" color="secondary">{error}</Text>}
        </VStack>
      )}
    </VStack>
  );
}

/** The student's own recordings, newest first. Private unless they share a passed one with their class. */
export function MyRecordings({student, blockId, emptyText}: {student: Student; blockId?: string; emptyText?: string}) {
  const {list} = useRecordings();
  const mine = recordingsOf(list, student.id, blockId);
  const [openId, setOpenId] = useState<string | null>(null);
  if (mine.length === 0) return emptyText ? <Text color="secondary">{emptyText}</Text> : null;
  return (
    <List edge="flush">
      {mine.map(r => (
        <RecordingRow key={r.id} rec={r} student={student} isOpen={openId === r.id} onToggle={() => setOpenId(openId === r.id ? null : r.id)} />
      ))}
    </List>
  );
}

/** Classmates' passed takes they chose to share. */
export function ClassTakes({student, blockId}: {student: Student; blockId?: string}) {
  const {data} = useStore();
  const {list} = useRecordings();
  const takes = sharedWithClass(data, list, student, blockId);
  const [openId, setOpenId] = useState<string | null>(null);
  if (takes.length === 0) return null;
  return (
    <VStack gap={2}>
      <Text type="supporting" weight="semibold" color="secondary">Passed takes from your class</Text>
      <List edge="flush">
        {takes.map(r => (
          <VStack key={r.id} gap={2}>
            <Item label={firstName(authorName(data, r.studentId))} description={formatDate(r.reviewedAt ?? r.createdAt)} onClick={() => setOpenId(openId === r.id ? null : r.id)} />
            {openId === r.id && <RecordingPlayer rec={r} />}
          </VStack>
        ))}
      </List>
    </VStack>
  );
}

/** The send button, for any block that made a recording. */
export function SendRecording({who, blockId, title, file, onSent}: {who?: LessonWho; blockId: string; title: string; file: Blob | null; onSent?: (rec: Recording) => void}) {
  const {send, isLive} = useRecordings();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  useEffect(() => setSentId(null), [file]);
  if (!who) return <Text type="supporting" color="secondary">Students send their take to you from here.</Text>;
  if (sentId) return <Text weight="semibold" color="accent">Sent. Your teacher will watch it and mark it.</Text>;
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Button
          variant="primary"
          label={isSending ? 'Sending...' : 'Send to my teacher'}
          isDisabled={!file || isSending}
          onClick={() => {
            if (!file) return;
            setIsSending(true);
            setError(null);
            send({studentId: who.student.id, lessonId: who.lessonId, blockId, title, file}).then(
              rec => {
                setSentId(rec.id);
                setIsSending(false);
                onSent?.(rec);
              },
              (e: Error) => {
                setError(e.message);
                setIsSending(false);
              },
            );
          }}
        />
      </HStack>
      <Text type="supporting" color="secondary">
        Private: only your teacher sees it.{isLive ? '' : ' In this demo it stays in this browser.'}
      </Text>
      {error && <Text type="supporting" color="secondary">{error}</Text>}
    </VStack>
  );
}

/** The "send a recording" block, as the student sees it. */
export function RecordBlockView({block, who, onPass}: {block: RecordBlock; who?: LessonWho; onPass: () => void}) {
  const {list} = useRecordings();
  const [file, setFile] = useState<Blob | null>(null);
  const [nonce, setNonce] = useState(0);
  const studentId = who?.student.id;
  const isPassed = studentId != null && hasPassed(list, studentId, block.id);
  const mine = studentId ? recordingsOf(list, studentId, block.id) : [];
  const latest = mine[0];
  useEffect(() => {
    if (isPassed) onPass();
  }, [isPassed, onPass]);

  return (
    <Card padding={5} variant="muted">
      <VStack gap={4}>
        <VStack gap={1}>
          <Text type="supporting" weight="semibold" color="accent">{block.isCheck ? 'Recording check' : 'Send a recording'}</Text>
          <Heading level={3}>{block.title || 'Send a recording'}</Heading>
          {block.prompt && <Text color="secondary">{block.prompt}</Text>}
        </VStack>
        {isPassed ? (
          <Banner status="success" title="Passed" description={latest?.status === 'passed' && latest.adminNote ? latest.adminNote : 'Your teacher passed your take.'} />
        ) : latest?.status === 'waiting' ? (
          <Banner status="info" title="Sent" description={block.isCheck ? 'Your teacher will mark it. The lesson finishes once it passes; come back any time.' : 'Your teacher will watch it.'} />
        ) : latest?.status === 'failed' ? (
          <Banner status="warning" title="Not yet" description={latest.adminNote || 'Have another go. If it feels too hard, go deeper into an easier step first.'} />
        ) : null}
        {!isPassed && latest?.status !== 'waiting' && (
          <VStack gap={3}>
            <RecordingCapture key={nonce} onReady={setFile} />
            <SendRecording
              who={who}
              blockId={block.id}
              title={block.title || 'Recording'}
              file={file}
              onSent={() => {
                setFile(null);
                setNonce(n => n + 1);
              }}
            />
          </VStack>
        )}
        {who && mine.length > 0 && (
          <VStack gap={2}>
            <Text type="supporting" weight="semibold" color="secondary">Your takes</Text>
            <MyRecordings student={who.student} blockId={block.id} />
          </VStack>
        )}
        {who && <ClassTakes student={who.student} blockId={block.id} />}
      </VStack>
    </Card>
  );
}
