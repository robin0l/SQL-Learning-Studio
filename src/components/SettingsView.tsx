import { useState } from 'react';
import { Download, RefreshCw, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import { sqliteEngine } from '../db/sqliteEngine';
import { useApp } from '../state/AppContext';

export function SettingsView() {
  const {
    settings,
    updateSettings,
    databases,
    resetSampleDatabases,
    resetLearningProgress,
  } = useApp();

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmResetDb, setConfirmResetDb] = useState(false);
  const [confirmResetProg, setConfirmResetProg] = useState(false);

  const handleExportDb = (dbName: string) => {
    const bytes = sqliteEngine.exportDatabaseBinary(dbName);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dbName}.sqlite`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${dbName}.sqlite`);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B1120]">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-sky-500" /> Workspace Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure appearance, SQL editor preferences, learner profile, and local IndexedDB
            storage.
          </p>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        {/* Learner Profile */}
        <section className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Learner Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                value={settings.learnerName}
                onChange={(e) => void updateSettings({ learnerName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Target Career Role
              </label>
              <select
                value={settings.targetRole}
                onChange={(e) => void updateSettings({ targetRole: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value="Data / BI Analyst">Data / BI Analyst</option>
                <option value="Analytics Engineer">Analytics Engineer</option>
                <option value="Product Analyst">Product Analyst</option>
                <option value="Financial Data Analyst">Financial Data Analyst</option>
              </select>
            </div>
          </div>
        </section>

        {/* Appearance & Editor */}
        <section className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Theme & SQL Editor
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Color Theme
              </label>
              <select
                value={settings.theme}
                onChange={(e) =>
                  void updateSettings({ theme: e.target.value as 'dark' | 'light' })
                }
                className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value="dark">Dark Navy IDE</option>
                <option value="light">Clean Light Mode</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Editor Font Size
              </label>
              <select
                value={settings.editorFontSize}
                onChange={(e) => void updateSettings({ editorFontSize: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value={12}>12 px</option>
                <option value={13}>13 px</option>
                <option value={14}>14 px</option>
                <option value={16}>16 px</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Tab Indentation
              </label>
              <select
                value={settings.editorTabSize}
                onChange={(e) => void updateSettings({ editorTabSize: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value={2}>2 spaces</option>
                <option value={4}>4 spaces</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autocompleteEnabled}
                onChange={(e) => void updateSettings({ autocompleteEnabled: e.target.checked })}
              />
              Enable SQLite keyword, table, and column autocomplete in Monaco Editor
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.educationalMode}
                onChange={(e) => void updateSettings({ educationalMode: e.target.checked })}
              />
              Educational Mode (show Explain Error assistant button on SQL syntax/runtime errors)
            </label>
          </div>
        </section>

        {/* Export & Reset */}
        <section className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Local Databases & Backups
          </h2>

          <div className="flex flex-wrap gap-2">
            {databases.map((db) => (
              <button
                key={db}
                type="button"
                onClick={() => handleExportDb(db)}
                className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-sky-500" /> Export {db}.sqlite
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3">
            {!confirmResetDb ? (
              <button
                type="button"
                onClick={() => setConfirmResetDb(true)}
                className="px-3.5 py-2 rounded border border-amber-500/40 text-amber-600 dark:text-amber-400 text-xs font-medium flex items-center gap-1.5 hover:bg-amber-500/10"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Restore Sample Databases
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-amber-600 dark:text-amber-400">
                  Reset SalesDB, HRDB & MarketingDB to original records?
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await resetSampleDatabases();
                    setConfirmResetDb(false);
                    setStatusMsg('Sample databases restored.');
                  }}
                  className="px-2.5 py-1 rounded bg-amber-600 text-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetDb(false)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}

            {!confirmResetProg ? (
              <button
                type="button"
                onClick={() => setConfirmResetProg(true)}
                className="px-3.5 py-2 rounded border border-rose-500/40 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-1.5 hover:bg-rose-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" /> Reset Learning Progress
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-rose-600 dark:text-rose-400">Clear completed lessons & scores?</span>
                <button
                  type="button"
                  onClick={async () => {
                    await resetLearningProgress();
                    setConfirmResetProg(false);
                    setStatusMsg('Learning progress cleared.');
                  }}
                  className="px-2.5 py-1 rounded bg-rose-600 text-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetProg(false)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
