export type InterviewType = 'technical' | 'behavioral' | 'hr' | 'system_design' | 'mixed';
export type Category = Exclude<InterviewType, 'mixed'>;
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type ExperienceLevel = 'student' | 'entry' | 'mid' | 'senior' | 'lead';
export type Criterion = 'relevance' | 'correctness' | 'clarity' | 'depth' | 'communication' | 'examples';
export type Status = 'ready' | 'in_progress' | 'completed';

export interface User {
  id: string;
  name: string;
  email: string;
  currentRole: string;
  targetRole: string;
  experienceLevel: ExperienceLevel | '';
  interviewType: InterviewType | '';
  onboarded: boolean;
  /** False for people who only sign in with Google. */
  hasPassword: boolean;
}
export interface Meta {
  auth: { google: boolean };
  ai: { configured: boolean; provider: string | null; model: string | null };
}
export interface ResumeSummary {
  _id: string;
  filename: string;
  size: number;
  pageCount: number;
  headline: string;
  summary: string;
  skills: string[];
  experience: { title: string; organization: string; period: string; highlights: string[] }[];
  education: { degree: string; institution: string; period: string }[];
  projects: { name: string; description: string; technologies: string[] }[];
  analysisSource: 'ai' | 'keywords';
  createdAt: string;
}
export interface Resume extends ResumeSummary {
  extractedText: string;
}
export interface JobAnalysis {
  resumeId: string;
  resumeName: string;
  source: 'ai' | 'keywords';
  score: number | null;
  summary: string;
  matchingSkills: string[];
  missingSkills: string[];
  relevantExperience: string[];
  topics: string[];
}
export interface JobSummary {
  _id: string;
  title: string;
  company: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  requirements: string[];
  analysis: JobAnalysis | null;
  createdAt: string;
}
export interface Job extends JobSummary {
  description: string;
}
export interface Question {
  _id: string;
  text: string;
  category: Category;
  skill: string;
  level: number;
  kind: 'planned' | 'follow_up';
  shift: 'up' | 'hold' | 'down';
  basis: string;
}
export interface Answer {
  questionId: string;
  text: string;
  skipped: boolean;
  source: 'text' | 'voice';
  seconds: number;
}
export interface Annotation {
  quote: string;
  tone: 'strong' | 'weak';
  note: string;
}
export type StarStatus = 'clear' | 'partial' | 'missing';
export interface Evaluation {
  questionId: string;
  engine: string;
  score: number;
  criteria: Record<Criterion, number | null>;
  wentWell: string[];
  missing: string[];
  improve: string[];
  suggestions: string[];
  strongerAnswer: string;
  star: Record<'situation' | 'task' | 'action' | 'result', { status: StarStatus; note: string }> | null;
  annotations: Annotation[];
}
export interface Report {
  engine: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingSkills: string[];
  topics: string[];
  plan: { title: string; detail: string; when: string }[];
}
export interface InterviewSummary {
  _id: string;
  targetRole: string;
  company: string;
  interviewType: InterviewType;
  difficulty: Difficulty;
  status: Status;
  overallScore: number | null;
  demo: boolean;
  duration: number;
  createdAt: string;
  completedAt: string | null;
}
export interface Interview extends InterviewSummary {
  resumeId: string | null;
  jobDescriptionId: string | null;
  experienceLevel: ExperienceLevel;
  feedbackMode: 'immediate' | 'end';
  focusSkills: string[];
  questionCount: number;
  questions: Question[];
  answers: Answer[];
  evaluations: Evaluation[];
  unscored: string[];
  report: Report | null;
  startedAt: string | null;
  timeUp: boolean;
}
export interface SkillStat {
  skill: string;
  average: number;
  count: number;
  change: number | null;
}
export interface TrendPoint {
  id: string;
  at: string;
  score: number;
  role: string;
  type: InterviewType;
}
export interface CriterionStat {
  criterion: Criterion;
  average: number | null;
}
export type NextAction =
  | { kind: 'resume_interview'; interviewId: string; role: string }
  | { kind: 'upload_resume' | 'add_job' | 'first_interview' | 'raise_difficulty' }
  | { kind: 'practice_skill'; skill: string; average: number; interviewId: string };
export interface Dashboard {
  totals: { interviews: number; averageScore: number | null; bestScore: number | null; questionsPracticed: number };
  change: number | null;
  trend: TrendPoint[];
  skills: SkillStat[];
  criteria: CriterionStat[];
  recent: InterviewSummary[];
  nextAction: NextAction;
  demoInterviews: number;
}
export interface Progress {
  count: number;
  trend: TrendPoint[];
  change: number | null;
  byType: { type: InterviewType; average: number; count: number }[];
  comparison: { at: string; technical: number | null; behavioral: number | null }[];
  technicalAverage: number | null;
  behavioralAverage: number | null;
  skills: SkillStat[];
  criteria: CriterionStat[];
  insights: {
    strongestCategory: { category: Category; average: number; count: number } | null;
    needsWork: SkillStat[];
    mostImproved: SkillStat | null;
  };
}
