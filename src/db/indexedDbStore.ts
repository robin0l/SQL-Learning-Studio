import type {
  DatabaseMetadata,
  GeneratedLearningPlan,
  ImportedDatasetMeta,
  LearningProgressState,
  MentorConversation,
  QueryHistoryEntry,
  SavedQuery,
  WorkspaceSettings,
} from './types';

const DB_NAME = 'sql_learning_studio_idb';
const DB_VERSION = 1;

const STORE_DATABASES = 'databases';
const STORE_APP_STATE = 'app_state';

export interface StoredDatabaseRecord {
  name: string;
  metadata: DatabaseMetadata;
  binary: Uint8Array;
}

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DATABASES)) {
        db.createObjectStore(STORE_DATABASES, { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains(STORE_APP_STATE)) {
        db.createObjectStore(STORE_APP_STATE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export const indexedDbStore = {
  async listDatabases(): Promise<StoredDatabaseRecord[]> {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATABASES, 'readonly');
      const store = tx.objectStore(STORE_DATABASES);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredDatabaseRecord[]) || []);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  },

  async saveDatabase(record: StoredDatabaseRecord): Promise<void> {
    await withStore(STORE_DATABASES, 'readwrite', (store) => store.put(record));
  },

  async deleteDatabase(name: string): Promise<void> {
    await withStore(STORE_DATABASES, 'readwrite', (store) => store.delete(name));
  },

  async clearAllDatabases(): Promise<void> {
    await withStore(STORE_DATABASES, 'readwrite', (store) => store.clear());
  },

  async getStateValue<T>(key: string, fallback: T): Promise<T> {
    try {
      const val = await withStore<T | undefined>(STORE_APP_STATE, 'readonly', (store) => store.get(key));
      return val === undefined ? fallback : val;
    } catch {
      return fallback;
    }
  },

  async setStateValue<T>(key: string, value: T): Promise<void> {
    await withStore(STORE_APP_STATE, 'readwrite', (store) => store.put(value, key));
  },

  async loadWorkspaceBundle(): Promise<{
    history: QueryHistoryEntry[];
    savedQueries: SavedQuery[];
    importedDatasets: ImportedDatasetMeta[];
    progress: LearningProgressState;
    conversations: MentorConversation[];
    learningPlans: GeneratedLearningPlan[];
    settings: WorkspaceSettings;
  }> {
    const today = new Date().toISOString().slice(0, 10);
    const defaultProgress: LearningProgressState = {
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
    const defaultSettings: WorkspaceSettings = {
      theme: 'dark',
      editorFontSize: 13,
      editorTabSize: 2,
      autocompleteEnabled: true,
      educationalMode: true,
      learnerName: 'Analyst Learner',
      targetRole: 'Data / BI Analyst',
    };

    const [history, savedQueries, importedDatasets, rawProgress, conversations, learningPlans, settings] =
      await Promise.all([
        this.getStateValue<QueryHistoryEntry[]>('query_history', []),
        this.getStateValue<SavedQuery[]>('saved_queries', []),
        this.getStateValue<ImportedDatasetMeta[]>('imported_datasets', []),
        this.getStateValue<Partial<LearningProgressState>>('learning_progress', defaultProgress),
        this.getStateValue<MentorConversation[]>('mentor_conversations', []),
        this.getStateValue<GeneratedLearningPlan[]>('learning_plans', []),
        this.getStateValue<WorkspaceSettings>('workspace_settings', defaultSettings),
      ]);

    const progress: LearningProgressState = {
      ...defaultProgress,
      ...rawProgress,
      completedLessonIds: rawProgress.completedLessonIds ?? [],
      completedCodingTaskIds: rawProgress.completedCodingTaskIds ?? [],
      reviewedDayIds: rawProgress.reviewedDayIds ?? [],
      masteredDayIds: rawProgress.masteredDayIds ?? [],
      completedChallengeIds: rawProgress.completedChallengeIds ?? [],
      completedProjectIds: rawProgress.completedProjectIds ?? [],
      completedProjectSteps: rawProgress.completedProjectSteps ?? {},
      attempts: rawProgress.attempts ?? [],
      activityDates: rawProgress.activityDates ?? [today],
      interviewScores: rawProgress.interviewScores ?? [],
    };

    return {
      history,
      savedQueries,
      importedDatasets,
      progress,
      conversations,
      learningPlans,
      settings,
    };
  },
};
