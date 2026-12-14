import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { indexedDbStore } from '../db/indexedDbStore';
import {
  buildAutoSalesDbSql,
  buildHrDbSql,
  buildMarketingDbSql,
  buildSalesDbSql,
} from '../db/sampleDatabases';
import { sqliteEngine } from '../db/sqliteEngine';
import type {
  ChatMessage,
  DatabaseInspection,
  ExerciseAttempt,
  GeneratedLearningPlan,
  ImportedDatasetMeta,
  LearningProgressState,
  MentorConversation,
  QueryExecutionResult,
  QueryHistoryEntry,
  QueryTab,
  SavedQuery,
  WorkspaceSettings,
} from '../db/types';
import { SQL_CURRICULUM } from '../data/curriculum';
import { PRACTICE_CHALLENGES, type PracticeChallenge } from '../data/challenges';
import {
  ALL_LEARNING_TASKS,
  ALL_PLAN_DAYS,
  LEARNING_TASK_BY_ID,
  SIX_WEEK_PLAN,
  TOTAL_LEARNING_TASKS,
  type LearningCodingTask,
  type LearningPlanDay,
} from '../data/learningPlan';
import type { EvaluationResult } from '../utils/sqlEvaluator';

export interface TopicPerformance {
  concept: string;
  attempts: number;
  passed: number;
  failed: number;
  accuracyPct: number;
  averageScore: number;
}

export interface RecommendedChallenge {
  challenge: PracticeChallenge;
  reason: string;
  targetConcept?: string;
}

export type NavSection =
  | 'dashboard'
  | 'studio'
  | 'mentor'
  | 'curriculum'
  | 'challenges'
  | 'projects'
  | 'progress'
  | 'settings';

export type StudioCenterMode =
  | { type: 'editor' }
  | { type: 'table_viewer'; databaseName: string; tableName: string };

