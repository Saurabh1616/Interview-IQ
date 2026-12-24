import type { AIEvaluation } from '../prompts/answerEvaluation.js';
import type { GeneratedQuestion } from '../prompts/questionGeneration.js';
import type { Category, InterviewType } from '../utils/domain.js';

/**
 * Demo mode runs when no AI key is configured. Questions come from this bank,
 * filled with skills found in the resume. Feedback is fixed sample text and is
 * labelled as such everywhere it appears.
 */
interface BankEntry {
  skill: string;
  text: string;
}
/** {skill}, {project} and {role} are filled in; entries whose detail is unknown are dropped. */
const BANK: Record<Category, BankEntry[]> = {
  technical: [
    { skill: '{skill}', text: 'Your resume lists {skill}. Walk me through a problem you solved with it, and why it was the right tool.' },
    { skill: 'Architecture', text: 'Take me through how {project} is put together. What talks to what, and which part would you change first?' },
    { skill: '{skill}', text: 'What is something about {skill} that surprised you once you used it on a real project?' },
    { skill: 'Debugging', text: 'A page that loaded in one second yesterday takes eight today, and nobody deployed. How do you find out why?' },
    { skill: 'Data modeling', text: 'You are storing orders that contain products whose prices change. How do you model that, and what goes wrong if you get it wrong?' },
    { skill: 'API design', text: 'You need to change the shape of an API response that other teams already depend on. How do you do it without breaking them?' },
    { skill: 'Testing', text: 'You have one day to add tests to a codebase that has none. What do you test first, and what do you leave alone?' },
    { skill: 'Authentication', text: 'How would you keep someone logged in for a month without leaving a month-long key in their browser?' },
    { skill: 'Concurrency', text: 'Two people click “buy” on the last item at the same moment. What stops you selling it twice?' },
    { skill: 'Code review', text: 'You are reviewing a change that works but that you would find hard to maintain. What do you say?' },
    { skill: 'Error handling', text: 'A third-party API you call fails about one time in fifty. How should your code treat that?' },
  ],
  system_design: [
    { skill: 'Scaling', text: 'Suppose {project} went from a hundred users to a million. What breaks first, and what do you do about it?' },
    { skill: 'Rate limiting', text: 'Design a rate limiter that works across several servers. Where does the count live?' },
    { skill: 'Notifications', text: 'Design a service that sends email and push notifications without sending any of them twice.' },
    { skill: 'File storage', text: 'Design file uploads for an app where people attach large videos on poor connections.' },
    { skill: 'Search', text: 'Design search for a store with five million products. How do results stay current as stock changes?' },
    { skill: 'Caching', text: 'Where would you add caching to a news site, and how do you make sure a correction shows up quickly?' },
    { skill: 'Real-time systems', text: 'Design a chat feature that shows messages in the right order, even when someone was offline.' },
    { skill: 'Reliability', text: 'Your service depends on a payment provider that goes down for ten minutes. What do your users see?' },
    { skill: 'Background jobs', text: 'Design a system that generates a thousand monthly reports overnight and recovers when it crashes halfway.' },
  ],
  behavioral: [
    { skill: 'Conflict', text: 'Tell me about a time you disagreed with a teammate about how to do something. What happened?' },
    { skill: 'Ownership', text: 'Tell me about something that went wrong and was at least partly your fault. What did you do next?' },
    { skill: 'Prioritization', text: 'Describe a time you had more to do than time to do it. How did you decide what to drop?' },
    { skill: 'Learning', text: 'Tell me about a time you had to learn something quickly to finish a piece of work.' },
    { skill: 'Persuasion', text: 'Tell me about a time you changed someone’s mind. How did you go about it?' },
    { skill: 'Ambiguity', text: 'Describe a project where nobody could tell you exactly what was wanted. How did you start?' },
    { skill: 'Feedback', text: 'Tell me about a piece of criticism that changed how you work.' },
    { skill: 'Initiative', text: 'Tell me about something you improved that nobody had asked you to.' },
    { skill: 'Teamwork', text: 'While working on {project}, when did you rely on somebody else, and how did that go?' },
  ],
  hr: [
    { skill: 'Background', text: 'Give me the two-minute version of how you got here, and why {role} is the next step.' },
    { skill: 'Motivation', text: 'What would make you glad, a year from now, that you took this job?' },
    { skill: 'Self-awareness', text: 'What would your last teammate say you are still working on?' },
    { skill: 'Working style', text: 'Describe the conditions in which you do your best work, and the ones in which you do not.' },
    { skill: 'Career direction', text: 'Which parts of your recent work do you want more of, and which would you happily never do again?' },
    { skill: 'Company fit', text: 'What did you find out about us that made you hesitate, and what made you apply anyway?' },
    { skill: 'Expectations', text: 'What do you need from a manager in your first three months?' },
    { skill: 'Questions', text: 'What would you want to ask the person who had this role before you?' },
  ],
};

const MIX: Category[] = ['hr', 'technical', 'technical', 'system_design', 'behavioral', 'technical', 'behavioral', 'hr'];

