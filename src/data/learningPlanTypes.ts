export type PlanDatabase = 'SalesDB' | 'HRDB' | 'MarketingDB' | 'AutoSalesDB';

export interface LearningCodingTask {
  id: string;
  weekNumber: number;
  dayId: string;
  stepOrder: number;
  kind: 'drill' | 'syntax' | 'mixed' | 'business' | 'assessment';
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Interview';
  title: string;
  database: PlanDatabase;
  relevantTables: string[];
  concepts: string[];
  prompt: string;
  expectedColumns: string[];
  requireOrder?: boolean;
  solutionSql: string;
  hints: [string, string, string];
  syntaxNotes: string;
}

export interface LearningPlanDay {
  id: string;
  weekNumber: number;
  dayNumber: number;
  title: string;
  focusSummary: string;
  database: PlanDatabase;
  mappedLessonIds: string[];
  isWeeklyAssessment?: boolean;
  timeLimitMinutes?: number;
  concepts: string[];
  quickConceptNotes: string[];
  practicalExample: {
    title: string;
    scenario: string;
    sql: string;
    takeaway: string;
  };
  quickCheck?: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  tasks: LearningCodingTask[];
}

export interface LearningPlanWeek {
  id: string;
  weekNumber: number;
  title: string;
  subtitle: string;
  dailyScheduleLabel: string;
  practicalGoal: string;
  days: LearningPlanDay[];
}

export const DAILY_STUDY_STRUCTURE = [
  { activity: 'Learn the concept', minutes: '10 min', detail: 'Syntax rules & pitfalls only' },
  { activity: 'Follow practical examples', minutes: '15 min', detail: 'Run live SQLite output' },
  { activity: 'Solve SQL exercises', minutes: '30 min', detail: 'Write queries from scratch' },
  { activity: 'Business challenge', minutes: '15 min', detail: 'Mixed-topic real dataset task' },
  { activity: 'Review mistakes', minutes: '10 min', detail: 'Inspect feedback & weak topics' },
] as const;

export const LEARNING_RULES = [
  'Minimal theory: jump straight to writing executable SQLite queries.',
  'Code every task from scratch in the live editor — no copy-paste fill-ins.',
  'Topics are never marked Mastered just from reading; every scratch SQL task must pass SQLite verification.',
  'Mixed-topic exercises and Friday weekly assessments reinforce retention across prior weeks.',
  'Failed attempts automatically flag weak SQL topics for targeted review.',
] as const;
