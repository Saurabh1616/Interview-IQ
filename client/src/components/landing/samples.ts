import type { Annotation, JobAnalysis, SkillStat, TrendPoint } from '@/types';

/** Everything here is written by us for illustration, and labelled as an example where it appears. */
export const ATTEMPTS: { label: string; score: number; text: string; annotations: Annotation[] }[] = [
  {
    label: 'First try',
    score: 4.1,
    text: 'So our reports page was really slow, and we fixed it. We added some indexes and stuff, and also caching I think, and it got a lot faster. Everyone was pretty happy with it.',
    annotations: [
      { quote: 'really slow', tone: 'weak', note: 'How slow? Give the number.' },
      { quote: 'we fixed it', tone: 'weak', note: 'What did you do yourself?' },
      { quote: 'it got a lot faster', tone: 'weak', note: 'This is your result. Say how much.' },
    ],
  },
  {
    label: 'Third try',
    score: 8.6,
    text: 'Our reports page took nine seconds to load, and support staff opened it all day. I ran the query through explain and saw it scanning every row, so I added an index on account and date. Now it loads in under two. Writes got slightly slower, which we accepted.',
    annotations: [
      { quote: 'took nine seconds', tone: 'strong', note: 'A number in the first sentence.' },
      { quote: 'I ran the query through explain', tone: 'strong', note: 'Your action, and how you knew.' },
      { quote: 'Writes got slightly slower', tone: 'strong', note: 'Names the cost before being asked.' },
    ],
  },
];

export const BRANCHES = [
  {
    key: 'strong',
    choice: 'It reasons about the cost',
    answer: 'Each category had its own fields, so documents fit. We gave up joins, so I copied the seller’s name into each listing and updated it in the background.',
    score: 8.7,
    effect: 'Harder, following up on what you said',
    next: 'Suppose a seller with 50,000 listings changes their name while that update is half done. What do buyers see, and is that acceptable?',
  },
  {
    key: 'fair',
    choice: 'It gives a reason, but stops there',
    answer: 'Our product data had different fields for each category, so documents fit better than tables.',
    score: 6.4,
    effect: 'The same level, on the next topic',
    next: 'You mentioned logins with tokens on CampusCart. Where did you keep the token in the browser, and why there?',
  },
  {
    key: 'weak',
    choice: 'It does not really answer',
    answer: 'It’s fast, and I already knew it from a course.',
    score: 3.2,
    effect: 'Easier, checking the idea underneath',
    next: 'Let’s take one screen of CampusCart. What does a single product look like when it is saved in the database?',
  },
] as const;

const day = (n: number) => new Date(2026, 8, n).toISOString();
export const TREND: TrendPoint[] = [
  [1, 4.8], [4, 5.3], [9, 5.1], [13, 6.2], [18, 6.0], [23, 7.1], [28, 7.8],
].map(([d, score], i) => ({ id: String(i), at: day(d), score, role: 'Junior full stack developer', type: i % 3 === 1 ? 'behavioral' : 'technical' }));
export const SKILLS: SkillStat[] = [
  { skill: 'API design', average: 8.1, count: 6, change: 1.4 },
  { skill: 'Data modeling', average: 7.2, count: 5, change: 2.1 },
  { skill: 'Conflict', average: 6.3, count: 4, change: 0.6 },
  { skill: 'Testing', average: 4.4, count: 4, change: -0.3 },
];
export const MATCH: JobAnalysis = {
  resumeId: '',
  resumeName: 'asha-verma.pdf',
  source: 'ai',
  score: 68,
  summary: 'Your React and Node work covers most of the day-to-day. The posting leans on AWS, which your resume does not mention. Be ready to say how CampusCart is deployed and what you would move first.',
  matchingSkills: ['React', 'Node.js', 'MongoDB', 'REST APIs', 'Git'],
  missingSkills: ['AWS', 'Unit testing'],
  relevantExperience: [],
  topics: [],
};
