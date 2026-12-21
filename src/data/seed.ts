import type {AppData, Lesson} from './types';

/**
 * Placeholder content only. Titles are deliberately generic so the teacher
 * replaces them with their own courses; no curriculum is written here.
 */
const lesson = (id: string, n: number, withVideo = true): Lesson => ({
  id,
  title: `Lesson ${n}`,
  videoUrl: '',
  body: withVideo
    ? '<p>Write what this lesson is about. Tap the pencil to edit it right here.</p>'
    : '<h2>A written lesson</h2><p>Lessons can be just text and pictures.</p><ul><li>Use headings</li><li>Lists</li><li>Quotes and pictures</li></ul>',
});

const subTopic = (id: string, n: string): Lesson => ({
  id,
  title: `Sub-topic ${n}`,
  videoUrl: '',
  body: '<p>A smaller, easier step for students who get stuck.</p>',
});

/** Example interactive check: count-in, drum metronome, tap a bar of quarters and eighths in time. */
const RHYTHM_GAME = "<style>\n*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;color:#151030;text-align:center;user-select:none;-webkit-user-select:none}\n.wrap{padding:16px;outline:none}\nh3{margin:0 0 4px;font-size:17px}p{margin:0;color:#5b5675;font-size:14px}\nsvg{width:100%;max-width:420px;display:block;margin:12px auto 8px}\n.big{font-size:40px;font-weight:700;color:#0E0A24;height:48px;line-height:48px}\nbutton{font:inherit;font-weight:600;padding:12px 22px;border-radius:999px;border:none;background:#0E0A24;color:#fff;cursor:pointer}\n#tap{display:none;width:100%;max-width:420px;padding:18px;font-size:17px}\n#tap:active{transform:translateY(2px)}\n.hit{fill:#1E9E5A}.miss{fill:#E5484D}\n</style>\n<div class=\"wrap\" id=\"root\" tabindex=\"0\">\n  <p id=\"msg\">Two quarter notes, then two eighths. Press <b>space</b> (or tap) on each note.</p>\n  <svg viewBox=\"0 0 400 130\" aria-label=\"One bar: quarter, quarter, two eighths, quarter rest\">\n    <line x1=\"30\" y1=\"80\" x2=\"380\" y2=\"80\" stroke=\"#cfcbe0\" stroke-width=\"2\"/>\n    <line x1=\"30\" y1=\"55\" x2=\"30\" y2=\"105\" stroke=\"#cfcbe0\" stroke-width=\"3\"/>\n    <line x1=\"380\" y1=\"55\" x2=\"380\" y2=\"105\" stroke=\"#cfcbe0\" stroke-width=\"3\"/>\n    <g id=\"notes\" fill=\"#151030\">\n      <g data-i=\"0\"><ellipse cx=\"70\" cy=\"80\" rx=\"10\" ry=\"7.5\" transform=\"rotate(-20 70 80)\"/><rect x=\"77.5\" y=\"32\" width=\"3\" height=\"46\"/></g>\n      <g data-i=\"1\"><ellipse cx=\"150\" cy=\"80\" rx=\"10\" ry=\"7.5\" transform=\"rotate(-20 150 80)\"/><rect x=\"157.5\" y=\"32\" width=\"3\" height=\"46\"/></g>\n      <g data-i=\"2\"><ellipse cx=\"230\" cy=\"80\" rx=\"10\" ry=\"7.5\" transform=\"rotate(-20 230 80)\"/><rect x=\"237.5\" y=\"32\" width=\"3\" height=\"46\"/></g>\n      <g data-i=\"3\"><ellipse cx=\"270\" cy=\"80\" rx=\"10\" ry=\"7.5\" transform=\"rotate(-20 270 80)\"/><rect x=\"277.5\" y=\"32\" width=\"3\" height=\"46\"/></g>\n    </g>\n    <rect x=\"237.5\" y=\"32\" width=\"43\" height=\"7\" fill=\"#151030\"/>\n    <path d=\"M314 58 l10 10 -8 8 10 12 q-14 -6 -8 8\" fill=\"none\" stroke=\"#151030\" stroke-width=\"3.5\" stroke-linejoin=\"round\"/>\n    <line id=\"head\" x1=\"40\" y1=\"25\" x2=\"40\" y2=\"112\" stroke=\"#0E0A24\" stroke-width=\"3\" stroke-linecap=\"round\" opacity=\"0\"/>\n  </svg>\n  <div class=\"big\" id=\"count\"></div>\n  <button id=\"go\">Start</button>\n  <button id=\"tap\">Tap</button>\n</div>\n<script>\nconst BPM=80, B=60/BPM, NOTES=[0,1,2,2.5], WIN=0.16;\nconst X=b=>70+b*80; // beat to x\nlet ctx, barStart=0, state='idle', hits=[], raf;\nconst $=id=>document.getElementById(id);\nconst noteEls=[...document.querySelectorAll('#notes g')];\nfunction noise(dur){const n=ctx.createBuffer(1,ctx.sampleRate*dur,ctx.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ctx.createBufferSource();s.buffer=n;return s}\nfunction env(node,t,peak,dur){const g=ctx.createGain();g.gain.setValueAtTime(peak,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);node.connect(g);g.connect(ctx.destination);return g}\nfunction kick(t){const o=ctx.createOscillator();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(45,t+0.15);env(o,t,0.9,0.25);o.start(t);o.stop(t+0.3)}\nfunction snare(t){const s=noise(0.2),f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=1200;s.connect(f);env(f,t,0.45,0.15);s.start(t)}\nfunction hat(t){const s=noise(0.05),f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=7000;s.connect(f);env(f,t,0.18,0.04);s.start(t)}\nfunction click(t,hi){const o=ctx.createOscillator();o.frequency.value=hi?1500:1000;env(o,t,0.4,0.06);o.start(t);o.stop(t+0.08)}\nfunction start(){\n  ctx=ctx||new (window.AudioContext||window.webkitAudioContext)(); ctx.resume();\n  hits=[false,false,false,false]; noteEls.forEach(g=>g.removeAttribute('class'));\n  const t0=ctx.currentTime+0.25; barStart=t0+4*B;\n  for(let i=0;i<4;i++) click(t0+i*B,i===0);\n  for(let i=0;i<8;i++){const t=barStart+i*B/2; hat(t); if(i%2===0){(i/2)%2===0?kick(t):snare(t)}}\n  state='play'; $('go').style.display='none'; $('tap').style.display='inline-block'; $('msg').textContent='Listen to the count-in, then tap on each note.';\n  $('root').focus(); loop();\n}\nfunction loop(){\n  const now=ctx.currentTime;\n  if(now<barStart){const n=Math.floor((now-(barStart-4*B))/B)+1;$('count').textContent=n>=1?n:'';$('head').setAttribute('opacity','0')}\n  else{$('count').textContent='';const b=(now-barStart)/B;const x=Math.min(X(b),380);$('head').setAttribute('x1',x);$('head').setAttribute('x2',x);$('head').setAttribute('opacity','1')}\n  if(now>barStart+4*B+0.1) return finish();\n  raf=requestAnimationFrame(loop);\n}\nfunction press(){\n  if(state!=='play'||!ctx)return;\n  const t=ctx.currentTime;let best=-1,bd=9;\n  NOTES.forEach((b,i)=>{const d=Math.abs(t-(barStart+b*B));if(!hits[i]&&d<bd){bd=d;best=i}});\n  if(best>=0&&bd<=WIN){hits[best]=true;noteEls[best].setAttribute('class','hit')}\n}\nfunction finish(){\n  state='done';$('head').setAttribute('opacity','0');$('tap').style.display='none';$('go').style.display='inline-block';\n  noteEls.forEach((g,i)=>g.setAttribute('class',hits[i]?'hit':'miss'));\n  const n=hits.filter(Boolean).length;\n  if(n===4){$('count').textContent='Nailed it!';$('msg').textContent='Every note right on time.';$('go').textContent='Play again';parent.postMessage({wydo:'done'},'*')}\n  else{$('count').textContent=n+' of 4';$('msg').textContent='So close. Feel the count-in, then try again.';$('go').textContent='Try again'}\n}\n$('go').onclick=start;\n$('tap').addEventListener('pointerdown',e=>{e.preventDefault();press()});\ndocument.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)press()}});\n</script>\n";

