/**
 * WYDO content and student model. Subject-agnostic: nothing here knows about
 * any instrument or syllabus. The teacher fills in every title and video.
 */

export type Lesson = {
  id: string;
  title: string;
  /** mp4/webm link, or a YouTube, Vimeo or Gumlet link. Shown above the text. Empty: no video. */
  videoUrl: string;
  /** The lesson itself, written in place: a small safe subset of HTML (headings, lists, pictures, links). */
  body: string;
  /** Pieces added under the written lesson: quizzes and interactive code. In order. */
  blocks?: Block[];
  /**
   * Sub-topics a struggling student can go deeper into. Each is a lesson in
   * its own right (easier, more focused), and can have its own sub-topics.
   * Students' course lists only ever show the top level.
   */
  children?: Lesson[];
};

/** A multiple-choice question. Getting it right is a check the student must pass to finish the lesson. */
export type QuizBlock = {id: string; type: 'quiz'; question: string; options: string[]; answer: number; explain: string};

/**
 * Custom HTML, CSS and JavaScript, run in a sealed frame. It can tell the
 * lesson the student finished it with parent.postMessage({wydo: 'done'}, '*').
 * When isCheck is on, the lesson waits for that message.
 */
export type EmbedBlock = {id: string; type: 'embed'; title: string; html: string; height: number; isCheck: boolean};

export type Block = QuizBlock | EmbedBlock;

/** A folder groups lessons inside a course, such as one week. */
export type Folder = {
  id: string;
  title: string;
  lessons: Lesson[];
};

export type Course = {
  id: string;
  title: string;
  summary: string;
  folders: Folder[];
};

/**
 * A stage is a gate. Students start in the first stage and only see what the
 * stages they have reached unlock. Finishing every lesson a student can reach
 * in their current stage passes it and opens the next one.
 */
export type Stage = {
  id: string;
  title: string;
  /** One line the student sees about what this stage asks of them. */
  goal: string;
  courseIds: string[];
  unlocksCommunity: boolean;
};

/** How a student's character looks. Same hand-drawn style as the guide. */
export type Look = {
  hat: 'bandana' | 'beanie' | 'bow' | 'crown' | 'none';
  color: 'ink' | 'purple' | 'rose' | 'green' | 'sky' | 'sun';
  hair: 'pigtails' | 'none';
};

export type Cohort = {id: string; name: string};

export type Student = {
  id: string;
  name: string;
  cohortId: string | null;
  /** 'all' follows the stages; a list limits the student to those courses. */
  courseAccess: 'all' | string[];
  /** Turn the community board off for this student, even once a stage unlocks it. */
  hasCommunity: boolean;
  /** Index into stages: the stage the student is working through now. */
  stageIndex: number;
  isOnboarded: boolean;
  /** When they joined (ms). */
  joinedAt?: number;
  /** The student whose invite link brought them in. */
  referredBy?: string;
  /** The character the student made when they joined. */
  look?: Look;
  completedLessonIds: string[];
  /** When each lesson was finished (ms), for the transcript. Older records may not have it. */
  completedAt?: Record<string, number>;
  /** When each stage was passed (ms), by stage id. */
  stagePassedAt?: Record<string, number>;
  /** Lessons the student said were tricky or lost them, or went deeper on. Nova remembers. */
  struggledLessonIds?: string[];
  /** Set when a stage has just been passed, so the next visit shows the unlock moment. */
  justUnlockedStageIndex: number | null;
};

export type Reply = {id: string; authorId: string; body: string; createdAt: number};

/** A space in the community, like a channel. A cohort space is only seen by that cohort. */
export type Space = {
  id: string;
  name: string;
  description: string;
  /** null: everyone. A cohort id: only that cohort (and the teacher). */
  cohortId: string | null;
};

export type Post = {
  id: string;
  /** 'teacher' or a student id. */
  authorId: string;
  spaceId: string;
  body: string;
  createdAt: number;
  replies: Reply[];
};

/** Where the whole journey leads: the result students are working toward. */
export type Outcome = {title: string; description: string};

/** A before and after a student shares once they've reached the outcome. Shown to others only when the teacher says so. */
export type Transformation = {
  id: string;
  /** The student who shared it, if they're in the app. */
  studentId?: string;
  name: string;
  beforeUrl: string;
  afterUrl: string;
  note: string;
  isShown: boolean;
  createdAt: number;
};

/** A win a student shares inside a stage. Others see it under that stage in their journey. */
export type Win = {id: string; authorId: string; stageId: string; body: string; createdAt: number};

/** A live call on the calendar: a Q&A, a masterclass, or a cohort session. */
export type CallEvent = {
  id: string;
  title: string;
  kind: 'qa' | 'masterclass' | 'cohort';
  description: string;
  startsAt: number;
  minutes: number;
  /** Where to join: a Zoom, Meet or other link. */
  link: string;
  /** null: everyone. A cohort id: only that cohort. */
  cohortId: string | null;
};

/** Something a student did, for the teacher's dashboard. */
export type Activity = {studentId: string; at: number; kind: 'lesson' | 'visit'};

export type Price = {
  /** Whole dollars, USD. */
  monthly: number | null;
  annual: number | null;
  billing: 'monthly' | 'both' | 'annual' | 'once';
};

export type Tier = {id: 'standard' | 'premium' | 'vip'; name: string; price: Price | null; benefits: string[]; isOn: boolean};

/** How students pay to join. Set by the teacher in Admin, Pricing. */
export type Pricing = {
  model: 'free' | 'subscription' | 'freemium' | 'tiers' | 'onetime';
  price: Price | null;
  tiers: Tier[];
  hasTrial: boolean;
  /** Doors closed: nobody new can join until they open again. */
  isClosed: boolean;
  /** When switching to tiers, the tier existing free members land in. */
  freeMembersTier: Tier['id'];
};

/**
 * A certificate a student earned. The app issues one on its own when a student
 * reaches the outcome; the teacher can also issue one by hand, for the outcome,
 * a stage, or anything they name.
 */
export type Certificate = {
  id: string;
  studentId: string;
  kind: 'outcome' | 'stage' | 'custom';
  /** What it's for, as printed on it. */
  title: string;
  /** Set for a stage certificate. */
  stageId?: string;
  /** A line from the teacher. Optional. */
  note: string;
  issuedAt: number;
  issuedBy: 'auto' | 'teacher';
  /** The student has seen the moment it arrived. */
  isSeen: boolean;
};

export type AppData = {
  /** Every certificate issued, to any student. */
  certificates: Certificate[];
  pricing: Pricing;
  /** Commission (percent of each payment, every month they stay) a student earns for friends they invite. 0: off. */
  affiliateRate: number;
  events: CallEvent[];
  activity: Activity[];
  outcome: Outcome;
  wins: Win[];
  transformations: Transformation[];
  courses: Course[];
  stages: Stage[];
  cohorts: Cohort[];
  students: Student[];
  spaces: Space[];
  posts: Post[];
};
