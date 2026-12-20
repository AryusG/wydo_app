import {useId} from 'react';
import type {Look} from '../data/types';

export type Mood = 'happy' | 'cheer' | 'think' | 'believe' | 'wave' | 'proud';

type Props = {
  mood?: Mood;
  /** Rendered width in px. */
  size?: number;
  /** Hat, colour and hair. Leave out for the guide's own look. */
  look?: Look;
  /** Just the head, for avatars. */
  isHeadOnly?: boolean;
  /** No idle motion, for lists of many characters. */
  isStill?: boolean;
};

/** The guide's own look, from Verdy's cover drawing. */
export const guideLook: Look = {hat: 'bandana', color: 'ink', hair: 'pigtails'};

export const lookColors: Record<Look['color'], string> = {
  ink: '#3a3a3a',
  purple: '#351ECA',
  rose: '#E5484D',
  green: '#2F9E5B',
  sky: '#2E8FE0',
  sun: '#F2B320',
};

/** The bottom edge every hat shares, so it sits along the tops of the eye bumps. */
const BRIM = 'Q168 60 136 58 Q112 58 100 72 Q90 54 66 54 Q40 56 22 100 Z';

function Hat({look}: {look: Look}) {
  const fill = lookColors[look.color];
  const line = {stroke: INK, strokeWidth: 5, strokeLinejoin: 'round' as const};
  switch (look.hat) {
    case 'bandana':
      return (
        <>
          <path d={`M22 100 Q28 40 106 2 Q170 20 184 92 ${BRIM}`} fill={fill} {...line} />
          <ellipse cx="108" cy="34" rx="14" ry="18" fill="#fff" opacity="0.3" />
          <g className="nova-star" stroke="#fff" strokeWidth="3.5" strokeLinecap="round">
            <path d="M101 28 L119 40" />
            <path d="M119 28 L101 40" />
          </g>
        </>
      );
    case 'beanie':
      return (
        <>
          <path d={`M22 100 Q20 22 102 18 Q184 22 184 92 ${BRIM}`} fill={fill} {...line} />
          <path d="M50 46 Q102 30 156 48" stroke="#fff" strokeWidth="3" opacity="0.45" fill="none" strokeLinecap="round" />
          <circle className="nova-star" cx="102" cy="16" r="11" fill="#fff" {...line} />
        </>
      );
    case 'crown':
      return (
        <g className="nova-star">
          <path d="M70 58 L66 22 L86 40 L102 12 L118 40 L138 22 L134 60 Q102 50 70 58 Z" fill={fill} {...line} />
          <circle cx="102" cy="12" r="5" fill="#fff" stroke={INK} strokeWidth="3" />
        </g>
      );
    case 'bow':
      return (
        <g className="nova-star" transform="rotate(-14 62 44)">
          <path d="M62 44 L32 26 L34 62 Z" fill={fill} {...line} />
          <path d="M62 44 L92 26 L90 62 Z" fill={fill} {...line} />
          <circle cx="62" cy="44" r="9" fill={fill} {...line} />
        </g>
      );
    case 'none':
      return null;
  }
}

export const INK = '#111111';
/** Frog greens: skin, its darker spots, and the pale belly. */
export const SKIN = '#A6DB86';
const SPOT = '#7DBF5E';
export const BELLY = '#E8F6DC';
const W = 7; // ink line weight

/**
 * The WYDO guide, redrawn from Verdy's own cover character: a round, frog-like
 * face with eyes on two bumps, a pirate bandana with crossed bones, little
 * pigtails, rosy cheeks and a huge open grin. Hand-drawn black ink on white.
 * Each mood changes the eyes, mouth and arms, and its own motion.
 */