const hour = 60 * 60 * 1000;
const day = 24 * hour;
const now = Date.now();

/** A call at a given hour, some days from today (local time). */
function at(daysFromNow: number, hourOfDay: number): number {
  const d = new Date(now + daysFromNow * day);
  d.setHours(hourOfDay, 0, 0, 0);
  return d.getTime();
}

/** Made-up but steady activity, so the dashboard has something to show. Same every load. */
function demoActivity(): AppData['activity'] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const people: [string, number, number][] = [
    ['u2', 150, 0.55], ['u3', 120, 0.25], ['u4', 60, 0.6], ['u5', 90, 0.45], ['u6', 40, 0.15], ['u7', 170, 0.5],
  ];
  const out: AppData['activity'] = [];
  for (const [studentId, since, rate] of people) {
    for (let d = since; d >= 1; d--) {
      if (rand() < rate) out.push({studentId, at: now - d * day + rand() * 10 * hour, kind: rand() < 0.4 ? 'lesson' : 'visit'});
    }
  }
  return out;
}

const node = (id: string, title: string, lessonId: string | null, easierIds: string[] = [], note = '', tags: string[] = []): AppData['map']['nodes'][number] => ({id, title, note, lessonId, easierIds, tags});

const goals = ['Play the first line in tune', 'Clean shifts in bars 9 to 16', 'Whole piece at half speed', 'Smooth bow changes', 'Up to 80 bpm', 'Play it for a friend'];
/** Example missions: the first `count` weeks done, for a student who started `daysAgo` days ago. */
function weeksDone(count: number, daysAgo: number) {
  const start = now - daysAgo * day;
  return Array.from({length: count}, (_, i) => ({
    week: i + 1,
    goal: goals[i % goals.length],
    setAt: start + i * 7 * day + hour,
    video: {name: `week-${i + 1}.mp4`, size: 18_000_000, uploadedAt: start + i * 7 * day + 4 * day},
  }));
}

