import {useEffect, useRef, useState} from 'react';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Stack';
import {BELLY, INK, Nova, SKIN} from '../guide/Nova';
import type {Look} from '../data/types';
import {BODY, loadPose, type Point} from './pose';

/*
 * The frog mirror: instead of seeing themselves, the student sees their own
 * frog copy their arms, shoulders and head live. The camera picture is only
 * read on the device to find the body; it is never shown or sent.
 */

const VW = 640;
const VH = 480;
type Pose = Point[] | null;

/** Smooth the jitter between frames. */
function ease(prev: Pose, next: Point[]): Point[] {
  if (!prev) return next;
  return next.map((p, i) => ({x: prev[i].x + (p.x - prev[i].x) * 0.5, y: prev[i].y + (p.y - prev[i].y) * 0.5, seen: p.seen}));
}

export function FrogMirror({stream, look}: {stream: MediaStream; look?: Look}) {
  const video = useRef<HTMLVideoElement>(null);
  const [pose, setPose] = useState<Pose>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let raf = 0;
    let isOn = true;
    let last: Pose = null;
    const v = video.current;
    if (!v) return;
    v.srcObject = stream;
    void v.play().catch(() => undefined);
    loadPose()
      .then(model => {
        if (!isOn) return;
        setStatus('ready');
        const tick = () => {
          if (!isOn) return;
          if (v.readyState >= 2) {
            const result = model.detectForVideo(v, performance.now());
            const marks = result.landmarks[0];
            if (marks) {
              last = ease(last, marks.map(m => ({x: 1 - m.x, y: m.y, seen: m.visibility ?? 1})));
              setPose(last);
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      })
      .catch(() => isOn && setStatus('failed'));
    return () => {
      isOn = false;
      cancelAnimationFrame(raf);
    };
  }, [stream]);

  return (
    <VStack gap={1}>
      <video ref={video} muted playsInline hidden aria-hidden="true" />
      <FrogFigure pose={pose} look={look} />
      <Text type="supporting" color="secondary">
        {status === 'loading'
          ? 'Waking up your frog…'
          : status === 'failed'
            ? "Your frog couldn't load here. The check still works without it."
            : pose
              ? 'Your frog copies you. Only the frog is shown, never your camera.'
              : 'Step back so your shoulders and arms are in view.'}
      </Text>
    </VStack>
  );
}

/** The frog drawn in a pose: head, body and arms placed on the tracked points. */
export function FrogFigure({pose, look}: {pose: Pose; look?: Look}) {
  const at = (i: number) => (pose ? {x: pose[i].x * VW, y: pose[i].y * VH, seen: pose[i].seen} : null);
  // Mirrored: the student's left arm is on the left of the screen.
  const ls = at(BODY.leftShoulder), rs = at(BODY.rightShoulder), le = at(BODY.leftElbow), re = at(BODY.rightElbow);
  const lw = at(BODY.leftWrist), rw = at(BODY.rightWrist), lh = at(BODY.leftHip), rh = at(BODY.rightHip);
  const nose = at(BODY.nose), lear = at(BODY.leftEar), rear = at(BODY.rightEar);

  const shoulderW = ls && rs ? Math.hypot(ls.x - rs.x, ls.y - rs.y) : 0;
  const mid = ls && rs ? {x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2} : null;
  const hipMid = lh && rh && lh.seen > 0.3 && rh.seen > 0.3 ? {x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2} : mid ? {x: mid.x, y: mid.y + shoulderW * 1.2} : null;
  const headSize = Math.max(80, shoulderW * 1.5);
  const tilt = lear && rear ? (Math.atan2(rear.y - lear.y, rear.x - lear.x) * 180) / Math.PI : 0;
  const tiltFixed = tilt > 90 ? tilt - 180 : tilt < -90 ? tilt + 180 : tilt;
  const head = nose ?? (mid ? {x: mid.x, y: mid.y - shoulderW * 0.7} : null);

  const arm = (s: typeof ls, e: typeof le, w: typeof lw, key: string) => {
    if (!s || !e || !w || e.seen < 0.3) return null;
    const d = `M${s.x} ${s.y} L${e.x} ${e.y} L${w.x} ${w.y}`;
    const thick = Math.max(14, shoulderW * 0.16);
    return (
      <g key={key}>
        <path d={d} stroke={INK} strokeWidth={thick + 8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} stroke={SKIN} strokeWidth={thick} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {w.seen > 0.3 && <circle cx={w.x} cy={w.y} r={thick * 0.9} fill={SKIN} stroke={INK} strokeWidth={4} />}
      </g>
    );
  };

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="frog-mirror" role="img" aria-label="Your frog, copying how you move">
      {mid && hipMid && (
        <g>
          <ellipse cx={(mid.x + hipMid.x) / 2} cy={(mid.y + hipMid.y) / 2} rx={shoulderW * 0.55} ry={Math.max(40, Math.hypot(mid.x - hipMid.x, mid.y - hipMid.y) * 0.62)} fill={SKIN} stroke={INK} strokeWidth={7} />
          <ellipse cx={(mid.x + hipMid.x) / 2} cy={(mid.y + hipMid.y) / 2 + 8} rx={shoulderW * 0.4} ry={Math.max(26, Math.hypot(mid.x - hipMid.x, mid.y - hipMid.y) * 0.4)} fill={BELLY} />
        </g>
      )}
      {arm(ls, le, lw, 'l')}
      {arm(rs, re, rw, 'r')}
      {head && (
        <g transform={`translate(${head.x - headSize / 2} ${head.y - headSize * 0.5}) rotate(${tiltFixed} ${headSize / 2} ${headSize * 0.42})`}>
          <Nova look={look} size={headSize} isHeadOnly isStill />
        </g>
      )}
    </svg>
  );
}