export function demoQuestions(args: {
  type: InterviewType;
  count: number;
  skills: string[];
  project: string;
  role: string;
  avoid: string[];
}): GeneratedQuestion[] {
  const avoid = new Set(args.avoid);
  const cursor: Partial<Record<Category, number>> = {};
  let skillIndex = 0;
  const fill = (entry: BankEntry, category: Category): GeneratedQuestion | null => {
    const needsSkill = entry.text.includes('{skill}');
    const needsProject = entry.text.includes('{project}');
    if (needsSkill && !args.skills.length) return null;
    if (needsProject && !args.project) return null;
    const skill = args.skills[skillIndex % (args.skills.length || 1)] ?? '';
    if (needsSkill) skillIndex++;
    const sub = (s: string) => s.replaceAll('{skill}', skill).replaceAll('{project}', args.project).replaceAll('{role}', args.role);
    return {
      text: sub(entry.text),
      category,
      skill: sub(entry.skill),
      basis: needsSkill ? `${skill} on your resume` : needsProject ? `${args.project} on your resume` : '',
    };
  };

  const filled = {} as Record<Category, GeneratedQuestion[]>;
  for (const category of Object.keys(BANK) as Category[]) {
    const all = BANK[category].map((e) => fill(e, category)).filter((q) => q !== null);
    // Unseen questions first; repeat only once the bank runs out.
    filled[category] = [...all.filter((q) => !avoid.has(q.text)), ...all.filter((q) => avoid.has(q.text))];
  }
  return Array.from({ length: args.count }, (_, i) => {
    const category = args.type === 'mixed' ? MIX[i % MIX.length]! : args.type;
    const at = cursor[category] ?? 0;
    cursor[category] = at + 1;
    return filled[category][at % filled[category].length]!;
  });
}

const SAMPLES: Omit<AIEvaluation, 'star' | 'annotations'>[] = [
  {
    criteria: { relevance: 8, correctness: 7, clarity: 7, depth: 5, communication: 7, examples: 6 },
    wentWell: ['Sample note: the answer opens with the decision, then the reason for it.'],
    missing: ['Sample note: no mention of what the alternative would have cost.'],
    improve: ['Sample note: put a number on the outcome, even an approximate one.'],
    suggestions: ['Sample note: rehearse this story once with a two-minute limit.'],
    strongerAnswer:
      'This is sample text. With an AI key configured, you will see your own answer rewritten here: the same facts, in your voice, with the gaps filled and placeholders where you need to supply a detail.',
  },
  {
    criteria: { relevance: 7, correctness: 6, clarity: 6, depth: 5, communication: 6, examples: 4 },
    wentWell: ['Sample note: the answer stays on the question that was asked.'],
    missing: ['Sample note: a specific example from your own work.'],
    improve: ['Sample note: replace “we” with “I” where you did the work.'],
    suggestions: ['Sample note: write down three projects you could use for questions like this.'],
    strongerAnswer:
      'This is sample text. Real feedback compares your answer with what a strong candidate would say, and shows the difference using only facts from your answer and your resume.',
  },
  {
    criteria: { relevance: 9, correctness: 8, clarity: 8, depth: 7, communication: 8, examples: 8 },
    wentWell: ['Sample note: names the trade-off before being asked about it.', 'Sample note: closes with a measured result.'],
    missing: ['Sample note: what you would do differently next time.'],
    improve: ['Sample note: the setup runs long. Reach the problem sooner.'],
    suggestions: ['Sample note: prepare for the follow-up about how this fails under load.'],
    strongerAnswer: 'This is sample text. Add GEMINI_API_KEY or GROQ_API_KEY on the server to have your answers read and scored for real.',
  },
];

export function demoEvaluation(index: number, category: Category): AIEvaluation {
  const sample = SAMPLES[index % SAMPLES.length]!;
  const judged = category === 'technical' || category === 'system_design';
  return {
    ...sample,
    criteria: { ...sample.criteria, correctness: judged ? sample.criteria.correctness : null },
    star:
      category === 'behavioral'
        ? {
            situation: { status: 'clear', note: 'Sample note: the setting is easy to picture.' },
            task: { status: 'partial', note: 'Sample note: your own responsibility is implied, not stated.' },
            action: { status: 'clear', note: 'Sample note: the steps are concrete.' },
            result: { status: 'missing', note: 'Sample note: say how it turned out.' },
          }
        : null,
    annotations: [],
  };
}

export const DEMO_REPORT = {
  summary:
    'This is a sample report. It shows the layout of a real debrief, but nothing here is based on what you wrote. Add an AI key on the server and run another interview to get a report on your own answers.',
  strengths: ['Sample: explains decisions before details.', 'Sample: stays on the question.'],
  weaknesses: ['Sample: outcomes are described without numbers.', 'Sample: examples stay general.'],
  missingSkills: ['Sample skill'],
  topics: ['Sample: trade-offs in data modeling', 'Sample: closing a story with its result'],
  plan: [
    { title: 'Sample: write three project stories', detail: 'One page each: the problem, what you did, what changed.', when: 'Days 1-2' },
    { title: 'Sample: record yourself answering', detail: 'Two minutes per story. Cut whatever you skip when listening back.', when: 'Days 3-5' },
    { title: 'Sample: run another interview', detail: 'Same role, one difficulty higher.', when: 'Day 7' },
  ],
};
