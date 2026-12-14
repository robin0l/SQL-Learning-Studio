export * from './learningPlanTypes';
import type { LearningCodingTask, LearningPlanDay, LearningPlanWeek } from './learningPlanTypes';
import { WEEKS_1_TO_3 } from './learningPlanWeeks1to3';
import { WEEKS_4_TO_6 } from './learningPlanWeeks4to6';

export const SIX_WEEK_PLAN: LearningPlanWeek[] = [...WEEKS_1_TO_3, ...WEEKS_4_TO_6];

export const ALL_PLAN_DAYS: LearningPlanDay[] = SIX_WEEK_PLAN.flatMap((w) => w.days);

export const ALL_LEARNING_TASKS: LearningCodingTask[] = ALL_PLAN_DAYS.flatMap((d) => d.tasks);

export const LEARNING_TASK_BY_ID: Record<string, LearningCodingTask> = Object.fromEntries(
  ALL_LEARNING_TASKS.map((t) => [t.id, t])
);

export const LEARNING_DAY_BY_ID: Record<string, LearningPlanDay> = Object.fromEntries(
  ALL_PLAN_DAYS.map((d) => [d.id, d])
);

export const TOTAL_LEARNING_TASKS = ALL_LEARNING_TASKS.length;
export const TOTAL_LEARNING_DAYS = ALL_PLAN_DAYS.length;
