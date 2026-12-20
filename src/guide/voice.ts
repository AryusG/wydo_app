/**
 * Nova's voice. Warm, a little cheeky, never soft. Nova believes the student
 * can do hard things, lets them get it wrong, and asks questions that make
 * them think instead of handing over answers. Short lines: one idea each.
 */

/** Picks a line that stays the same for a given key, so Nova doesn't flicker between lines on re-render. */
export function pick(lines: string[], key: string): string {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return lines[hash % lines.length];
}

export const voice = {
  hello: (name: string) =>
    `Hi ${name}! I'm your guide. I'm not here to make things easy. I'm here because I already know you can do hard things.`,
  beforeVideo: "Watch this first. Then ask yourself: what's the one thing you want to be able to do?",
  ready: (lesson: string) => `Your first step is "${lesson}". One step. Big dreams are built from small ones.`,
  readyNoLesson: "Your first step opens soon. While you wait, dream big. I mean really big.",

  today: [
    "Ready? This one might stretch you. Good. Stretching is how you grow.",
    "Today's step is small. What you do with it isn't.",
    "Let's go. Don't aim for perfect. Aim for better than yesterday.",
    "You showed up. That's already the hardest part.",
  ],
  todayAfterStruggle: (lesson: string) =>
    `"${lesson}" fought back last time. You didn't quit. Let's see what you've figured out since.`,
  caughtUp: "Nothing new yet. Here's a challenge: practise the hardest bit once more, slower than feels necessary.",
  finished: "You finished everything here. So... what's the next, bigger dream?",

  reflectAsk: 'Be honest with me. How did that go?',
  reflect: {
    nailed: "Brilliant. Now the real test: could you teach it to someone else? If yes, you truly own it.",
  },
  lostEasier: (title: string) => `Lost is fine. It means we go smaller. Work on "${title}" first, then come back and this will click.`,
  lostBack: (title: string) => `Lost is fine. Let's step back to "${title}". It builds what this one needs, then we come back.`,
  lostAgain: "Lost is fine. Watch it again, slower, and stop at the first bit that feels wrong.",
  complete: [
    "You did that. Not luck. You.",
    "See? Hard isn't the same as impossible.",
    "One more step closer. Keep that fire.",
  ],
  unlock: "Look how far you've come. Now dream bigger.",
  goDeeper: "Stuck? Perfect. Getting stuck is how your brain grows. Which piece is hard?",
  subTopic: "Small piece. Full focus. Then we go back up and try the big one.",
  backUp: "Welcome back. Try it again. I think you'll surprise yourself.",
  mustWatch: "Watch it all the way through. The good stuff is often at the end.",
  makeYou: "Before we go anywhere: who are you? Make your character. Go bold, you can change it later.",
  outcome: "Look where this road goes. Every one of them started exactly where you are.",
  certificateOutcome: "You made it. The whole road. Look at you now.",
  certificate: "This one's yours. Earned, not given.",
  outcomeEmpty: "Nobody has shared theirs yet. Maybe you'll be the first.",
};
