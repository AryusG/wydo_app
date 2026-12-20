import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import type {Mood} from '../guide/Nova';
import '../guide/motion.css';
import {Logo} from '../shared/Logo';
import {detectPitch} from '../shared/ShiftCheck';
import {challenge} from './config';
import {LETTERS, letterHeard, makeRound, midiToNatural, parseNote, type Letter} from './notes';
import {Staff} from './Staff';
import './challenge.css';

/*
 * The sign-up challenge: a public page, no login. The student names notes on
 * the staff out loud (or plays them), one at a time against a timer. Every
 * note must be right to pass. The frog guide cheers them on.
 */

type Mode = 'say' | 'play' | 'tap';
type Phase = 'intro' | 'countdown' | 'playing' | 'result';
type Answer = {note: string; given: string | null; isRight: boolean};

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: {resultIndex: number; results: ArrayLike<ArrayLike<{transcript: string}> & {isFinal: boolean}>}) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function speechRecognition(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition};
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const FEEDBACK_MS = 700;
const HOLD_MS = 300;

const lines = {
  intro: `${challenge.count} notes. ${challenge.secondsPerNote} seconds each. Name every one to pass. No pressure. Okay, a little pressure.`,
  ready: 'Eyes on the staff. Here we go.',
  right: ['Yes!', 'Nailed it.', 'Easy for you.', 'Keep going!', "You're on fire.", 'Sharp eyes.'],
  wrong: ['Ooh, not that one.', 'Close, but no.', "That one's sneaky."],
  timeUp: "Time's up on that one.",
  pass: "Every single one. That's a pass. I knew you had it.",
  fail: (n: number) => `${n} of ${challenge.count}. You need all ${challenge.count}. Have another go, you're closer than you think.`,
};

