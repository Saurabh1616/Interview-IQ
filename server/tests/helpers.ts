import { buffer } from 'node:stream/consumers';
import PDFDocument from 'pdfkit';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AIError, setProviders } from '../src/services/ai/index.js';
import type { GenerateRequest } from '../src/services/ai/types.js';

export const app = createApp();
export const PASSWORD = 'correct-horse-9';

/** A cookie-keeping client that sends the header the web app sends. */
export const client = () => request.agent(app).set('x-requested-with', 'interviewiq');
let n = 0;
export async function signedUp(name = 'Asha Verma') {
  const agent = client();
  const email = `user${++n}-${Date.now()}@example.com`;
  const res = await agent.post('/api/auth/register').send({ name, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return { agent, email, user: res.body.user };
}

export const RESUME_LINES = [
  'Asha Verma',
  'asha@example.com',
  'Summary',
  'Full stack developer who builds web apps with the MERN stack.',
  'Experience',
  'Software Engineering Intern, Finlane | Jun 2024 - Dec 2024',
  '• Built a payments dashboard in React and Node.js used by 40 support agents',
  '• Cut report load time from 9s to 2s by adding MongoDB indexes',
  'Projects',
  'CampusCart',
  '• Marketplace for students built with React, Express, MongoDB and Docker',
  'Education',
  'B.Tech Computer Science, Pune University | 2021 - 2025',
  'Skills',
  'JavaScript, TypeScript, React, Node.js, Express, MongoDB, Docker, Git',
];
export function pdf(lines = RESUME_LINES): Promise<Buffer> {
  const doc = new PDFDocument();
  lines.forEach((l) => doc.fontSize(11).text(l));
  doc.end();
  return buffer(doc);
}

export const JOB = {
  title: 'Full Stack Developer',
  company: 'Northwind',
  description:
    'We need a developer who knows React, Node.js, MongoDB, AWS and Kubernetes. You will build REST APIs, write unit tests with Jest, and work with product managers to ship features every week.',
  experienceLevel: 'entry',
  interviewType: 'technical',
};
export const SETUP = {
  targetRole: 'Full Stack Developer',
  experienceLevel: 'entry',
  interviewType: 'technical',
  difficulty: 'intermediate',
  questionCount: 5,
  duration: 20,
};

export async function uploadResume(agent: ReturnType<typeof client>) {
  const res = await agent.post('/api/resumes/upload').attach('file', await pdf(), { filename: 'asha.pdf', contentType: 'application/pdf' });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return res.body.resume;
}

/** A provider that answers each prompt from a script and records what it was sent. */
export function scriptedAI(options: { mark?: (answer: string) => number } = {}) {
  const calls: GenerateRequest[] = [];
  const failures: (AIError | string)[] = [];
  const mark = options.mark ?? (() => 7);
  setProviders([
    {
      id: 'gemini',
      model: 'scripted',
      async generate(req) {
        calls.push(req);
        const fail = failures.shift();
        if (fail instanceof AIError) throw fail;
        if (fail !== undefined) return fail;
        return JSON.stringify(respond(req.prompt, mark));
      },
    },
  ]);
  return { calls, failures, of: (s: string) => calls.filter((c) => c.prompt.includes(s)) };
}
function respond(prompt: string, mark: (a: string) => number) {
  if (prompt.startsWith('Extract this resume')) {
    return { headline: 'MERN developer', summary: 'Builds web apps.', skills: ['React', 'MongoDB', 'Haskell'], experience: [], education: [], projects: [{ name: 'CampusCart', description: 'Marketplace', technologies: ['React'] }] };
  }
  if (prompt.includes('"requirements"')) {
    return { score: 62, summary: 'Good overlap on the web stack, but no cloud work.', requirements: ['React'], matchingSkills: ['React'], missingSkills: ['AWS'], relevantExperience: ['Finlane dashboard'], topics: ['Indexes'] };
  }
  if (prompt.includes('Prepare exactly')) {
    const count = Number(/Prepare exactly (\d)/.exec(prompt)![1]);
    return { questions: Array.from({ length: count }, (_, i) => ({ text: `Planned question ${i + 1} about CampusCart and its design?`, category: 'technical', skill: `Skill ${i + 1}`, basis: 'CampusCart' })) };
  }
  if (prompt.includes('Target difficulty')) {
    const turn = prompt.split('Interviewer:').length - 1;
    return { kind: turn === 1 ? 'follow_up' : 'planned', text: `Adapted question ${turn + 1}, based on your last answer?`, category: 'technical', skill: 'Indexes', basis: 'your last answer' };
  }
  if (prompt.includes('"strongerAnswer"')) {
    const answer = /<answer>\n([\s\S]*?)\n<\/answer>/.exec(prompt)![1]!;
    const m = mark(answer);
    return {
      criteria: { relevance: m, correctness: m, clarity: m, depth: m, communication: m, examples: m },
      wentWell: ['Named the index.'], missing: ['Write cost.'], improve: ['Be specific.'], suggestions: ['Read about compound indexes.'],
      strongerAnswer: 'I added a compound index after reading the query plan, and accepted slower writes.',
      star: null,
      annotations: [{ quote: answer.split(' ').slice(0, 4).join(' '), tone: 'strong', note: 'Direct.' }, { quote: 'words never said by anyone', tone: 'weak', note: 'Invented.' }],
    };
  }
  if (prompt.includes('"plan"')) {
    return { summary: 'You explained choices well but left out costs.', strengths: ['Clear'], weaknesses: ['No trade-offs'], missingSkills: ['AWS'], topics: ['Indexes'], plan: [{ title: 'Study indexes', detail: 'Read the docs', when: 'Days 1-2' }] };
  }
  throw new Error('Unscripted prompt');
}
