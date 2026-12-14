export type SqlDialect = 'sqlite';

export type SqlPrimitive = number | string | Uint8Array | null;

export interface ColumnInfo {
  cid: number;
  name: string;
  type: string;
  notnull: boolean;
  defaultValue: string | null;
  pk: number;
  isUnique?: boolean;
  foreignKey?: {
    table: string;
    toColumn: string;
  } | null;
}

export interface IndexInfo {
  name: string;
  tableName: string;
  unique: boolean;
  columns: string[];
  sql: string | null;
}

export interface ViewInfo {
  name: string;
  sql: string | null;
  columns: ColumnInfo[];
}

export interface TableSchema {
  name: string;
  schemaGroup: string;
  rowCount: number;
  columns: ColumnInfo[];
  indexes: IndexInfo[];
  sql: string | null;
}

export interface DatabaseMetadata {
  name: string;
  description: string;
  dialect: SqlDialect;
  createdAt: string;
  updatedAt: string;
  isSample: boolean;
  schemas: string[];
  logicalFileLabel: string;
  byteSize: number;
}

export interface DatabaseInspection {
  metadata: DatabaseMetadata;
  tables: TableSchema[];
  views: ViewInfo[];
  indexes: IndexInfo[];
  functions: string[];
}

export interface StatementResult {
  statement: string;
  columns: string[];
  rows: SqlPrimitive[][];
  rowCount: number;
  rowsModified: number;
  isSelect: boolean;
}

export interface QueryExecutionResult {
  id: string;
  success: boolean;
  databaseName: string;
  dialect: SqlDialect;
  sql: string;
  durationMs: number;
  statementResults: StatementResult[];
  messages: string[];
  errorMessage?: string;
  errorLine?: number;
  executedAt: string;
}

export interface QueryHistoryEntry {
  id: string;
  databaseName: string;
  sql: string;
  status: 'success' | 'error';
  durationMs: number;
  rowCount: number;
  errorMessage?: string;
  executedAt: string;
}

export interface SavedQuery {
  id: string;
  name: string;
  databaseName: string;
  sql: string;
  folder?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ImportedDatasetMeta {
  id: string;
  databaseName: string;
  tableName: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
  importedAt: string;
}

export interface QueryTab {
  id: string;
  title: string;
  databaseName: string;
  sql: string;
  savedQueryId?: string;
  isDirty?: boolean;
}

export interface ExerciseAttempt {
  id: string;
  challengeId: string;
  databaseName: string;
  sql: string;
  passed: boolean;
  scores: {
    resultCorrectness: number;
    conceptApplication: number;
    queryStructure: number;
    readability: number;
    overall: number;
  };
  feedback: string[];
  attemptedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachedSql?: string;
}

export interface MentorConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedLearningStep {
  topic: string;
  difficulty: string;
  database: string;
  explanation: string;
  practicalExampleSql: string;
  exercisePrompt: string;
  expectedLearningOutcome: string;
  completionCriteria: string;
  revisionExercise: string;
}

export interface GeneratedLearningPlan {
  id: string;
  planTitle: string;
  targetOutcome: string;
  createdAt: string;
  steps: GeneratedLearningStep[];
  completedStepIndexes: number[];
}

export interface WorkspaceSettings {
  theme: 'dark' | 'light';
  editorFontSize: number;
  editorTabSize: number;
  autocompleteEnabled: boolean;
  educationalMode: boolean;
  learnerName: string;
  targetRole: string;
}

export interface LearningProgressState {
  completedLessonIds: string[];
  completedCodingTaskIds: string[];
  reviewedDayIds: string[];
  masteredDayIds: string[];
  completedChallengeIds: string[];
  completedProjectIds: string[];
  completedProjectSteps: Record<string, string[]>;
  attempts: ExerciseAttempt[];
  streakDays: number;
  lastActiveDate: string;
  activityDates: string[];
  interviewScores: Array<{ id: string; title: string; score: number; date: string }>;
}

export interface DailyAssignment {
  title: string;
  difficulty: string;
  database: string;
  curriculumTopic: string;
  businessScenario: string;
  taskPrompt: string;
  expectedColumns: string[];
  hints: string[];
  pitfallWarning: string;
}

export interface InterviewQuestion {
  title: string;
  roleLevel: string;
  difficulty: string;
  database: string;
  companyContext: string;
  questionPrompt: string;
  expectedOutputShape: string;
  hints: string[];
  followUpQuestion: string;
}

export interface RevisionRecommendation {
  topic: string;
  priority: string;
  database: string;
  reason: string;
  miniDrillPrompt: string;
  recommendedLessonTitle: string;
}

export interface MentorEvaluation {
  passed: boolean;
  score: number;
  verdict: string;
  syntaxFeedback: string;
  logicFeedback: string;
  nextHint: string;
  improvedApproach: string;
}

