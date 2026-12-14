import React, { useState } from 'react';
import { Database, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';

export function CreateDatabaseModal({ onClose }: { onClose: () => void }) {
  const { createDatabase } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = name.trim();
    if (!/^[A-Za-z][A-Za-z0-9_]{1,40}$/.test(clean)) {
      setError('Use 2–41 letters, numbers, or underscores starting with a letter.');
      return;
    }
    setSaving(true);
    try {
      await createDatabase(clean, description.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            <Database className="w-4 h-4 text-sky-500" />
            Create Local SQLite Database
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Database Name
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., RetailAnalyticsDB"
              className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Purpose of this database (e.g., Personal BI practice warehouse)"
              className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="p-3 rounded bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div>
              Engine: <span className="font-mono text-slate-800 dark:text-slate-200">SQLite 3 (WebAssembly)</span>
            </div>
            <div>
              Storage:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {(name.trim() || 'new_db').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.sqlite (IndexedDB)
              </span>
            </div>
          </div>

          {error && <div className="text-xs text-rose-500">{error}</div>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white"
            >
              {saving ? 'Creating...' : 'Create Database'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