interface AppContextValue {
  ready: boolean;
  initError: string | null;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  databases: string[];
  activeDatabase: string;
  setActiveDatabase: (db: string) => void;
  inspections: Record<string, DatabaseInspection>;
  refreshExplorer: (targetDb?: string) => void;
  createDatabase: (name: string, description: string) => Promise<void>;
  renameDatabase: (oldName: string, newName: string) => Promise<void>;
  deleteDatabase: (name: string) => Promise<void>;
  ensureAutoSalesDb: () => Promise<void>;
  persistDatabase: (name: string) => Promise<void>;
  resetSampleDatabases: () => Promise<void>;
  tabs: QueryTab[];
  activeTabId: string;
  setActiveTabId: (id: string) => void;
  addTab: (initial?: Partial<QueryTab>) => string;
  closeTab: (id: string) => void;
  updateTab: (id: string, patch: Partial<QueryTab>) => void;
  studioCenterMode: StudioCenterMode;
  setStudioCenterMode: (mode: StudioCenterMode) => void;
  lastExecution: QueryExecutionResult | null;
  executeSql: (databaseName: string, sql: string) => Promise<QueryExecutionResult>;
  openSqlInStudio: (sql: string, databaseName?: string, title?: string) => void;
  history: QueryHistoryEntry[];
  clearHistory: () => Promise<void>;
  savedQueries: SavedQuery[];
  saveQuery: (name: string, databaseName: string, sql: string, existingId?: string) => Promise<SavedQuery>;
  deleteSavedQuery: (id: string) => Promise<void>;
  importedDatasets: ImportedDatasetMeta[];
  recordImportedDataset: (meta: ImportedDatasetMeta) => Promise<void>;
  progress: LearningProgressState;
  markLessonCompleted: (lessonId: string, completed?: boolean) => Promise<void>;
  markDayReviewed: (dayId: string) => Promise<void>;
  recordLearningTaskAttempt: (params: {
    task: LearningCodingTask;
    day: LearningPlanDay;
    sql: string;
    evaluation: EvaluationResult;
  }) => Promise<void>;
  recordChallengeAttempt: (attempt: ExerciseAttempt) => Promise<void>;
  markProjectStepCompleted: (projectId: string, stepId: string, totalSteps: number) => Promise<void>;
  recordInterviewScore: (title: string, score: number) => Promise<void>;
  resetLearningProgress: () => Promise<void>;
  weakConcepts: string[];
  weakTopicDrillTask: LearningCodingTask | null;
  topicPerformance: TopicPerformance[];
  recommendedChallenge: RecommendedChallenge;
  selectedChallengeId: string;
  setSelectedChallengeId: (id: string) => void;
  openChallenge: (challengeId: string) => void;
  selectedLearningDayId: string;
  setSelectedLearningDayId: (dayId: string) => void;
  selectedLearningTaskId: string | null;
  setSelectedLearningTaskId: (taskId: string | null) => void;
  openLearningDay: (dayId: string, taskId?: string) => void;
  learningLevel: string;
  currentPhase: string;
  overallProgressPct: number;
  conversations: MentorConversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  createConversation: (title?: string) => MentorConversation;
  appendMessageToConversation: (convId: string, message: ChatMessage) => Promise<void>;
  deleteConversation: (convId: string) => Promise<void>;
  learningPlans: GeneratedLearningPlan[];
  saveLearningPlan: (plan: GeneratedLearningPlan) => Promise<void>;
  togglePlanStep: (planId: string, stepIndex: number) => Promise<void>;
  settings: WorkspaceSettings;
  updateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  sendToMentorForReview: (sql: string, databaseName: string, errorOrContext?: string) => void;
  pendingMentorPrefill: { sql: string; databaseName: string; prompt?: string } | null;
  clearPendingMentorPrefill: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const INITIAL_SQL_TAB: QueryTab = {
  id: 'tab_welcome',
  title: 'Sales Analysis.sql',
  databaseName: 'SalesDB',
  sql: `-- SQLite 3 (WebAssembly) · Local Practice Workspace
-- Press Ctrl+Enter (or click Run) to execute

SELECT
  c.category_name,
  COUNT(DISTINCT o.order_id) AS orders,
  SUM(od.quantity) AS units_sold,
  ROUND(SUM(od.quantity * od.unit_price), 2) AS gross_revenue
FROM OrderDetails od
JOIN Orders o ON od.order_id = o.order_id
JOIN Products p ON od.product_id = p.product_id
JOIN Categories c ON p.category_id = c.category_id
WHERE o.status IN ('Completed', 'Shipped')
GROUP BY c.category_name
ORDER BY gross_revenue DESC;`,
  isDirty: false,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(PRACTICE_CHALLENGES[0].id);
  const [selectedLearningDayId, setSelectedLearningDayId] = useState<string>(ALL_PLAN_DAYS[0].id);
  const [selectedLearningTaskId, setSelectedLearningTaskId] = useState<string | null>(
    ALL_PLAN_DAYS[0].tasks[0]?.id ?? null
  );
  const [databases, setDatabases] = useState<string[]>([]);
  const [activeDatabase, setActiveDatabaseState] = useState<string>('SalesDB');
  const [inspections, setInspections] = useState<Record<string, DatabaseInspection>>({});

  const [tabs, setTabs] = useState<QueryTab[]>([INITIAL_SQL_TAB]);
  const [activeTabId, setActiveTabIdState] = useState<string>(INITIAL_SQL_TAB.id);
  const [studioCenterMode, setStudioCenterMode] = useState<StudioCenterMode>({ type: 'editor' });
  const [lastExecution, setLastExecution] = useState<QueryExecutionResult | null>(null);

  const [history, setHistory] = useState<QueryHistoryEntry[]>([]);
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>([]);
  const [importedDatasets, setImportedDatasets] = useState<ImportedDatasetMeta[]>([]);
  const [progress, setProgress] = useState<LearningProgressState>({
    completedLessonIds: [],
    completedCodingTaskIds: [],
    reviewedDayIds: [],
    masteredDayIds: [],
    completedChallengeIds: [],
    completedProjectIds: [],
    completedProjectSteps: {},
    attempts: [],
    streakDays: 1,
    lastActiveDate: new Date().toISOString().slice(0, 10),
    activityDates: [new Date().toISOString().slice(0, 10)],
    interviewScores: [],
  });
  const [conversations, setConversations] = useState<MentorConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [learningPlans, setLearningPlans] = useState<GeneratedLearningPlan[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>({
    theme: 'dark',
    editorFontSize: 13,
    editorTabSize: 2,
    autocompleteEnabled: true,
    educationalMode: true,
    learnerName: 'Analyst Learner',
    targetRole: 'Data / BI Analyst',
  });
  const [pendingMentorPrefill, setPendingMentorPrefill] = useState<{
    sql: string;
    databaseName: string;
    prompt?: string;
  } | null>(null);

  const rebuildInspections = useCallback(() => {
    const names = sqliteEngine.listDatabaseNames();
    setDatabases(names);
    const next: Record<string, DatabaseInspection> = {};
    for (const n of names) {
      const insp = sqliteEngine.inspectDatabase(n);
      if (insp) next[n] = insp;
    }
    setInspections(next);
  }, []);

  // Initialize SQLite WASM & load IndexedDB workspace
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await sqliteEngine.init();
        const storedDbs = await indexedDbStore.listDatabases();

        if (storedDbs.length === 0) {
          const salesMeta = sqliteEngine.createDatabase(
            'SalesDB',
            'E-commerce retail sales, products, customers, orders, and payments.',
            true,
            buildSalesDbSql()
          );
          const hrMeta = sqliteEngine.createDatabase(
            'HRDB',
            'Employee directory, departments, job roles, salary history, and attendance.',
            true,
            buildHrDbSql()
          );
          const mktMeta = sqliteEngine.createDatabase(
            'MarketingDB',
            'Marketing channels, campaigns, ad spend, leads, and conversions.',
            true,
            buildMarketingDbSql()
          );

          await Promise.all([
            indexedDbStore.saveDatabase({
              name: salesMeta.name,
              metadata: salesMeta,
              binary: sqliteEngine.exportDatabaseBinary(salesMeta.name),
            }),
            indexedDbStore.saveDatabase({
              name: hrMeta.name,
              metadata: hrMeta,
              binary: sqliteEngine.exportDatabaseBinary(hrMeta.name),
            }),
            indexedDbStore.saveDatabase({
              name: mktMeta.name,
              metadata: mktMeta,
              binary: sqliteEngine.exportDatabaseBinary(mktMeta.name),
            }),
          ]);
        } else {
          for (const rec of storedDbs) {
            sqliteEngine.loadDatabaseFromBinary(rec.metadata, rec.binary);
          }
        }

        const bundle = await indexedDbStore.loadWorkspaceBundle();
        if (cancelled) return;

        // Update daily streak if new day
        const today = new Date().toISOString().slice(0, 10);
        const updatedProgress = { ...bundle.progress };
        if (updatedProgress.lastActiveDate !== today) {
          const prevDate = new Date(`${updatedProgress.lastActiveDate}T00:00:00Z`);
          const currDate = new Date(`${today}T00:00:00Z`);
          const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
          updatedProgress.streakDays = diffDays === 1 ? updatedProgress.streakDays + 1 : 1;
          updatedProgress.lastActiveDate = today;
          if (!updatedProgress.activityDates.includes(today)) {
            updatedProgress.activityDates = [...updatedProgress.activityDates.slice(-29), today];
          }
          await indexedDbStore.setStateValue('learning_progress', updatedProgress);
        }

        setHistory(bundle.history);
        setSavedQueries(bundle.savedQueries);
        setImportedDatasets(bundle.importedDatasets);
        setProgress(updatedProgress);
        setConversations(bundle.conversations);
        if (bundle.conversations.length > 0) {
          setActiveConversationId(bundle.conversations[0].id);
        }
        setLearningPlans(bundle.learningPlans);
        setSettings(bundle.settings);

        const names = sqliteEngine.listDatabaseNames();
        if (names.length > 0 && !names.includes('SalesDB')) {
          setActiveDatabaseState(names[0]);
          setTabs((prev) =>
            prev.map((t) => (!names.includes(t.databaseName) ? { ...t, databaseName: names[0] } : t))
          );
        }
        rebuildInspections();
        setReady(true);
      } catch (err) {
        if (!cancelled) {
          setInitError(err instanceof Error ? err.message : String(err));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rebuildInspections]);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const persistDatabase = useCallback(async (name: string) => {
    const meta = sqliteEngine.getDatabaseMetadata(name);
    if (!meta) return;
    const binary = sqliteEngine.exportDatabaseBinary(name);
    await indexedDbStore.saveDatabase({ name, metadata: meta, binary });
  }, []);

  const refreshExplorer = useCallback(
    (targetDb?: string) => {
      rebuildInspections();
      if (targetDb) {
        void persistDatabase(targetDb);
      }
    },
    [persistDatabase, rebuildInspections]
  );

  const setActiveDatabase = useCallback(
    (dbName: string) => {
      setActiveDatabaseState(dbName);
      if (!dbName) return;
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTabId ? { ...t, databaseName: dbName } : t))
      );
    },
    [activeTabId]
  );

  const setActiveTabId = useCallback(
    (id: string) => {
      setActiveTabIdState(id);
      const target = tabs.find((t) => t.id === id);
      if (target?.databaseName) {
        setActiveDatabaseState(target.databaseName);
      }
    },
    [tabs]
  );

  const createDatabase = useCallback(
    async (name: string, description: string) => {
      const meta = sqliteEngine.createDatabase(name, description, false);
      await indexedDbStore.saveDatabase({
        name: meta.name,
        metadata: meta,
        binary: sqliteEngine.exportDatabaseBinary(meta.name),
      });
      rebuildInspections();
      setActiveDatabase(meta.name);
      setStudioCenterMode({ type: 'editor' });
    },
    [rebuildInspections, setActiveDatabase]
  );

  const renameDatabase = useCallback(
    async (oldName: string, newName: string) => {
      const updated = sqliteEngine.renameDatabase(oldName, newName);
      await indexedDbStore.deleteDatabase(oldName);
      await indexedDbStore.saveDatabase({
        name: updated.name,
        metadata: updated,
        binary: sqliteEngine.exportDatabaseBinary(updated.name),
      });
      if (activeDatabase === oldName) {
        setActiveDatabaseState(updated.name);
      }
      setTabs((prev) =>
        prev.map((t) => (t.databaseName === oldName ? { ...t, databaseName: updated.name } : t))
      );
      setStudioCenterMode((prev) =>
        prev.type === 'table_viewer' && prev.databaseName === oldName
          ? { ...prev, databaseName: updated.name }
          : prev
      );
      rebuildInspections();
    },
    [activeDatabase, rebuildInspections]
  );

  const deleteDatabase = useCallback(
    async (name: string) => {
      sqliteEngine.deleteDatabase(name);
      await indexedDbStore.deleteDatabase(name);
      const remaining = sqliteEngine.listDatabaseNames();
      const fallbackDb = remaining[0] || '';
      if (activeDatabase === name) {
        setActiveDatabaseState(fallbackDb);
      }
      setTabs((prev) =>
        prev.map((t) => (t.databaseName === name ? { ...t, databaseName: fallbackDb } : t))
      );
      setStudioCenterMode((prev) =>
        prev.type === 'table_viewer' && prev.databaseName === name ? { type: 'editor' } : prev
      );
      rebuildInspections();
    },
    [activeDatabase, rebuildInspections]
  );

  const ensureAutoSalesDb = useCallback(async () => {
    if (sqliteEngine.getDatabaseMetadata('AutoSalesDB')) return;
    const meta = sqliteEngine.createDatabase(
      'AutoSalesDB',
      'Automotive dealership network, vehicles, salespeople, and vehicle sales.',
      true,
      buildAutoSalesDbSql()
    );
    await indexedDbStore.saveDatabase({
      name: meta.name,
      metadata: meta,
      binary: sqliteEngine.exportDatabaseBinary(meta.name),
    });
    rebuildInspections();
  }, [rebuildInspections]);

  const resetSampleDatabases = useCallback(async () => {
    const samples: Array<[string, string, () => string]> = [
      ['SalesDB', 'E-commerce retail sales, products, customers, orders, and payments.', buildSalesDbSql],
      ['HRDB', 'Employee directory, departments, job roles, salary history, and attendance.', buildHrDbSql],
      ['MarketingDB', 'Marketing channels, campaigns, ad spend, leads, and conversions.', buildMarketingDbSql],
    ];
    for (const [name, desc, builder] of samples) {
      if (sqliteEngine.getDatabaseMetadata(name)) {
        sqliteEngine.deleteDatabase(name);
      }
      const meta = sqliteEngine.createDatabase(name, desc, true, builder());
      await indexedDbStore.saveDatabase({
        name: meta.name,
        metadata: meta,
        binary: sqliteEngine.exportDatabaseBinary(meta.name),
      });
    }
    rebuildInspections();
    setActiveDatabase('SalesDB');
  }, [rebuildInspections, setActiveDatabase]);

  const executeSql = useCallback(
    async (databaseName: string, sql: string): Promise<QueryExecutionResult> => {
      const res = sqliteEngine.executeQuery(databaseName, sql);
      setLastExecution(res);

      // Persist database whenever any executed statement performed DDL or DML (even if a subsequent statement failed)
      const hadMutation = res.statementResults.some(
        (s) => !s.isSelect || /\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|REPLACE)\b/i.test(s.statement)
      );
      if (hadMutation) {
        await persistDatabase(databaseName);
        rebuildInspections();
      }

      const totalRows = res.statementResults.reduce((acc, s) => acc + s.rowCount, 0);
      const entry: QueryHistoryEntry = {
        id: res.id,
        databaseName,
        sql: sql.trim(),
        status: res.success ? 'success' : 'error',
        durationMs: res.durationMs,
        rowCount: totalRows,
        errorMessage: res.errorMessage,
        executedAt: res.executedAt,
      };
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 100);
        void indexedDbStore.setStateValue('query_history', next);
        return next;
      });

      return res;
    },
    [persistDatabase, rebuildInspections]
  );

  const addTab = useCallback(
    (initial?: Partial<QueryTab>) => {
      const id = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nextTab: QueryTab = {
        id,
        title: initial?.title || `Query ${tabs.length + 1}.sql`,
        databaseName: initial?.databaseName || activeDatabase || 'SalesDB',
        sql: initial?.sql ?? '',
        savedQueryId: initial?.savedQueryId,
        isDirty: false,
      };
      setTabs((prev) => [...prev, nextTab]);
      setActiveTabIdState(id);
      if (nextTab.databaseName) {
        setActiveDatabaseState(nextTab.databaseName);
      }
      setStudioCenterMode({ type: 'editor' });
      return id;
    },
    [activeDatabase, tabs.length]
  );

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.findIndex((t) => t.id === id);
        const filtered = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const nextTab = filtered[Math.max(0, idx - 1)] || filtered[0];
          if (nextTab) {
            setActiveTabIdState(nextTab.id);
            if (nextTab.databaseName) setActiveDatabaseState(nextTab.databaseName);
          }
        }
        return filtered;
      });
    },
    [activeTabId]
  );

  const updateTab = useCallback((id: string, patch: Partial<QueryTab>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const openSqlInStudio = useCallback(
    (sql: string, databaseName?: string, title?: string) => {
      const db = databaseName || activeDatabase || 'SalesDB';
      if (db) setActiveDatabaseState(db);
      addTab({
        title: title || 'Practice Query.sql',
        databaseName: db,
        sql,
      });
      setActiveNav('studio');
    },
    [activeDatabase, addTab]
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await indexedDbStore.setStateValue('query_history', []);
  }, []);

  const saveQuery = useCallback(
    async (name: string, databaseName: string, sql: string, existingId?: string): Promise<SavedQuery> => {
      const now = new Date().toISOString();
      const existing = existingId ? savedQueries.find((q) => q.id === existingId) : undefined;
      const savedItem: SavedQuery = existing
        ? { ...existing, name, databaseName, sql, updatedAt: now }
        : {
            id: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name,
            databaseName,
            sql,
            createdAt: now,
            updatedAt: now,
          };

      const next = existing
        ? savedQueries.map((q) => (q.id === existing.id ? savedItem : q))
        : [savedItem, ...savedQueries];

      setSavedQueries(next);
      await indexedDbStore.setStateValue('saved_queries', next);
      return savedItem;
    },
    [savedQueries]
  );

  const deleteSavedQuery = useCallback(async (id: string) => {
    setSavedQueries((prev) => {
      const next = prev.filter((q) => q.id !== id);
      void indexedDbStore.setStateValue('saved_queries', next);
      return next;
    });
  }, []);

  const recordImportedDataset = useCallback(async (meta: ImportedDatasetMeta) => {
    setImportedDatasets((prev) => {
      const next = [meta, ...prev];
      void indexedDbStore.setStateValue('imported_datasets', next);
      return next;
    });
  }, []);

  const markLessonCompleted = useCallback(async (lessonId: string, completed = true) => {
    setProgress((prev) => {
      const set = new Set(prev.completedLessonIds);
      if (completed) set.add(lessonId);
      else set.delete(lessonId);
      const next: LearningProgressState = {
        ...prev,
        completedLessonIds: Array.from(set),
      };
      void indexedDbStore.setStateValue('learning_progress', next);
      return next;
    });
  }, []);

  const markDayReviewed = useCallback(async (dayId: string) => {
    setProgress((prev) => {
      const reviewed = new Set(prev.reviewedDayIds || []);
      if (reviewed.has(dayId)) return prev;
      reviewed.add(dayId);
      const next: LearningProgressState = {
        ...prev,
        reviewedDayIds: Array.from(reviewed),
      };
      void indexedDbStore.setStateValue('learning_progress', next);
      return next;
    });
  }, []);

  const recordLearningTaskAttempt = useCallback(
    async ({
      task,
      day,
      sql,
      evaluation,
    }: {
      task: LearningCodingTask;
      day: LearningPlanDay;
      sql: string;
      evaluation: EvaluationResult;
    }) => {
      const attempt: ExerciseAttempt = {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        challengeId: task.id,
        databaseName: task.database,
        sql,
        passed: evaluation.passed,
        scores: evaluation.scores,
        feedback: evaluation.feedback,
        attemptedAt: new Date().toISOString(),
      };

      setProgress((prev) => {
        const completedTaskSet = new Set(prev.completedCodingTaskIds || []);
        if (evaluation.passed) {
          completedTaskSet.add(task.id);
        }

        const reviewedSet = new Set(prev.reviewedDayIds || []);
        reviewedSet.add(day.id);

        const masteredSet = new Set(prev.masteredDayIds || []);
        const lessonSet = new Set(prev.completedLessonIds || []);

        const allDayTasksPassed = day.tasks.every((t) => completedTaskSet.has(t.id));
        if (allDayTasksPassed) {
          masteredSet.add(day.id);
          for (const lid of day.mappedLessonIds) {
            lessonSet.add(lid);
          }
        }

        const next: LearningProgressState = {
          ...prev,
          completedCodingTaskIds: Array.from(completedTaskSet),
          reviewedDayIds: Array.from(reviewedSet),
          masteredDayIds: Array.from(masteredSet),
          completedLessonIds: Array.from(lessonSet),
          attempts: [attempt, ...prev.attempts].slice(0, 200),
        };
        void indexedDbStore.setStateValue('learning_progress', next);
        return next;
      });
    },
    []
  );

  const recordChallengeAttempt = useCallback(async (attempt: ExerciseAttempt) => {
    setProgress((prev) => {
      const completedSet = new Set(prev.completedChallengeIds);
      if (attempt.passed) completedSet.add(attempt.challengeId);
      const next: LearningProgressState = {
        ...prev,
        completedChallengeIds: Array.from(completedSet),
        attempts: [attempt, ...prev.attempts].slice(0, 200),
      };
      void indexedDbStore.setStateValue('learning_progress', next);
      return next;
    });
  }, []);

  const markProjectStepCompleted = useCallback(
    async (projectId: string, stepId: string, totalSteps: number) => {
      setProgress((prev) => {
        const existingSteps = new Set(prev.completedProjectSteps[projectId] || []);
        existingSteps.add(stepId);
        const updatedSteps = Array.from(existingSteps);
        const completedProjSet = new Set(prev.completedProjectIds);
        if (updatedSteps.length >= totalSteps) {
          completedProjSet.add(projectId);
        }
        const next: LearningProgressState = {
          ...prev,
          completedProjectSteps: {
            ...prev.completedProjectSteps,
            [projectId]: updatedSteps,
          },
          completedProjectIds: Array.from(completedProjSet),
        };
        void indexedDbStore.setStateValue('learning_progress', next);
        return next;
      });
    },
    []
  );

  const recordInterviewScore = useCallback(async (title: string, score: number) => {
    setProgress((prev) => {
      const entry = {
        id: `iv_${Date.now()}`,
        title,
        score: Math.max(0, Math.min(100, Math.round(score))),
        date: new Date().toISOString(),
      };
      const next: LearningProgressState = {
        ...prev,
        interviewScores: [entry, ...prev.interviewScores].slice(0, 50),
      };
      void indexedDbStore.setStateValue('learning_progress', next);
      return next;
    });
  }, []);

  const resetLearningProgress = useCallback(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const fresh: LearningProgressState = {
      completedLessonIds: [],
      completedCodingTaskIds: [],
      reviewedDayIds: [],
      masteredDayIds: [],
      completedChallengeIds: [],
      completedProjectIds: [],
      completedProjectSteps: {},
      attempts: [],
      streakDays: 1,
      lastActiveDate: today,
      activityDates: [today],
      interviewScores: [],
    };
    setProgress(fresh);
    await indexedDbStore.setStateValue('learning_progress', fresh);
  }, []);

  const createConversation = useCallback((title = 'SQL Mentoring Session'): MentorConversation => {
    const now = new Date().toISOString();
    const conv: MentorConversation = {
      id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    setConversations((prev) => {
      const next = [conv, ...prev];
      void indexedDbStore.setStateValue('mentor_conversations', next);
      return next;
    });
    setActiveConversationId(conv.id);
    return conv;
  }, []);

  const appendMessageToConversation = useCallback(async (convId: string, message: ChatMessage) => {
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== convId) return c;
        const nextTitle =
          c.messages.length === 0 && message.role === 'user'
            ? message.content.slice(0, 42) + (message.content.length > 42 ? '…' : '')
            : c.title;
        return {
          ...c,
          title: nextTitle,
          messages: [...c.messages, message],
          updatedAt: new Date().toISOString(),
        };
      });
      void indexedDbStore.setStateValue('mentor_conversations', next);
      return next;
    });
  }, []);

  const deleteConversation = useCallback(
    async (convId: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== convId);
        void indexedDbStore.setStateValue('mentor_conversations', next);
        if (activeConversationId === convId) {
          setActiveConversationId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeConversationId]
  );

  const saveLearningPlan = useCallback(async (plan: GeneratedLearningPlan) => {
    setLearningPlans((prev) => {
      const next = [plan, ...prev];
      void indexedDbStore.setStateValue('learning_plans', next);
      return next;
    });
  }, []);

  const togglePlanStep = useCallback(async (planId: string, stepIndex: number) => {
    setLearningPlans((prev) => {
      const next = prev.map((p) => {
        if (p.id !== planId) return p;
        const set = new Set(p.completedStepIndexes);
        if (set.has(stepIndex)) set.delete(stepIndex);
        else set.add(stepIndex);
        return { ...p, completedStepIndexes: Array.from(set) };
      });
      void indexedDbStore.setStateValue('learning_plans', next);
      return next;
    });
  }, []);

  const updateSettings = useCallback(async (patch: Partial<WorkspaceSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void indexedDbStore.setStateValue('workspace_settings', next);
      return next;
    });
  }, []);

  const sendToMentorForReview = useCallback((sql: string, databaseName: string, errorOrContext?: string) => {
    setPendingMentorPrefill({ sql, databaseName, prompt: errorOrContext });
    setActiveNav('mentor');
  }, []);

  const clearPendingMentorPrefill = useCallback(() => {
    setPendingMentorPrefill(null);
  }, []);

  const openChallenge = useCallback((challengeId: string) => {
    setSelectedChallengeId(challengeId);
    setActiveNav('challenges');
  }, []);

  const openLearningDay = useCallback((dayId: string, taskId?: string) => {
    setSelectedLearningDayId(dayId);
    setSelectedLearningTaskId(taskId ?? null);
    setActiveNav('curriculum');
  }, []);

  // Progress strictly tracks verified SQL coding tasks + graded practice challenges
  const overallProgressPct = useMemo(() => {
    const totalTasks = TOTAL_LEARNING_TASKS + PRACTICE_CHALLENGES.length;
    const completedLearning = (progress.completedCodingTaskIds || []).length;
    const done = completedLearning + progress.completedChallengeIds.length;
    return totalTasks === 0 ? 0 : Math.min(100, Math.round((done / totalTasks) * 100));
  }, [progress.completedChallengeIds.length, progress.completedCodingTaskIds]);

  const learningLevel = useMemo(() => {
    if (overallProgressPct >= 80) return 'Job-Ready Data Analyst';
    if (overallProgressPct >= 50) return 'Intermediate SQL Analyst';
    if (overallProgressPct >= 20) return 'Junior SQL Analyst';
    return 'Foundational Learner';
  }, [overallProgressPct]);

  const currentPhase = useMemo(() => {
    const masteredSet = new Set(progress.masteredDayIds || []);
    for (const week of SIX_WEEK_PLAN) {
      const allDaysMastered = week.days.every((d) => masteredSet.has(d.id));
      if (!allDaysMastered) {
        return `Week ${week.weekNumber} · ${week.title}`;
      }
    }
    return '6-Week Job-Ready SQL Complete';
  }, [progress.masteredDayIds]);

  const topicPerformance: TopicPerformance[] = useMemo(() => {
    const stats = new Map<
      string,
      { attempts: number; passed: number; failed: number; scoreSum: number }
    >();
    for (const att of progress.attempts) {
      const ch =
        PRACTICE_CHALLENGES.find((c) => c.id === att.challengeId) ||
        LEARNING_TASK_BY_ID[att.challengeId];
      if (!ch) continue;
      for (const concept of ch.concepts) {
        const cur = stats.get(concept) || { attempts: 0, passed: 0, failed: 0, scoreSum: 0 };
        cur.attempts += 1;
        if (att.passed) cur.passed += 1;
        else cur.failed += 1;
        cur.scoreSum += att.scores.overall;
        stats.set(concept, cur);
      }
    }
    return Array.from(stats.entries())
      .map(([concept, s]) => ({
        concept,
        attempts: s.attempts,
        passed: s.passed,
        failed: s.failed,
        accuracyPct: Math.round((s.passed / s.attempts) * 100),
        averageScore: Math.round(s.scoreSum / s.attempts),
      }))
      .sort((a, b) => a.accuracyPct - b.accuracyPct || b.failed - a.failed || a.averageScore - b.averageScore);
  }, [progress.attempts]);

  const weakConcepts = useMemo(() => {
    return topicPerformance
      .filter((t) => t.failed > 0 && t.accuracyPct < 80)
      .slice(0, 6)
      .map((t) => t.concept);
  }, [topicPerformance]);

  const weakTopicDrillTask = useMemo(() => {
    if (weakConcepts.length === 0) return null;
    const completedSet = new Set(progress.completedCodingTaskIds || []);
    for (const wc of weakConcepts) {
      const unsolved = ALL_LEARNING_TASKS.find(
        (t) => t.concepts.includes(wc) && !completedSet.has(t.id)
      );
      if (unsolved) return unsolved;
    }
    for (const wc of weakConcepts) {
      const anyMatch = ALL_LEARNING_TASKS.find((t) => t.concepts.includes(wc));
      if (anyMatch) return anyMatch;
    }
    return null;
  }, [progress.completedCodingTaskIds, weakConcepts]);

  const recommendedChallenge: RecommendedChallenge = useMemo(() => {
    const solvedSet = new Set(progress.completedChallengeIds);
    const unsolved = PRACTICE_CHALLENGES.filter((c) => !solvedSet.has(c.id));

    if (weakConcepts.length > 0 && unsolved.length > 0) {
      for (const weakConcept of weakConcepts) {
        const match = unsolved.find((c) => c.concepts.includes(weakConcept));
        if (match) {
          const perf = topicPerformance.find((t) => t.concept === weakConcept);
          return {
            challenge: match,
            targetConcept: weakConcept,
            reason: perf
              ? `Targets weak area: ${weakConcept} (${perf.accuracyPct}% pass rate across ${perf.attempts} ${
                  perf.attempts === 1 ? 'attempt' : 'attempts'
                })`
              : `Targets weak area: ${weakConcept}`,
          };
        }
      }
    }

    // Next priority: unsolved challenge in the learner's current curriculum module
    const activeMod =
      SQL_CURRICULUM.find((m) => m.lessons.some((l) => !progress.completedLessonIds.includes(l.id))) ||
      SQL_CURRICULUM[0];
    if (unsolved.length > 0) {
      const modMatch = unsolved.find((c) => c.moduleId === activeMod.id);
      if (modMatch) {
        return {
          challenge: modMatch,
          reason: `Aligned with Module ${activeMod.number}: ${activeMod.title}`,
        };
      }
      return {
        challenge: unsolved[0],
        reason: `Next unsolved challenge in Module ${unsolved[0].moduleNumber}: ${unsolved[0].moduleTitle}`,
      };
    }

    // If all challenges solved, recommend revisiting weak concept or interview mastery
    const fallback =
      PRACTICE_CHALLENGES.find((c) => weakConcepts.some((wc) => c.concepts.includes(wc))) ||
      PRACTICE_CHALLENGES.find((c) => c.difficulty === 'Interview') ||
      PRACTICE_CHALLENGES[0];
    return {
      challenge: fallback,
      targetConcept: weakConcepts[0],
      reason: weakConcepts[0]
        ? `All challenges solved — reinforce ${weakConcepts[0]} for higher fluency`
        : 'All challenges solved — sharpen speed on Interview patterns',
    };
  }, [progress.completedChallengeIds, progress.completedLessonIds, topicPerformance, weakConcepts]);

  const value: AppContextValue = {
    ready,
    initError,
    activeNav,
    setActiveNav,
    databases,
    activeDatabase,
    setActiveDatabase,
    inspections,
    refreshExplorer,
    createDatabase,
    renameDatabase,
    deleteDatabase,
    ensureAutoSalesDb,
    persistDatabase,
    resetSampleDatabases,
    tabs,
    activeTabId,
    setActiveTabId,
    addTab,
    closeTab,
    updateTab,
    studioCenterMode,
    setStudioCenterMode,
    lastExecution,
    executeSql,
    openSqlInStudio,
    history,
    clearHistory,
    savedQueries,
    saveQuery,
    deleteSavedQuery,
    importedDatasets,
    recordImportedDataset,
    progress,
    markLessonCompleted,
    markDayReviewed,
    recordLearningTaskAttempt,
    recordChallengeAttempt,
    markProjectStepCompleted,
    recordInterviewScore,
    resetLearningProgress,
    weakConcepts,
    weakTopicDrillTask,
    topicPerformance,
    recommendedChallenge,
    selectedChallengeId,
    setSelectedChallengeId,
    openChallenge,
    selectedLearningDayId,
    setSelectedLearningDayId,
    selectedLearningTaskId,
    setSelectedLearningTaskId,
    openLearningDay,
    learningLevel,
    currentPhase,
    overallProgressPct,
    conversations,
    activeConversationId,
    setActiveConversationId,
    createConversation,
    appendMessageToConversation,
    deleteConversation,
    learningPlans,
    saveLearningPlan,
    togglePlanStep,
    settings,
    updateSettings,
    sendToMentorForReview,
    pendingMentorPrefill,
    clearPendingMentorPrefill,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
