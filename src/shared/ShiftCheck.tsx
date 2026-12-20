import {useEffect, useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {Look, ShiftBlock} from '../data/types';
import {FrogMirror} from './FrogMirror';

/*
 * A shift check: the student turns on the camera and mic, shifts from one
 * position to another and plays the target note (checked by pitch), then
 * says the name of the position they landed in (checked by speech). The
 * camera records the whole try for the teacher to review.
 */

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS: Record<string, string> = {Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#'};

/** "D4" → its MIDI number (middle C is C4 = 60). Null if it isn't a note name. */
export function midiOf(note: string): number | null {
  const m = note.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/);
  if (!m) return null;
  const letter = m[1].toUpperCase() + m[2];
  const name = FLATS[letter] ?? letter;
  const i = NAMES.indexOf(name);
  return i < 0 ? null : (Number(m[3]) + 1) * 12 + i;
}

const nameOf = (midi: number) => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

/** The pitch in a stretch of sound, by autocorrelation. Null when it's too quiet or unclear. */
export function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (const v of buf) rms += v * v;
  if (Math.sqrt(rms / buf.length) < 0.01) return null;
  const min = Math.floor(sampleRate / 1000); // up to 1000 Hz
  const max = Math.floor(sampleRate / 60); // down to 60 Hz, below a cello's low C
  let best = -1;
  let bestCorr = 0;
  const corr = new Float32Array(max + 2);
  for (let lag = min; lag <= max + 1; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < buf.length; i++) sum += buf[i] * buf[i + lag];
    corr[lag] = sum;
  }
  let energy = 0;
  for (const v of buf) energy += v * v;
  for (let lag = min + 1; lag <= max; lag++) {
    if (corr[lag] > corr[lag - 1] && corr[lag] >= corr[lag + 1] && corr[lag] > bestCorr) {
      bestCorr = corr[lag];
      best = lag;
    }
  }
  if (best < 0 || bestCorr / energy < 0.3) return null;
  // Smooth the peak between samples.
  const a = corr[best - 1], b = corr[best], c = corr[best + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (best + shift);
}

const ORDINALS: Record<string, string> = {
  '1': 'first', '1st': 'first', one: 'first',
  '2': 'second', '2nd': 'second', two: 'second',
  '3': 'third', '3rd': 'third', three: 'third',
  '4': 'fourth', '4th': 'fourth', four: 'fourth', forth: 'fourth',
  '5': 'fifth', '5th': 'fifth', five: 'fifth',
  '6': 'sixth', '6th': 'sixth', six: 'sixth',
  '7': 'seventh', '7th': 'seventh', seven: 'seventh',
  '1/2': 'half', 'half': 'half',
};

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9/\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(w => ORDINALS[w] ?? w);

/** Did they say it? Every word of the answer must be there, in any order ("position four" = "fourth position"). */
export function saidIt(heard: string, answer: string): boolean {
  const got = new Set(words(heard));
  const need = words(answer);
  return need.length > 0 && need.every(w => got.has(w));
}

type Step = 'start' | 'play' | 'say' | 'done';