export function Nova({mood = 'happy', size = 120, look = guideLook, isHeadOnly = false, isStill = false}: Props) {
  const blushId = useId().replace(/:/g, '');
  const gaze = mood === 'think' ? {x: 3, y: -3} : {x: 0, y: 0};
  const armsUp = mood === 'cheer';
  const waving = mood === 'wave';

  // The head outline is drawn twice: thick ink underneath, white on top, so the bumps merge into one shape.
  const head = (
    <>
      <ellipse cx="102" cy="112" rx="80" ry="48" />
      <circle cx="62" cy="72" r="30" />
      <circle cx="142" cy="74" r="30" />
    </>
  );

  const mouth = (() => {
    switch (mood) {
      case 'cheer':
      case 'happy':
      case 'wave':
        return (
          <>
            <path d="M60 116 Q100 108 146 112 Q140 158 102 160 Q64 158 60 116 Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M80 149 Q102 138 124 149 Q114 158 102 158 Q88 158 80 149 Z" fill="#7a7a7a" />
          </>
        );
      case 'think':
        return <ellipse cx="104" cy="134" rx="9" ry="11" fill={INK} />;
      case 'believe':
        return <path d="M72 126 Q102 148 132 124" stroke={INK} strokeWidth={W - 1} fill="none" strokeLinecap="round" />;
      case 'proud':
        return (
          <>
            <path d="M72 122 Q102 150 132 120 Q102 132 72 122 Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          </>
        );
    }
  })();

  const eyes =
    mood === 'proud' ? (
      <>
        <path d="M48 82 Q58 72 68 82" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M136 84 Q146 74 156 84" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <g transform={`translate(${gaze.x} ${gaze.y})`}>
        <circle cx="58" cy="80" r="14" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle cx="146" cy="82" r="14" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle cx="59" cy="81" r="7.5" fill={INK} />
        <circle cx="145" cy="83" r="7.5" fill={INK} />
        <circle cx="62" cy="78" r="2.4" fill="#fff" />
        <circle cx="148" cy="80" r="2.4" fill="#fff" />
        {mood === 'believe' && (
          <>
            <path d="M44 62 L68 66" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <path d="M136 68 L160 64" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          </>
        )}
      </g>
    );

  const leftArm = armsUp ? 'M76 182 L52 150 L46 132' : 'M76 186 L46 196 L40 214';
  const rightArm = armsUp || waving ? 'M124 182 L150 150 L156 132' : 'M124 186 L154 196 L160 214';

  return (
    <svg
      viewBox={isHeadOnly ? '0 0 200 168' : '0 0 200 260'}
      width={size}
      height={size * (isHeadOnly ? 0.84 : 1.3)}
      role="img"
      aria-label={look === guideLook ? 'Your guide' : 'Character'}
      className={isStill ? 'nova-still' : `nova nova-${mood}`}
    >
      <defs>
        <filter id={blushId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {!isHeadOnly && <ellipse className="nova-shadow" cx="100" cy="252" rx="46" ry="5" fill={INK} opacity="0.1" />}

      <g className="nova-bob">
        {!isHeadOnly && (
          <>
        {/* legs and feet */}
        <path d="M86 226 L84 244" stroke={INK} strokeWidth={W - 2} strokeLinecap="round" />
        <path d="M114 226 L116 244" stroke={INK} strokeWidth={W - 2} strokeLinecap="round" />
        <path d="M66 249 Q70 238 82 240 Q94 238 96 249 Q90 245 87 250 Q83 245 80 250 Q76 245 72 250 Q70 245 66 249 Z" fill={SKIN} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M104 249 Q106 238 118 240 Q130 238 134 249 Q130 245 128 250 Q124 245 120 250 Q117 245 113 250 Q110 245 104 249 Z" fill={SKIN} stroke={INK} strokeWidth="4" strokeLinejoin="round" />

        {/* arms */}
        <g className="nova-arm-left">
          <path d={leftArm} stroke={INK} strokeWidth={W - 2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className={waving ? 'nova-arm-right nova-arm-wave' : 'nova-arm-right'}>
          <path d={rightArm} stroke={INK} strokeWidth={W - 2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* body */}
        <ellipse cx="100" cy="198" rx="38" ry="33" fill={SKIN} stroke={INK} strokeWidth={W} />
        <ellipse cx="100" cy="204" rx="24" ry="20" fill={BELLY} />
          </>
        )}

        {/* pigtails peeking out at the sides */}
        {look.hair === 'pigtails' && (
          <>
            <path d="M32 102 Q6 110 12 144 Q24 126 38 120 Z" fill="#3a3a3a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M172 106 Q196 116 190 148 Q178 130 164 124 Z" fill="#3a3a3a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          </>
        )}

        {/* head: ink, then paper */}
        <g fill={INK} stroke={INK} strokeWidth={W * 2}>{head}</g>
        <g fill={SKIN}>{head}</g>
        {/* a few spots on the skin */}
        <g fill={SPOT}>
          <ellipse cx="36" cy="120" rx="6" ry="4.5" />
          <ellipse cx="170" cy="122" rx="5" ry="4" />
          <ellipse cx="46" cy="136" rx="3.5" ry="3" />
        </g>


        {/* hat: the guide's is the pirate bandana with crossed bones */}
        <Hat look={look} />

        {/* eyes */}
        <g className="nova-eyes">{eyes}</g>

        {/* nostrils: two little dots, like a frog's */}
        <ellipse cx="95" cy="101" rx="2" ry="1.6" fill={INK} />
        <ellipse cx="107" cy="101" rx="2" ry="1.6" fill={INK} />

        {/* rosy cheeks */}
        <ellipse cx="52" cy="108" rx="11" ry="6" fill="#FF8A95" opacity="0.5" filter={`url(#${blushId})`} />
        <ellipse cx="152" cy="110" rx="11" ry="6" fill="#FF8A95" opacity="0.5" filter={`url(#${blushId})`} />

        {/* mouth */}
        {mouth}
      </g>
    </svg>
  );
}
