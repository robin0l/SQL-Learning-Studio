import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Code2,
  Edit3,
  FileCode2,
  Plus,
  RefreshCw,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from 'lucide-react';
import { sqliteEngine } from '../../db/sqliteEngine';
import type { SqlPrimitive } from '../../db/types';
import { useApp } from '../../state/AppContext';

function quoteIdent(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

export function TableDataViewer({
  databaseName,
  tableName,
  onClose,
}: {
  databaseName: string;
  tableName: string;
  onClose: () => void;
}) {
  const { inspections, persistDatabase, refreshExplorer, addTab, setActiveDatabase } = useApp();
  const tableSchema = inspections[databaseName]?.tables.find((t) => t.name === tableName);

  const [rows, setRows] = useState<Array<{ rowid: number; values: SqlPrimitive[] }>>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [filterCol, setFilterCol] = useState<string>('__all__');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [error, setError] = useState<string | null>(null);

  const [showDdl, setShowDdl] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRowValues, setNewRowValues] = useState<Record<string, string>>({});
  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const loadRecords = useCallback(() => {
    setError(null);
    const orderSql = sortCol ? ` ORDER BY ${quoteIdent(sortCol)} ${sortDir.toUpperCase()}` : '';
    const sql = `SELECT rowid AS __studio_rowid, * FROM ${quoteIdent(tableName)}${orderSql};`;
    const res = sqliteEngine.executeQuery(databaseName, sql);
    if (!res.success || res.statementResults.length === 0) {
      setError(res.errorMessage || 'Failed to read table records.');
      return;
    }
    const stmtRes = res.statementResults[0];
    setColumns(stmtRes.columns.slice(1));
    setRows(
      stmtRes.rows.map((r) => ({
        rowid: Number(r[0]),
        values: r.slice(1),
      }))
    );
  }, [databaseName, sortCol, sortDir, tableName]);

  useEffect(() => {
    setPage(0);
    setSortCol(null);
    loadRecords();
  }, [loadRecords]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    const targetIdx = filterCol === '__all__' ? -1 : columns.indexOf(filterCol);
    return rows.filter((r) => {
      if (targetIdx >= 0) {
        const val = r.values[targetIdx];
        return String(val ?? 'NULL').toLowerCase().includes(q);
      }
      return r.values.some((v) => String(v ?? 'NULL').toLowerCase().includes(q));
    });
  }, [columns, filterCol, rows, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = useMemo(
    () => filteredRows.slice(page * pageSize, (page + 1) * pageSize),
    [filteredRows, page, pageSize]
  );

  const toggleSort = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
    }
  };

  const parseInputValue = (raw: string, colType?: string): SqlPrimitive => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed.toUpperCase() === 'NULL') return null;
    if (colType?.toUpperCase().includes('INT')) {
      const n = Number(trimmed);
      return Number.isInteger(n) ? n : trimmed;
    }
    if (colType?.toUpperCase().includes('REAL') || colType?.toUpperCase().includes('NUM')) {
      const n = Number(trimmed);
      return Number.isFinite(n) ? n : trimmed;
    }
    return raw;
  };

  const handleInsertRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableSchema) return;
    setError(null);
    try {
      const colsToInsert = tableSchema.columns.filter(
        (c) => newRowValues[c.name] !== undefined && newRowValues[c.name] !== ''
      );
      if (colsToInsert.length === 0) {
        setError('Provide at least one column value.');
        return;
      }
      const colNames = colsToInsert.map((c) => quoteIdent(c.name)).join(', ');
      const placeholders = colsToInsert.map(() => '?').join(', ');
      const params = colsToInsert.map((c) => parseInputValue(newRowValues[c.name], c.type));

      sqliteEngine.runParameterized(
        databaseName,
        `INSERT INTO ${quoteIdent(tableName)} (${colNames}) VALUES (${placeholders});`,
        params
      );
      await persistDatabase(databaseName);
      refreshExplorer(databaseName);
      setNewRowValues({});
      setShowAddForm(false);
      loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStartEdit = (rowid: number, values: SqlPrimitive[]) => {
    const map: Record<string, string> = {};
    columns.forEach((col, i) => {
      map[col] = values[i] === null || values[i] === undefined ? '' : String(values[i]);
    });
    setEditingRowId(rowid);
    setEditValues(map);
  };

  const handleSaveEdit = async (rowid: number) => {
    if (!tableSchema) return;
    setError(null);
    try {
      const setClauses = columns.map((c) => `${quoteIdent(c)} = ?`).join(', ');
      const params = columns.map((c) => {
        const colMeta = tableSchema.columns.find((cm) => cm.name === c);
        return parseInputValue(editValues[c] ?? '', colMeta?.type);
      });
      params.push(rowid);

      sqliteEngine.runParameterized(
        databaseName,
        `UPDATE ${quoteIdent(tableName)} SET ${setClauses} WHERE rowid = ?;`,
        params
      );
      await persistDatabase(databaseName);
      refreshExplorer(databaseName);
      setEditingRowId(null);
      loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteRow = async (rowid: number) => {
    setError(null);
    try {
      sqliteEngine.runParameterized(
        databaseName,
        `DELETE FROM ${quoteIdent(tableName)} WHERE rowid = ?;`,
        [rowid]
      );
      await persistDatabase(databaseName);
      refreshExplorer(databaseName);
      loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-[#0F172A]">
      {/* Header Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#0D1424]">
        <div className="flex items-center gap-2.5">
          <TableIcon className="w-4 h-4 text-emerald-500" />
          <span className="font-mono font-semibold text-sm text-slate-900 dark:text-slate-100">
            {databaseName}.{tableName}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredRows.length} rows · {columns.length} columns
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCol}
            onChange={(e) => {
              setFilterCol(e.target.value);
              setPage(0);
            }}
            className="px-2 py-1 text-xs rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            <option value="__all__">All columns</option>
            {columns.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Filter rows..."
              className="w-40 pl-7 pr-2 py-1 text-xs rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowDdl((d) => !d)}
            className={`px-2.5 py-1 text-xs rounded border flex items-center gap-1 whitespace-nowrap ${
              showDdl
                ? 'bg-sky-600/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" /> {showDdl ? 'Hide DDL' : 'View DDL'}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDatabase(databaseName);
              addTab({
                title: `${tableName}.sql`,
                databaseName,
                sql: `SELECT *\nFROM ${quoteIdent(tableName)}\nLIMIT 100;`,
              });
            }}
            className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" /> Query Table
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>

          <button
            type="button"
            onClick={loadRecords}
            title="Refresh records"
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" /> Close
          </button>
        </div>
      </div>

      {/* Column Metadata Strip */}
      {tableSchema && (
        <div className="px-4 py-1.5 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1 bg-slate-50/40 dark:bg-slate-900/40">
          {tableSchema.columns.map((c) => (
            <span key={c.name} className="font-mono">
              <span className="text-slate-700 dark:text-slate-200">{c.name}</span>{' '}
              <span className="text-slate-400">
                ({c.type}
                {c.pk > 0 ? ', PK' : ''}
                {c.foreignKey ? `, FK->${c.foreignKey.table}` : ''})
              </span>
            </span>
          ))}
        </div>
      )}

      {showDdl && tableSchema && (
        <div className="mx-4 mt-3 p-3.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
            <span>Table Definition (SQLite DDL)</span>
            <span className="text-[11px] text-slate-400 font-mono">
              {tableSchema.indexes.length} index(es)
            </span>
          </div>
          <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap overflow-x-auto leading-relaxed">
            {tableSchema.sql ? `${tableSchema.sql};` : 'DDL unavailable'}
          </pre>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 p-2.5 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Add Row Inline Form */}
      {showAddForm && tableSchema && (
        <form
          onSubmit={handleInsertRow}
          className="m-3 p-3.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200">
            <span>Insert New Record into {tableName}</span>
            <span className="text-[11px] text-slate-400">Leave blank for AUTOINCREMENT or NULL</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {tableSchema.columns.map((col) => (
              <div key={col.name} className="space-y-1">
                <label className="block text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  {col.name} <span className="text-slate-400">({col.type})</span>
                </label>
                <input
                  type="text"
                  value={newRowValues[col.name] ?? ''}
                  onChange={(e) =>
                    setNewRowValues((prev) => ({ ...prev, [col.name]: e.target.value }))
                  }
                  placeholder={col.pk > 0 ? 'Auto / Value' : col.notnull ? 'Required' : 'NULL'}
                  className="w-full px-2 py-1 text-xs font-mono rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 text-xs font-medium rounded bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              Insert Record
            </button>
          </div>
        </form>
      )}

      {/* Records Grid */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs text-left">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#131D33] border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="w-10 px-2.5 py-2 text-right font-mono text-[11px] text-slate-400 border-r border-slate-200 dark:border-slate-800">
                #
              </th>
              {columns.map((col) => (
                <th
                  key={col}
                  onClick={() => toggleSort(col)}
                  className="px-3 py-2 font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{col}</span>
                    {sortCol === col &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3 text-sky-500" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-sky-500" />
                      ))}
                  </div>
                </th>
              ))}
              <th className="w-24 px-3 py-2 text-right font-medium text-slate-600 dark:text-slate-300">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {pagedRows.map((rowObj, idx) => {
              const isEditing = editingRowId === rowObj.rowid;
              return (
                <tr key={rowObj.rowid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-slate-400 border-r border-slate-100 dark:border-slate-800/70 tabular-nums">
                    {page * pageSize + idx + 1}
                  </td>
                  {rowObj.values.map((cell, cIdx) => {
                    const colName = columns[cIdx];
                    const isNum = typeof cell === 'number';
                    return (
                      <td
                        key={cIdx}
                        className={`px-3 py-1.5 border-r border-slate-100 dark:border-slate-800/70 max-w-xs truncate ${
                          isNum ? 'font-mono text-right tabular-nums' : ''
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            value={editValues[colName] ?? ''}
                            onChange={(e) =>
                              setEditValues((prev) => ({ ...prev, [colName]: e.target.value }))
                            }
                            className="w-full px-1.5 py-0.5 text-xs font-mono rounded bg-white dark:bg-slate-800 border border-sky-500 text-slate-900 dark:text-slate-100"
                          />
                        ) : cell === null ? (
                          <span className="italic text-slate-400">NULL</span>
                        ) : (
                          String(cell)
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5 text-right whitespace-nowrap">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(rowObj.rowid)}
                          className="px-2 py-0.5 rounded bg-sky-600 text-white text-[11px]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRowId(null)}
                          className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(rowObj.rowid, rowObj.values)}
                          title="Edit row"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRow(rowObj.rowid)}
                          title="Delete row"
                          className="p-1 rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {pagedRows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 2}
                  className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                >
                  No records found in {tableName}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#0D1424]">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(0);
            }}
            className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