type Recognition = {lang: string; interimResults: boolean; onresult: ((e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void};

function speechRecognition(): (new () => Recognition) | null {
  const w = window as unknown as {SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition};
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function ShiftCheck({block, look, onPass}: {block: ShiftBlock; look?: Look; onPass: () => void}) {
  const target = midiOf(block.note);
  const [step, setStep] = useState<Step>('start');
  const [error, setError] = useState<string | null>(null);
  const [heardNote, setHeardNote] = useState<{name: string; cents: number} | null>(null);
  const [held, setHeld] = useState(0);
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [recording, setRecording] = useState<string | null>(null);
  const [live, setLive] = useState<MediaStream | null>(null);
  const needsCamera = block.isRecording || block.isMirror === true;
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const raf = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const HOLD_MS = 600;

  const stopAll = () => {
    cancelAnimationFrame(raf.current);
    if (recorder.current?.state === 'recording') recorder.current.stop();
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
    setLive(null);
    void audio.current?.close();
    audio.current = null;
  };
  useEffect(() => stopAll, []);

  const start = async () => {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({video: needsCamera ? {facingMode: 'user'} : false, audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
      stream.current = s;
      setLive(s);
      if (video.current && block.isRecording && !block.isMirror) {
        video.current.srcObject = s;
        void video.current.play();
      }
      if (block.isRecording && typeof MediaRecorder !== 'undefined') {
        chunks.current = [];
        const r = new MediaRecorder(s);
        r.ondataavailable = e => e.data.size && chunks.current.push(e.data);
        r.onstop = () => setRecording(URL.createObjectURL(new Blob(chunks.current, {type: r.mimeType})));
        r.start();
        recorder.current = r;
      }
      listenForPitch(s);
      setStep('play');
    } catch {
      setError('The camera or microphone is blocked. Allow them in the browser and try again. In this preview they may be blocked; they work in the app.');
    }
  };

  const listenForPitch = (s: MediaStream) => {
    const ctx = new AudioContext();
    audio.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    ctx.createMediaStreamSource(s).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let since: number | null = null;
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      if (f && target != null) {
        const midi = 69 + 12 * Math.log2(f / 440);
        const near = Math.round(midi);
        setHeardNote({name: nameOf(near), cents: Math.round((midi - target) * 100)});
        const isIn = Math.abs(midi - target) * 100 <= block.tolerance;
        const now = performance.now();
        if (isIn) {
          since ??= now;
          setHeld(Math.min(1, (now - since) / HOLD_MS));
          if (now - since >= HOLD_MS) {
            setStep('say');
            return;
          }
        } else {
          since = null;
          setHeld(0);
        }
      } else {
        since = null;
        setHeld(0);
        setHeardNote(null);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const finish = () => {
    stopAll();
    setStep('done');
    onPass();
  };

  const check = (text: string) => {
    setHeard(text);
    if (saidIt(text, block.say)) finish();
  };

  const listen = () => {
    const Rec = speechRecognition();
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = 'en-GB';
    rec.interimResults = true;
    rec.onresult = e => {
      const text = Array.from(e.results).map(r => r[0].transcript).join(' ');
      check(text);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    setIsListening(true);
    setHeard('');
    rec.start();
  };

  const canHear = speechRecognition() != null;
  const tuning = heardNote == null ? null : Math.abs(heardNote.cents) <= block.tolerance ? 'In tune' : heardNote.cents > 0 ? 'A little sharp' : 'A little flat';

  return (
    <Card padding={5} variant="muted">
      <VStack gap={4}>
        <VStack gap={1}>
          <Text type="supporting" weight="semibold" color="accent">Shift check</Text>
          <Heading level={3}>{block.title || 'Shift and name it'}</Heading>
          <Text color="secondary">
            Start in {block.from || 'your starting position'}. Shift to {block.to || 'the new position'} and play {block.note || 'the note'}. Then say which position you're in.
          </Text>
        </VStack>

        {block.isRecording && !block.isMirror && <video ref={video} muted playsInline className="shift-video" aria-label="Your camera" hidden={step === 'start' || step === 'done'} />}
        {block.isMirror && live && (step === 'play' || step === 'say') && <FrogMirror stream={live} look={look} />}

        {step === 'start' && (
          <VStack gap={2}>
            <HStack>
              <Button variant="primary" label={needsCamera ? 'Turn on camera and mic' : 'Turn on the mic'} onClick={() => void start()} />
            </HStack>
            {block.isRecording && <Text type="supporting" color="secondary">Your try is recorded so your teacher can watch it. Only your teacher sees it.</Text>}
            {error && <Text type="supporting">{error}</Text>}
          </VStack>
        )}

        {step === 'play' && (
          <VStack gap={2}>
            <Text weight="semibold">1. Shift and play {block.note}</Text>
            <HStack gap={3} vAlign="center">
              <Heading level={2}>{heardNote?.name ?? '…'}</Heading>
              <Text color="secondary">{tuning ?? 'Listening. Play and hold the note.'}</Text>
            </HStack>
            <ProgressBar label="Holding the note" isLabelHidden value={held * 100} />
          </VStack>
        )}

        {step === 'say' && (
          <VStack gap={3}>
            <Text weight="semibold">2. Say which position you're in</Text>
            {canHear ? (
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Button variant="primary" label={isListening ? 'Listening…' : 'Say it'} isDisabled={isListening} onClick={listen} />
                {heard && <Text color="secondary">Heard: “{heard}”{!isListening && !saidIt(heard, block.say) ? '. Not quite, try again.' : ''}</Text>}
              </HStack>
            ) : (
              <Text type="supporting" color="secondary">This browser can't listen for words, so type it instead.</Text>
            )}
            <HStack gap={2} vAlign="end">
              <StackItem size="fill">
                <TextInput label="Or type it" value={typed} onChange={setTyped} placeholder="Such as fourth position" onKeyDown={e => e.key === 'Enter' && check(typed)} />
              </StackItem>
              <Button label="Check" isDisabled={!typed.trim()} onClick={() => check(typed)} />
            </HStack>
          </VStack>
        )}

        {step === 'done' && (
          <VStack gap={2}>
            <Text weight="semibold" color="accent">Nailed it: {block.note} in tune, and {block.say}.</Text>
            {recording && (
              <VStack gap={1}>
                <video src={recording} controls playsInline className="shift-video" aria-label="Your recording" />
                <Text type="supporting" color="secondary">Your recording for your teacher. In this demo it stays on this device.</Text>
              </VStack>
            )}
          </VStack>
        )}

        {step !== 'start' && step !== 'done' && (
          <HStack>
            <Button
              variant="ghost"
              size="sm"
              label="Stop"
              onClick={() => {
                stopAll();
                setStep('start');
                setHeld(0);
                setHeardNote(null);
              }}
            />
          </HStack>
        )}
      </VStack>
    </Card>
  );
}
