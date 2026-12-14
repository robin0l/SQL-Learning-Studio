import React, { useMemo, useState } from 'react';
import { Plus, Table as TableIcon, Trash2, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';

type SqliteColumnType = 'INTEGER' | 'TEXT' | 'REAL' | 'NUMERIC' | 'BLOB';

interface DesignerColumn {
  id: string;
  name: string;
  type: SqliteColumnType;
  isPk: boolean;
  autoIncrement: boolean;
  notNull: boolean;
  unique: boolean;
  defaultValue: string;
  fkTable: string;
  fkColumn: string;
}

function quoteIdent(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

export function TableDesignerModal({
  databaseName,
  onClose,
}: {
  databaseName: string;
  onClose: () => void;
}) {
  const { inspections, executeSql } = useApp();
  const inspection = inspections[databaseName];
  const existingTables = inspection?.tables || [];

  const [tableName, setTableName] = useState('');
  const [columns, setColumns] = useState<DesignerColumn[]>([
    {
      id: 'col_1',
      name: 'id',
      type: 'INTEGER',
      isPk: true,
      autoIncrement: true,
      notNull: true,
      unique: false,
      defaultValue: '',
      fkTable: '',
      fkColumn: '',
    },
    {
      id: 'col_2',
      name: 'name',
      type: 'TEXT',
      isPk: false,
      autoIncrement: false,
      notNull: true,
      unique: false,
      defaultValue: '',
      fkTable: '',
      fkColumn: '',
    },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const addColumn = () => {
    setColumns((prev) => [
      ...prev,
      {
        id: `col_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: `column_${prev.length + 1}`,
        type: 'TEXT',
        isPk: false,
        autoIncrement: false,
        notNull: false,
        unique: false,
        defaultValue: '',
        fkTable: '',
        fkColumn: '',
      },
    ]);
  };

  const updateCol = (id: string, patch: Partial<DesignerColumn>) => {
    setColumns((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (next.autoIncrement && next.type !== 'INTEGER') {
          next.autoIncrement = false;
        }
        if (next.autoIncrement && !next.isPk) {
          next.isPk = true;
        }
        return next;
      })
    );
  };

  const removeCol = (id: string) => {
    if (columns.length <= 1) return;
    setColumns((prev) => prev.filter((c) => c.id !== id));
  };

  const generatedSql = useMemo(() => {
    const cleanTbl = tableName.trim() || 'new_table';
    const pkCols = columns.filter((c) => c.isPk && c.name.trim());
    const useInlinePk = pkCols.length === 1;

    const lines: string[] = [];
    const fkLines: string[] = [];

    for (const c of columns) {
      const colName = c.name.trim() || 'unnamed_col';
      const parts: string[] = [`  ${quoteIdent(colName)}`, c.type];
      if (useInlinePk && c.isPk) {
        parts.push('PRIMARY KEY');
        if (c.autoIncrement && c.type === 'INTEGER') {
          parts.push('AUTOINCREMENT');
        }
      }
      if (c.notNull && !(useInlinePk && c.isPk)) {
        parts.push('NOT NULL');
      }
      if (c.unique && !(useInlinePk && c.isPk)) {
        parts.push('UNIQUE');
      }
      if (c.defaultValue.trim() !== '') {
        const rawDef = c.defaultValue.trim();
        const isNumericOrFn =
          /^-?\d+(\.\d+)?$/.test(rawDef) ||
          /^(CURRENT_TIMESTAMP|CURRENT_DATE|CURRENT_TIME|NULL)$/i.test(rawDef) ||
          (rawDef.startsWith("'") && rawDef.endsWith("'"));
        parts.push(`DEFAULT ${isNumericOrFn ? rawDef : `'${rawDef.replace(/'/g, "''")}'`}`);
      }
      lines.push(parts.join(' '));

      if (c.fkTable && c.fkColumn) {
        fkLines.push(
          `  FOREIGN KEY (${quoteIdent(colName)}) REFERENCES ${quoteIdent(c.fkTable)}(${quoteIdent(c.fkColumn)})`
        );
      }
    }

    if (!useInlinePk && pkCols.length > 1) {
      lines.push(`  PRIMARY KEY (${pkCols.map((c) => quoteIdent(c.name.trim())).join(', ')})`);
    }

    const allClauses = [...lines, ...fkLines];
    return `CREATE TABLE ${quoteIdent(cleanTbl)} (\n${allClauses.join(',\n')}\n);`;
  }, [columns, tableName]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanTbl = tableName.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,60}$/.test(cleanTbl)) {
      setError('Enter a valid table name (letters, numbers, underscores).');
      return;
    }
    if (columns.some((c) => !c.name.trim())) {
      setError('Every column must have a name.');
      return;
    }
    setCreating(true);
    const res = await executeSql(databaseName, generatedSql);
    setCreating(false);
    if (!res.success) {
      setError(res.errorMessage || 'Failed to create table.');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            <TableIcon className="w-4 h-4 text-emerald-500" />
            Table Designer · <span className="font-mono text-sky-500">{databaseName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="w-72 space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Table Name
              </label>
              <input
                type="text"
                autoFocus
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="e.g., CustomerNotes"
                className="w-full px-3 py-2 text-sm font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <button
              type="button"
              onClick={addColumn}
              className="px-3 py-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Column
            </button>
          </div>

          {/* Columns Definition Table */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-2.5 py-2">Column Name</th>
                  <th className="px-2.5 py-2">Type</th>
                  <th className="px-2 py-2 text-center">PK</th>
                  <th className="px-2 py-2 text-center">AI</th>
                  <th className="px-2 py-2 text-center">Not Null</th>
                  <th className="px-2 py-2 text-center">Unique</th>
                  <th className="px-2.5 py-2">Default</th>
                  <th className="px-2.5 py-2">Foreign Key</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {columns.map((col) => {
                  const refTbl = existingTables.find((t) => t.name === col.fkTable);
                  return (
                    <tr key={col.id} className="bg-white dark:bg-slate-900">
                      <td className="p-2">
                        <input
                          type="text"
                          value={col.name}
                          onChange={(e) => updateCol(col.id, { name: e.target.value })}
                          className="w-36 px-2 py-1 font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={col.type}
                          onChange={(e) =>
                            updateCol(col.id, { type: e.target.value as SqliteColumnType })
                          }
                          className="px-2 py-1 font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        >
                          <option value="INTEGER">INTEGER</option>
                          <option value="TEXT">TEXT</option>
                          <option value="REAL">REAL</option>
                          <option value="NUMERIC">NUMERIC</option>
                          <option value="BLOB">BLOB</option>
                        </select>
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={col.isPk}
                          onChange={(e) => updateCol(col.id, { isPk: e.target.checked })}
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          disabled={col.type !== 'INTEGER'}
                          checked={col.autoIncrement}
                          title="AUTOINCREMENT requires INTEGER PRIMARY KEY"
                          onChange={(e) => updateCol(col.id, { autoIncrement: e.target.checked })}
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={col.notNull}
                          onChange={(e) => updateCol(col.id, { notNull: e.target.checked })}
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={col.unique}
                          onChange={(e) => updateCol(col.id, { unique: e.target.checked })}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={col.defaultValue}
                          onChange={(e) => updateCol(col.id, { defaultValue: e.target.value })}
                          placeholder="e.g., 0 or 'Active'"
                          className="w-28 px-2 py-1 font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1">
                          <select
                            value={col.fkTable}
                            onChange={(e) =>
                              updateCol(col.id, {
                                fkTable: e.target.value,
                                fkColumn:
                                  existingTables.find((t) => t.name === e.target.value)?.columns[0]
                                    ?.name || '',
                              })
                            }
                            className="w-28 px-1.5 py-1 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                          >
                            <option value="">None</option>
                            {existingTables.map((t) => (
                              <option key={t.name} value={t.name}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          {refTbl && (
                            <select
                              value={col.fkColumn}
                              onChange={(e) => updateCol(col.id, { fkColumn: e.target.value })}
                              className="w-24 px-1.5 py-1 font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                            >
                              {refTbl.columns.map((rc) => (
                                <option key={rc.name} value={rc.name}>
                                  {rc.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeCol(col.id)}
                          disabled={columns.length <= 1}
                          className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Live CREATE TABLE preview */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Live SQLite DDL Preview
            </div>
            <pre className="p-3.5 rounded-md bg-slate-950 text-sky-300 font-mono text-xs overflow-x-auto border border-slate-800">
              {generatedSql}
            </pre>
          </div>

          {error && (
            <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-xs font-medium rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white"
            >
              {creating ? 'Creating Table...' : 'Create Table'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
