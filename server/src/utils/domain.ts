export const EXPERIENCE_LEVELS = ['student', 'entry', 'mid', 'senior', 'lead'] as const;
export const INTERVIEW_TYPES = ['technical', 'behavioral', 'hr', 'system_design', 'mixed'] as const;
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
/** What a single question tests. A mixed interview draws from all of them. */
export const CATEGORIES = ['technical', 'behavioral', 'hr', 'system_design'] as const;
export const QUESTION_COUNTS = [5, 6, 8] as const;
export const CRITERIA = ['relevance', 'correctness', 'clarity', 'depth', 'communication', 'examples'] as const;

export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export type InterviewType = (typeof INTERVIEW_TYPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Criterion = (typeof CRITERIA)[number];

export const LEVEL_LABEL: Record<ExperienceLevel, string> = {
  student: 'student or intern',
  entry: 'entry level, 0-2 years',
  mid: 'mid level, 2-5 years',
  senior: 'senior, 5+ years',
  lead: 'lead or manager',
};
export const TYPE_LABEL: Record<InterviewType, string> = {
  technical: 'Technical',
  behavioral: 'Behavioral',
  hr: 'HR',
  system_design: 'System design',
  mixed: 'Mixed',
};
/** Starting point on the internal 1-5 difficulty scale that adaptive questioning moves along. */
export const START_LEVEL: Record<Difficulty, number> = { beginner: 2, intermediate: 3, advanced: 4 };
