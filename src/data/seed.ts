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

export const seedData: AppData = {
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
    title: 'Your outcome',
    description: 'The result this whole journey leads to. Write yours in the teacher view, under Stages.',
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
      title: 'First course',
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
                  html: '<style>body{font-family:system-ui,sans-serif;margin:0;padding:24px;text-align:center}button{font:inherit;padding:12px 20px;border-radius:999px;border:none;background:#351ECA;color:#fff}</style><p id="m">An example of custom code. Tap three times.</p><button id="b">Tap</button><script>let n=0;document.getElementById("b").onclick=()=>{n++;document.getElementById("m").textContent=n<3?n+" of 3":"Nice!";if(n===3)parent.postMessage({wydo:"done"},"*")}</script>',
                },
              ],
            },
          ],
        },
        {id: 'c1f2', title: 'Week 2', lessons: [lesson('c1l3', 3)]},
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
    },
    {
      id: 'u2', name: 'Alex Kim', cohortId: 'k1', courseAccess: 'all', hasCommunity: true,
      joinedAt: now - 150 * day,
      stageIndex: 1, isOnboarded: true, completedLessonIds: ['c1l1', 'c1l2', 'c1l3', 'c2l1'], justUnlockedStageIndex: null,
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
      look: {hat: 'bow', color: 'rose', hair: 'pigtails'},
    },
    {
      id: 'u5', name: 'Leo Ng', cohortId: 'k2', courseAccess: 'all', hasCommunity: true,
      referredBy: 'u2',
      joinedAt: now - 90 * day,
      stageIndex: 0, isOnboarded: true, completedLessonIds: ['c1l1', 'c1l2'], justUnlockedStageIndex: null,
      look: {hat: 'bandana', color: 'green', hair: 'none'},
    },
    {
      id: 'u6', name: 'Ava Ross', cohortId: 'k2', courseAccess: 'all', hasCommunity: true,
      referredBy: 'u2',
      joinedAt: now - 40 * day,
      stageIndex: 0, isOnboarded: true, completedLessonIds: [], justUnlockedStageIndex: null,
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
  },
  spaces: [
    {id: 'sp1', name: 'Announcements', description: 'News from your teacher.', cohortId: null},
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
