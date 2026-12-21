import type {Sales} from './sales';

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

/**
 * A shift check: shift from one position to another and play the target note
 * (checked by pitch), then say the position's name (checked by speech). The
 * camera can record the try for the teacher.
 */
export type ShiftBlock = {
  id: string;
  type: 'shift';
  title: string;
  /** Where they start, such as "first position". */
  from: string;
  /** Where they shift to, such as "fourth position". */
  to: string;
  /** The note that proves they landed, such as D4 (middle C is C4). */
  note: string;
  /** What they must say, such as "fourth position". */
  say: string;
  /** How far off the note may be, in cents (100 = a semitone). */
  tolerance: number;
  isCheck: boolean;
  /** Record the camera during the try, for the teacher to review. */
  isRecording: boolean;
};

/**
 * Send a recording: the student films a try (or picks a video) and sends it
 * to the admin. As a check, the lesson waits until the admin passes it.
 */
export type RecordBlock = {
  id: string;
  type: 'record';
  title: string;
  /** What to record, such as "Play bars 1 to 8 at 60 bpm". */
  prompt: string;
  isCheck: boolean;
};

export type Block = QuizBlock | EmbedBlock | ShiftBlock | RecordBlock;

export type RecordingStatus = 'waiting' | 'passed' | 'failed';

/**
 * A video a student sent for marking. The file itself is private: in the app
 * it sits in the Supabase "recordings" bucket and is only opened through a
 * link that expires. Shared with the student's class (their cohort) only
 * once passed, and only if they choose to.
 */
export type Recording = {
  id: string;
  studentId: string;
  lessonId: string;
  blockId: string;
  title: string;
  /** recordings/<student id>/<id>.<ext> in Storage. Demo: a key in this browser's storage. */
  path: string;
  mimeType: string;
  sizeBytes: number;
  status: RecordingStatus;
  adminNote: string;
  reviewedAt: number | null;
  isSharedWithClass: boolean;
  createdAt: number;
};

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
  /** The map node this course ends at. Shown as the final destination when the course is toggled on. */
  destinationId?: string;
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

export type Cohort = {
  id: string;
  name: string;
  /** Courses this cohort may open. 'all' (or unset): every course its stages open. A student's own limit applies on top. */
  courseAccess?: 'all' | string[];
};

export type Student = {
  id: string;
  name: string;
  /** The admin's own demo student. Not a real person: free to change, and left out of every count. */
  isExample?: boolean;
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
  /** How they chose to learn: try the final level first, or step by step. Both can try the final level any time. */
  learnMode?: 'try' | 'steps';
  /** Each go at the final level, with how the student said each part went. */
  tries?: Attempt[];
  /** The topics the guide suggested after the last try (skill ids), in order. */
  plan?: string[];
  /** When the student last opened their notifications (ms). Anything newer shows as new. */
  notificationsReadAt?: number;
  /** Set when a stage has just been passed, so the next visit shows the unlock moment. */
  justUnlockedStageIndex: number | null;
  /** Added by a sales rep at enrolment. */
  email?: string;
  birthYear?: number;
  /** IANA zone, such as Europe/London. Calls show in this time. */
  timezone?: string;
  /** Parent or guardian, for students under 18. */
  parent?: {name: string; email: string; phone: string};
  /** Under 18s: a parent said their passed recordings may be shared with their class. */
  parentConsent?: boolean;
};

/** How hard one part of the final level felt. */
export type Feel = 'easy' | 'okay' | 'hard';

/** One go at the final level, and the student's answers to the guide's interview. */
export type Attempt = {at: number; answers: Record<string, Feel>};

export type Reply = {id: string; authorId: string; body: string; createdAt: number};

/** A space in the community, like a channel. A cohort space is only seen by that cohort. */
export type Space = {
  id: string;
  name: string;
  description: string;
  /** null: everyone. A cohort id: only that cohort (and the teacher). */
  cohortId: string | null;
  /** Only the admin can post here (e.g. Announcements). Students read and reply. */
  isAdminOnly?: boolean;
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
  /** Where to join: a Google Meet link (or any other call link). */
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

/**
 * One idea on the learning map. A step on the path is part of the outcome;
 * an easier concept sits underneath something harder. Links point down, to
 * what makes this one easier.
 */
export type MapNode = {
  id: string;
  title: string;
  /** A line for the admin (and the student) about what this is. */
  note: string;
  /** The lesson that teaches it: exercises and a check. Learned once that lesson is done. */
  lessonId: string | null;
  /** Easier concepts the guide can drill down to from here. */
  easierIds: string[];
  /** Where the admin dropped it on the map. Without one, the map lays it out by itself. */
  pos?: {x: number; y: number};
  /** The techniques this node trains (ids from AppData.techniqueTags), such as left hand or bowing. */
  tags?: string[];
};

/** A kind of technique a node can train. Shown as a coloured tag under the node's title. */
export type TechniqueTag = {
  id: string;
  label: string;
  color: 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'blue' | 'purple' | 'pink' | 'gray';
};

/**
 * The outcome broken down. The final destination is a node like any other
 * (rootId); its easier links are the big parts of the piece, and each of
 * those has easier concepts underneath. There's no fixed order: a course
 * sets its own order through the order of its lessons.
 */
export type LearningMap = {
  rootId: string;
  nodes: MapNode[];
};

export type AppData = {
  map: LearningMap;
  /** The technique tags the admin can put on nodes. */
  techniqueTags: TechniqueTag[];
  /** Every certificate issued, to any student. */
  certificates: Certificate[];
  pricing: Pricing;
  /** Plans, extras and enrolments. Missing in data saved before it existed: use salesOf(). */
  sales?: Sales;
  /** Commission (percent of each payment, every month they stay) a student earns for friends they invite. 0: off. */
  affiliateRate: number;
  events: CallEvent[];
  /** The admin's Google account, for making Meet links automatically. Demo only: no real sign-in yet. */
  google?: {isConnected: boolean};
  activity: Activity[];
  outcome: Outcome;
  wins: Win[];
  transformations: Transformation[];
  courses: Course[];
  stages: Stage[];
  cohorts: Cohort[];
  students: Student[];
  /** The student the admin previews by default, so real students' access is never touched by accident. */
  exampleStudent?: Student;
  spaces: Space[];
  posts: Post[];
  /** Demo recordings (metadata). The videos sit in this browser's IndexedDB. With Supabase, the table and bucket. */
  recordings?: Recording[];
};
