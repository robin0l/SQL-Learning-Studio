import { Database, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';

export function DatabasePropertiesModal({
  databaseName,
  onClose,
}: {
  databaseName: string;
  onClose: () => void;
}) {
  const { inspections } = useApp();
  const insp = inspections[databaseName];
  if (!insp) return null;

  const { metadata, tables, views, indexes } = insp;
  const totalRows = tables.reduce((sum, t) => sum + t.rowCount, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            <Database className="w-4 h-4 text-sky-500" />
            Database Properties · {metadata.name}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{metadata.description}</p>

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 tabular-nums">
            <div>
              <div className="text-slate-400">SQL Dialect</div>
              <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                SQLite 3 (WebAssembly)
              </div>
            </div>
            <div>
              <div className="text-slate-400">Logical File</div>
              <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {metadata.logicalFileLabel}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Binary Snapshot Size</div>
              <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {(metadata.byteSize / 1024).toFixed(1)} KB
              </div>
            </div>
            <div>
              <div className="text-slate-400">Persistence Layer</div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Browser IndexedDB</div>
            </div>
            <div>
              <div className="text-slate-400">Objects</div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {tables.length} Tables · {views.length} Views · {indexes.length} Indexes
              </div>
            </div>
            <div>
              <div className="text-slate-400">Total Records</div>
              <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {totalRows.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Created {new Date(metadata.createdAt).toLocaleString()} · Updated{' '}
            {new Date(metadata.updatedAt).toLocaleString()}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium rounded bg-slate-900 dark:bg-slate-800 text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