export const seedData: AppData = {
  // Placeholder map for the Tarantella practice run. The admin renames and relinks everything.
  map: {
    rootId: 'goal',
    nodes: [
      node('goal', 'Play Tarantella', null, ['p1', 'p2', 'p3'], 'Play the whole piece from memory, in tempo.'),
      node('p1', 'Part 1 (rename me)', 'c1l1', ['e1', 'e2'], 'One big part of the piece.', ['left']),
      node('p2', 'Part 2 (rename me)', 'c1l3', ['e3'], '', ['right']),
      node('p3', 'Part 3 (rename me)', 'c2l1', ['e2', 'e4'], '', ['rhythm']),
      node('e1', 'Easier concept A', 'c1l1a', ['e5'], '', ['left', 'ear']),
      node('e2', 'Easier concept B', 'c1l1b', [], '', ['right']),
      node('e3', 'Easier concept C', 'c1l1b1', ['e5'], '', ['right', 'body']),
      node('e4', 'Easier concept D', 'c1l2', [], '', ['rhythm', 'reading']),
      node('e5', 'Most basic concept', 'c1l1a1', [], '', ['body']),
    ],
  },
  // Placeholder technique tags. The admin renames, adds and removes them.
  techniqueTags: [
    {id: 'left', label: 'Left hand', color: 'blue'},
    {id: 'right', label: 'Right hand (bow)', color: 'orange'},
    {id: 'body', label: 'Physical set-up', color: 'green'},
    {id: 'rhythm', label: 'Rhythm', color: 'purple'},
    {id: 'ear', label: 'Intonation', color: 'pink'},
    {id: 'reading', label: 'Reading', color: 'teal'},
  ],
  certificates: [
    {id: 'certa1k2', studentId: 'u2', kind: 'stage', stageId: 's1', title: 'Stage 1', note: 'Placeholder. A note from your teacher.', issuedAt: now - 20 * day, issuedBy: 'teacher', isSeen: true},
  ],
  affiliateRate: 0,
  pricing: {
    model: 'free',
    price: null,
    tiers: [
      {id: 'standard', name: 'Standard', price: null, benefits: [], isOn: true},
      {id: 'premium', name: 'Premium', price: null, benefits: [], isOn: true},
      {id: 'vip', name: 'VIP', price: null, benefits: [], isOn: false},
    ],
    hasTrial: false,
    isClosed: false,
    freeMembersTier: 'standard',
  },
  events: [
    {id: 'e1', title: 'Weekly Q&A', kind: 'qa', description: 'Bring one question you are stuck on.', startsAt: at(1, 19), minutes: 60, link: '', cohortId: null},
    {id: 'e2', title: 'Cohort A check-in', kind: 'cohort', description: 'Share your week with your cohort.', startsAt: at(3, 18), minutes: 45, link: '', cohortId: 'k1'},
    {id: 'e3', title: 'Masterclass', kind: 'masterclass', description: 'A deep dive with your teacher.', startsAt: at(6, 10), minutes: 90, link: '', cohortId: null},
    {id: 'e4', title: 'Cohort B check-in', kind: 'cohort', description: 'Share your week with your cohort.', startsAt: at(4, 18), minutes: 45, link: '', cohortId: 'k2'},
    {id: 'e5', title: 'Weekly Q&A', kind: 'qa', description: 'Bring one question you are stuck on.', startsAt: at(8, 19), minutes: 60, link: '', cohortId: null},
    {id: 'e6', title: 'Weekly Q&A', kind: 'qa', description: 'Bring one question you are stuck on.', startsAt: at(-6, 19), minutes: 60, link: '', cohortId: null},
  ],
  activity: demoActivity(),
  outcome: {
    title: 'Play Tarantella',
    description: 'Play the whole piece from memory, in tempo, with a clean shift up the A string. Rewrite this in Admin view, under Map.',
  },
  wins: [
    {id: 'w1', authorId: 'u2', stageId: 's1', body: 'Finally got through Lesson 3 without stopping!', createdAt: now - 70 * hour},
    {id: 'w2', authorId: 'u5', stageId: 's1', body: 'Week 1 felt impossible on Monday. Done by Friday.', createdAt: now - 30 * hour},
    {id: 'w3', authorId: 'u7', stageId: 's2', body: 'Watched my first video back and could hear the difference.', createdAt: now - 12 * hour},
    {id: 'w4', authorId: 'u2', stageId: 's2', body: 'Asked my question in the live session. Glad I did.', createdAt: now - 5 * hour},
    {id: 'w5', authorId: 't1', stageId: 's3', body: 'The last stage is where it all clicked for me.', createdAt: now - 380 * hour},
  ],
  transformations: [
    {id: 't1', name: 'Kai T.', beforeUrl: '', afterUrl: '', note: 'Placeholder. A past student\'s before and after videos go here.', isShown: true, createdAt: now - 400 * hour},
    {id: 't2', name: 'Ruby M.', beforeUrl: '', afterUrl: '', note: 'Placeholder. Twelve weeks apart.', isShown: true, createdAt: now - 300 * hour},
  ],
  courses: [
    {
      id: 'c1',
      title: '12-Week Showpiece Challenge',
      destinationId: 'goal',
      summary: 'Your starter course. Rename it and add your own lessons.',
      folders: [
        {
          id: 'c1f1',
          title: 'Week 1',
          lessons: [
            {
              ...lesson('c1l1', 1),
              blocks: [
                {id: 'b1', type: 'quiz', question: 'Placeholder question: which answer is right?', options: ['This one', 'Not this one', 'Nor this'], answer: 0, explain: 'Swap in your own question in the teacher view.'},
                {id: 'b4', type: 'shift', title: 'Shift and name it (example)', from: 'first position', to: 'fourth position', note: 'D4', say: 'fourth position', tolerance: 30, isCheck: false, isRecording: true},
              ],
              children: [
                {...subTopic('c1l1a', '1.1'), children: [subTopic('c1l1a1', '1.1.1')]},
                {...subTopic('c1l1b', '1.2'), children: [subTopic('c1l1b1', '1.2.1'), {...subTopic('c1l1b2', '1.2.2'), children: [subTopic('c1l1b2a', '1.2.2.1')]}]},
              ],
            },
            {
              ...lesson('c1l2', 2, false),
              blocks: [
                {
                  id: 'b2', type: 'embed', title: 'Try it', height: 220, isCheck: true,
                  html: '<style>body{font-family:system-ui,sans-serif;margin:0;padding:24px;text-align:center}button{font:inherit;padding:12px 20px;border-radius:999px;border:none;background:#0E0A24;color:#fff}</style><p id="m">An example of custom code. Tap three times.</p><button id="b">Tap</button><script>let n=0;document.getElementById("b").onclick=()=>{n++;document.getElementById("m").textContent=n<3?n+" of 3":"Nice!";if(n===3)parent.postMessage({wydo:"done"},"*")}</script>',
                },
              ],
            },
          ],
        },
        {
          id: 'c1f2',
          title: 'Week 2',
          lessons: [
            {
              ...lesson('c1l3', 3),
              body: '<p>An example of an interactive check. A count-in, a drum beat, then tap along to two quarter notes and two eighth notes.</p>',
              blocks: [{id: 'b3', type: 'embed', title: 'Tap the rhythm', height: 340, isCheck: true, html: RHYTHM_GAME}],
            },
          ],
        },
      ],
    },
    {
      id: 'c2',
      title: 'Second course',
      summary: 'Opens once a student passes the first stage.',
      folders: [{id: 'c2f1', title: 'Week 1', lessons: [lesson('c2l1', 1), lesson('c2l2', 2)]}],
    },
    {
      id: 'c3',
      title: 'Third course',
      summary: 'Opens in the last stage.',
      folders: [{id: 'c3f1', title: 'Week 1', lessons: [lesson('c3l1', 1), lesson('c3l2', 2)]}],
    },
  ],
  stages: [
    {id: 's1', title: 'Stage 1', goal: 'Finish the first course.', courseIds: ['c1'], unlocksCommunity: false},
    {id: 's2', title: 'Stage 2', goal: 'Finish the second course and meet your cohort.', courseIds: ['c2'], unlocksCommunity: true},
    {id: 's3', title: 'Stage 3', goal: 'Finish the third course.', courseIds: ['c3'], unlocksCommunity: false},
  ],
  cohorts: [
    {id: 'k1', name: 'Cohort A'},
    {id: 'k2', name: 'Cohort B'},
  ],
  students: [
    {
      id: 'u1', name: 'Sam Lee', cohortId: 'k1', courseAccess: 'all', hasCommunity: true,
      joinedAt: now - 0 * day,
      stageIndex: 0, isOnboarded: false, completedLessonIds: [], justUnlockedStageIndex: null,
      missionsStartAt: now - 1 * hour,
    },
    {
      id: 'u2', name: 'Alex Kim', cohortId: 'k1', courseAccess: 'all', hasCommunity: true,
      joinedAt: now - 150 * day,
      stageIndex: 1, isOnboarded: true, completedLessonIds: ['c1l1', 'c1l2', 'c1l3', 'c2l1'], justUnlockedStageIndex: null,
      missionsStartAt: now - 85 * day, missions: weeksDone(12, 85), guarantee: {continuedAt: now - 70 * day},
      look: {hat: 'beanie', color: 'sky', hair: 'none'},
    },
    {
      id: 'u3', name: 'Jo Park', cohortId: 'k2', courseAccess: ['c2'], hasCommunity: false,
      joinedAt: now - 120 * day,
      stageIndex: 1, isOnboarded: true, completedLessonIds: [], justUnlockedStageIndex: null,
      look: {hat: 'crown', color: 'sun', hair: 'pigtails'},
    },
    {
      id: 'u4', name: 'Mia Chen', cohortId: 'k1', courseAccess: 'all', hasCommunity: true,
      referredBy: 'u7',
      joinedAt: now - 60 * day,
      stageIndex: 0, isOnboarded: true, completedLessonIds: ['c1l1'], justUnlockedStageIndex: null,
      missionsStartAt: now - 9 * day, missions: weeksDone(2, 9),
      look: {hat: 'bow', color: 'rose', hair: 'pigtails'},
    },
    {
      id: 'u5', name: 'Leo Ng', cohortId: 'k2', courseAccess: 'all', hasCommunity: true,
      referredBy: 'u2',
      joinedAt: now - 90 * day,
      stageIndex: 0, isOnboarded: true, completedLessonIds: ['c1l1', 'c1l2'], justUnlockedStageIndex: null,
      missionsStartAt: now - 16 * day, missions: weeksDone(2, 16),
      look: {hat: 'bandana', color: 'green', hair: 'none'},
    },
    {
      id: 'u6', name: 'Ava Ross', cohortId: 'k2', courseAccess: 'all', hasCommunity: true,
      referredBy: 'u2',
      joinedAt: now - 40 * day,
      stageIndex: 0, isOnboarded: true, completedLessonIds: [], justUnlockedStageIndex: null,
      missionsStartAt: now - 15 * day, missions: weeksDone(1, 15),
      look: {hat: 'beanie', color: 'purple', hair: 'pigtails'},
    },
    {
      id: 'u7', name: 'Noah Diaz', cohortId: null, courseAccess: 'all', hasCommunity: true,
      joinedAt: now - 170 * day,
      stageIndex: 1, isOnboarded: true, completedLessonIds: ['c1l1', 'c1l2', 'c1l3'], justUnlockedStageIndex: null,
      look: {hat: 'none', color: 'ink', hair: 'none'},
    },
  ],
  exampleStudent: {
    id: 'example', name: 'Example student', isExample: true, cohortId: 'k1', courseAccess: 'all', hasCommunity: true,
    stageIndex: 0, isOnboarded: false, completedLessonIds: [], justUnlockedStageIndex: null,
      missionsStartAt: now,
  },
  spaces: [
    {id: 'sp1', name: 'Announcements', description: 'News from your teacher.', cohortId: null, isAdminOnly: true},
    {id: 'sp2', name: 'General', description: 'Say hello and share your wins.', cohortId: null},
    {id: 'sp3', name: 'Cohort A', description: 'Just for Cohort A.', cohortId: 'k1'},
    {id: 'sp4', name: 'Cohort B', description: 'Just for Cohort B.', cohortId: 'k2'},
  ],
  posts: [
    {
      id: 'p1', authorId: 'teacher', spaceId: 'sp2', createdAt: now - 26 * hour,
      body: 'Welcome, everyone. Say hello and share one thing you want to get better at.',
      replies: [{id: 'r1', authorId: 'u2', body: 'Hi all! Excited to start.', createdAt: now - 20 * hour}],
    },
    {
      id: 'p2', authorId: 'teacher', spaceId: 'sp3', createdAt: now - 3 * hour,
      body: 'Cohort A: our first live session is this week. Bring one question.',
      replies: [],
    },
    {
      id: 'p3', authorId: 'teacher', spaceId: 'sp1', createdAt: now - 50 * hour,
      body: 'Welcome to the community. Be kind, be brave, and ask the question you think is silly.',
      replies: [],
    },
  ],
};

// Spread each student's finished lessons out since they joined, so transcripts have dates.
for (const s of seedData.students) {
  const since = s.joinedAt ?? now;
  const step = (now - since) / (s.completedLessonIds.length + 1);
  s.completedAt = Object.fromEntries(s.completedLessonIds.map((id, i) => [id, since + step * (i + 1)]));
  if (s.stageIndex > 0) {
    const firstStageLessons = ['c1l1', 'c1l2', 'c1l3'].map(id => s.completedAt?.[id] ?? since + step);
    s.stagePassedAt = {s1: Math.max(...firstStageLessons)};
  }
}