export function ChallengePage({onExit}: {onExit?: () => void}) {
  const [mode, setMode] = useState<Mode>(speechRecognition() ? 'say' : 'play');
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [count, setCount] = useState(3);
  const [timeLeft, setTimeLeft] = useState(1);
  const [feedback, setFeedback] = useState<Answer | null>(null);
  const [heard, setHeard] = useState('');
  const [micError, setMicError] = useState<string | null>(null);

  // Refs, so the mic callbacks always see the current note.
  const live = useRef({round: [] as string[], index: 0, isLocked: true, phase: 'intro' as Phase});
  const recognition = useRef<Recognition | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const stopMic = () => {
    cancelAnimationFrame(raf.current);
    const rec = recognition.current;
    recognition.current = null;
    rec?.stop();
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
    void audio.current?.close();
    audio.current = null;
  };

  const stopAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopMic();
  };
  useEffect(() => stopAll, []);

  /** Mark the current note with what the student gave. */
  const answer = (given: string | null) => {
    const l = live.current;
    if (l.isLocked || l.phase !== 'playing') return;
    l.isLocked = true;
    const note = l.round[l.index];
    const target = parseNote(note);
    // Saying or tapping names the letter; playing must hit the exact note.
    const isRight = given != null && (mode === 'play' ? given === note : given === target?.letter);
    const a = {note, given, isRight};
    setAnswers(prev => [...prev, a]);
    setFeedback(a);
    later(() => {
      setFeedback(null);
      setHeard('');
      if (l.index + 1 >= l.round.length) {
        l.phase = 'result';
        stopMic();
        setPhase('result');
        return;
      }
      l.index += 1;
      setIndex(l.index);
      setTimeLeft(1);
      l.isLocked = false;
    }, FEEDBACK_MS);
  };
  const answerRef = useRef(answer);
  useLayoutEffect(() => {
    answerRef.current = answer;
  });

  // The per-note timer.
  useEffect(() => {
    if (phase !== 'playing' || feedback) return;
    const startedAt = performance.now();
    const id = window.setInterval(() => {
      const left = 1 - (performance.now() - startedAt) / (challenge.secondsPerNote * 1000);
      setTimeLeft(Math.max(0, left));
      if (left <= 0) {
        window.clearInterval(id);
        answerRef.current(null);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [phase, index, feedback]);

  // Tap mode: the A to G keys work too.
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'tap') return;
    const onKey = (e: KeyboardEvent) => {
      const l = e.key.toUpperCase();
      if ((LETTERS as readonly string[]).includes(l)) answerRef.current(l);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, mode]);

  const listenForWords = () => {
    const Rec = speechRecognition();
    if (!Rec) throw new Error('no speech');
    const rec = new Rec();
    rec.lang = 'en-GB';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = e => {
      const result = e.results[e.results.length - 1];
      const text = result[0].transcript;
      setHeard(text);
      const letter = letterHeard(text);
      if (letter) {
        answerRef.current(letter);
        // Start fresh for the next note, so this word isn't heard again.
        rec.stop();
      }
    };
    // Blocked mic or no speech service: switch to tapping so the round can go on.
    rec.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      recognition.current = null;
      setMode('tap');
      setMicError("We couldn't listen through your microphone, so tap the letters instead. In this preview the mic may be blocked; it works on the live page.");
    };
    // The browser stops listening after a pause: start again while the round runs.
    rec.onend = () => {
      if (recognition.current === rec && live.current.phase !== 'result') {
        try {
          rec.start();
        } catch {
          /* already starting */
        }
      }
    };
    recognition.current = rec;
    rec.start();
  };

  const listenForPitch = async () => {
    const s = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    stream.current = s;
    const ctx = new AudioContext();
    audio.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    ctx.createMediaStreamSource(s).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let held: {note: string; since: number} | null = null;
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      const note = f ? midiToNatural(Math.round(69 + 12 * Math.log2(f / 440))) : null;
      const now = performance.now();
      if (note && !live.current.isLocked) {
        if (held?.note !== note) held = {note, since: now};
        setHeard(note);
        if (now - held.since >= HOLD_MS) {
          held = null;
          answerRef.current(note);
        }
      } else if (!note) {
        held = null;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const begin = async () => {
    stopAll();
    setMicError(null);
    let using = mode;
    try {
      if (mode === 'say') listenForWords();
      if (mode === 'play') await listenForPitch();
    } catch {
      using = 'tap';
      setMode('tap');
      setMicError("We couldn't use your microphone, so tap the letters instead. In this preview the mic may be blocked; it works on the live page.");
    }
    const notes = makeRound(challenge.pool, challenge.count);
    live.current = {round: notes, index: 0, isLocked: true, phase: 'countdown'};
    setRound(notes);
    setIndex(0);
    setAnswers([]);
    setFeedback(null);
    setHeard('');
    setTimeLeft(1);
    setCount(3);
    setPhase('countdown');
    [2, 1].forEach((n, i) => later(() => setCount(n), (i + 1) * 800));
    later(() => {
      live.current.phase = 'playing';
      live.current.isLocked = false;
      setPhase('playing');
    }, 2400);
    return using;
  };

  const score = answers.filter(a => a.isRight).length;
  const isPass = phase === 'result' && score === round.length;

  const mood: Mood = phase === 'result' ? (isPass ? 'proud' : 'believe') : feedback ? (feedback.isRight ? 'cheer' : 'think') : phase === 'intro' ? 'wave' : 'happy';
  const line =
    phase === 'intro'
      ? lines.intro
      : phase === 'countdown'
        ? lines.ready
        : phase === 'result'
          ? isPass
            ? lines.pass
            : lines.fail(score)
          : feedback
            ? feedback.isRight
              ? lines.right[index % lines.right.length]
              : feedback.given == null
                ? lines.timeUp
                : lines.wrong[index % lines.wrong.length]
            : mode === 'say'
              ? 'Say the note name out loud.'
              : mode === 'play'
                ? 'Play the note on your cello.'
                : 'Tap the note name.';

  return (
    <Stack className="challenge-page" direction="vertical" hAlign="center" paddingInline={4} paddingBlock={6}>
      <Stack width="100%" maxWidth={560} className="challenge-column">
        <VStack gap={6}>
          <HStack hAlign="between" vAlign="center">
            <Logo height={36} />
            {onExit && <Button size="sm" variant="ghost" label="Back to admin" onClick={onExit} />}
          </HStack>

          <Guide line={line} mood={mood} layout={phase === 'result' ? 'stage' : 'side'} size={phase === 'result' ? 140 : undefined} />

          {phase === 'intro' && (
            <VStack gap={5}>
              <VStack gap={2}>
                <Heading level={1}>{challenge.title}</Heading>
                <Text color="secondary">
                  A note appears on the staff. Name it before the timer runs out. Get all {challenge.count} right and you're in.
                </Text>
              </VStack>
              <VStack gap={2}>
                <Text weight="semibold">How do you want to answer?</Text>
                <SegmentedControl label="How to answer" value={mode} onChange={v => setMode(v as Mode)}>
                  <SegmentedControlItem value="say" label="Say it" />
                  <SegmentedControlItem value="play" label="Play it" />
                  <SegmentedControlItem value="tap" label="Tap it" />
                </SegmentedControl>
                <Text type="supporting" color="secondary">
                  {mode === 'say' && 'Say the letter out loud, like "G". We\'ll ask to use your microphone.'}
                  {mode === 'play' && 'Play the exact note on your cello. We\'ll ask to use your microphone.'}
                  {mode === 'tap' && 'Tap the letter, or press A to G on your keyboard.'}
                </Text>
                {mode === 'say' && !speechRecognition() && <Text type="supporting">This browser can't listen for words. Try Chrome or Safari, or pick another way.</Text>}
              </VStack>
              <HStack>
                <Button variant="primary" size="lg" label="Start the challenge" isDisabled={mode === 'say' && !speechRecognition()} onClick={() => void begin()} />
              </HStack>
            </VStack>
          )}

          {phase === 'countdown' && (
            <VStack gap={2} hAlign="center">
              <Text className="challenge-count wydo-pop" key={count}>{count}</Text>
              {micError && <Text type="supporting" color="secondary">{micError}</Text>}
            </VStack>
          )}

          {phase === 'playing' && round[index] && (
            <Card padding={5} elevation="low">
              <VStack gap={4}>
                <HStack hAlign="between" vAlign="center">
                  <Text weight="semibold">Note {index + 1} of {round.length}</Text>
                  <Text type="supporting" color="secondary">{answers.filter(a => a.isRight).length} right</Text>
                </HStack>
                <ProgressBar label="Time left" isLabelHidden value={timeLeft * 100} />
                <Staff key={index} note={round[index]} clef={challenge.clef} state={feedback ? (feedback.isRight ? 'right' : 'wrong') : 'idle'} />
                <VStack gap={1} hAlign="center">
                  {feedback ? (
                    <Heading level={2}>{feedback.isRight ? `${parseNote(feedback.note)?.letter}!` : `It was ${mode === 'play' ? feedback.note : parseNote(feedback.note)?.letter}`}</Heading>
                  ) : (
                    <Text color="secondary">{heard ? `Heard: ${heard}` : mode === 'tap' ? 'Which note is it?' : 'Listening…'}</Text>
                  )}
                </VStack>
                {mode === 'tap' && (
                  <HStack gap={2} hAlign="center" wrap="wrap">
                    {LETTERS.map((l: Letter) => (
                      <Button key={l} label={l} size="lg" isDisabled={feedback != null} onClick={() => answer(l)} />
                    ))}
                  </HStack>
                )}
                {micError && <Text type="supporting" color="secondary">{micError}</Text>}
                {mode !== 'tap' && (
                  <HStack hAlign="center">
                    <Button
                      size="sm"
                      variant="ghost"
                      label="Mic not working? Tap instead"
                      onClick={() => {
                        stopMic();
                        setMode('tap');
                      }}
                    />
                  </HStack>
                )}
              </VStack>
            </Card>
          )}

          {phase === 'result' && (
            <VStack gap={5} hAlign="center">
              {isPass && <Confetti />}
              <VStack gap={1} hAlign="center">
                <Heading level={1}>{isPass ? 'You passed!' : `${score} of ${round.length}`}</Heading>
                <Text color="secondary">{isPass ? 'Every note right. Your place is waiting.' : 'Every note has to be right to pass. Here are the ones that got you.'}</Text>
              </VStack>
              {!isPass && (
                <HStack gap={4} hAlign="center" wrap="wrap">
                  {answers
                    .filter(a => !a.isRight)
                    .map((a, i) => (
                      <VStack key={i} gap={1} hAlign="center">
                        <Staff note={a.note} clef={challenge.clef} isSmall />
                        <Text type="supporting" weight="semibold">{mode === 'play' ? a.note : parseNote(a.note)?.letter}</Text>
                        <Text type="supporting" color="secondary">{a.given == null ? 'Ran out of time' : `You said ${a.given}`}</Text>
                      </VStack>
                    ))}
                </HStack>
              )}
              <HStack gap={2} hAlign="center">
                {isPass && challenge.nextUrl && <Button variant="primary" size="lg" label="Continue" href={challenge.nextUrl} />}
                <Button variant={isPass ? 'secondary' : 'primary'} size="lg" label={isPass ? 'Play again' : 'Try again'} onClick={() => void begin()} />
              </HStack>
            </VStack>
          )}
        </VStack>
      </Stack>
    </Stack>
  );
}
