import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  History,
  Play,
  Search,
  Table2,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { QueryExecutionResult, SqlPrimitive } from '../../db/types';
import { sqliteEngine } from '../../db/sqliteEngine';
import { useApp } from '../../state/AppContext';

function formatCell(val: SqlPrimitive): string {
  if (val === null || val === undefined) return 'NULL';
  if (val instanceof Uint8Array) return `<BLOB ${val.byteLength} bytes>`;
  return String(val);
}

function escapeCsv(val: SqlPrimitive): string {
  if (val === null || val === undefined) return '';
  const s = val instanceof Uint8Array ? `[BLOB ${val.byteLength}]` : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function ResultsPanel({
  execution,
}: {
  execution: QueryExecutionResult | null;
}) {
  const { history, clearHistory, openSqlInStudio, executeSql, settings, sendToMentorForReview } = useApp();

  const [activeTab, setActiveTab] = useState<'results' | 'messages' | 'history'>('results');
  const [selectedStmtIdx, setSelectedStmtIdx] = useState(0);
  const [resultSearch, setResultSearch] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [inspectedCell, setInspectedCell] = useState<{ column: string; value: SqlPrimitive } | null>(
    null
  );
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'all' | 'success' | 'error'>('all');

  const [aiErrorExplanation, setAiErrorExplanation] = useState<string | null>(null);
  const [explainingError, setExplainingError] = useState(false);

  // Auto-switch tab on new execution
  useEffect(() => {
    if (!execution) return;
    setSelectedStmtIdx(0);
    setSortCol(null);
    setSelectedRows(new Set());
    setInspectedCell(null);
    setResultSearch('');
    setAiErrorExplanation(null);
    const hasSelectRows = execution.statementResults.some((s) => s.isSelect);
    if (!execution.success || !hasSelectRows) {
      setActiveTab('messages');
    } else {
      setActiveTab('results');
    }
  }, [execution]);

  const selectStatements = useMemo(
    () => (execution ? execution.statementResults.filter((s) => s.isSelect) : []),
    [execution]
  );

  const activeResult = selectStatements[selectedStmtIdx] || selectStatements[0] || null;

  const processedRows = useMemo(() => {
    if (!activeResult) return [];
    const indexed = activeResult.rows.map((row, idx) => ({ row, originalIdx: idx }));

    const term = resultSearch.trim().toLowerCase();
    const filtered = term
      ? indexed.filter(({ row }) => row.some((c) => formatCell(c).toLowerCase().includes(term)))
      : indexed;

    if (sortCol === null) return filtered;

    return [...filtered].sort((a, b) => {
      const va = a.row[sortCol];
      const vb = b.row[sortCol];
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), undefined, { numeric: true });
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [activeResult, resultSearch, sortCol, sortDir]);

  const filteredHistory = useMemo(() => {
    const term = historySearch.trim().toLowerCase();
    return history.filter((item) => {
      if (historyStatus !== 'all' && item.status !== historyStatus) return false;
      if (!term) return true;
      return (
        item.sql.toLowerCase().includes(term) ||
        item.databaseName.toLowerCase().includes(term) ||
        (item.errorMessage?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [history, historySearch, historyStatus]);

  const toggleSort = (colIdx: number) => {
    if (sortCol !== colIdx) {
      setSortCol(colIdx);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
    }
  };

  const toggleRowSelection = (idx: number) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const showCopyNotice = (msg: string) => {
    setCopiedNotice(msg);
    setTimeout(() => setCopiedNotice(null), 1800);
  };

  const handleCopyCell = (val: SqlPrimitive) => {
    void navigator.clipboard.writeText(formatCell(val));
    showCopyNotice('Cell copied');
  };

  const handleCopySelectedRows = () => {
    if (!activeResult) return;
    const rowsToCopy =
      selectedRows.size > 0
        ? processedRows.filter((_, i) => selectedRows.has(i)).map((r) => r.row)
        : processedRows.map((r) => r.row);
    const header = activeResult.columns.join('\t');
    const body = rowsToCopy.map((r) => r.map(formatCell).join('\t')).join('\n');
    void navigator.clipboard.writeText(`${header}\n${body}`);
    showCopyNotice(`Copied ${rowsToCopy.length} row(s)`);
  };

  const handleExportCsv = () => {
    if (!activeResult) return;
    const header = activeResult.columns.map(escapeCsv).join(',');
    const body = processedRows.map(({ row }) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_results_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!activeResult) return;
    const jsonRows = processedRows.map(({ row }) => {
      const obj: Record<string, SqlPrimitive | string> = {};
      activeResult.columns.forEach((col, i) => {
        const val = row[i];
        obj[col] = val instanceof Uint8Array ? `<BLOB ${val.byteLength} bytes>` : val;
      });
      return obj;
    });
    const blob = new Blob([JSON.stringify(jsonRows, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_results_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExplainError = async () => {
    if (!execution?.errorMessage) return;
    setExplainingError(true);
    setAiErrorExplanation(null);
    try {
      const schemaSummary = sqliteEngine.getSchemaSummaryText(execution.databaseName);
      const res = await fetch('/api/mentor/explain-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: execution.sql,
          errorMessage: execution.errorMessage,
          databaseName: execution.databaseName,
          schemaSummary,
        }),
      });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok) {
        setAiErrorExplanation(data.error || 'Unable to reach AI Mentor.');
      } else {
        setAiErrorExplanation(data.explanation || 'No explanation returned.');
      }
    } catch (err) {
      setAiErrorExplanation(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setExplainingError(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800">
      {/* Panel Tab Strip & Metrics */}
      <div className="px-3 h-10 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-slate-50 dark:bg-[#0D1424]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'results'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Table2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Results</span>
            {activeResult && (
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                ({processedRows.length})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'messages'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-sky-500" />
            <span>Messages</span>
            {execution && !execution.success && (
              <span className="text-[11px] text-rose-500 font-medium">(Error)</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'history'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Query History</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              ({history.length})
            </span>
          </button>
        </div>

        {/* Status & Result Actions */}
        <div className="flex items-center gap-3 text-xs">
          {copiedNotice && (
            <span className="text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap">
              {copiedNotice}
            </span>
          )}

          {execution && (
            <div className="hidden lg:flex items-center gap-2 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {execution.success ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Succeeded
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> Failed
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono">{execution.databaseName}</span>
              <span aria-hidden="true">·</span>
              <span>{execution.durationMs} ms</span>
              {activeResult && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeResult.rowCount.toLocaleString()} rows</span>
                </>
              )}
            </div>
          )}

          {activeTab === 'results' && activeResult && (
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={resultSearch}
                  onChange={(e) => setResultSearch(e.target.value)}
                  placeholder="Filter rows..."
                  className="w-36 pl-6 pr-6 py-1 text-xs rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
                />
                {resultSearch && (
                  <button
                    type="button"
                    onClick={() => setResultSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleCopySelectedRows}
                title={selectedRows.size > 0 ? 'Copy selected rows (TSV)' : 'Copy visible rows (TSV)'}
                className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3 h-3" /> {selectedRows.size > 0 ? `Copy (${selectedRows.size})` : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                title="Export results to CSV"
                className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" /> CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                title="Export results to JSON"
                className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <FileJson className="w-3 h-3" /> JSON
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Multi-statement selector if > 1 result grid */}
      {activeTab === 'results' && selectStatements.length > 1 && (
        <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs bg-slate-50/50 dark:bg-slate-900/50 shrink-0 overflow-x-auto">
          <span className="text-slate-500 dark:text-slate-400 shrink-0">Result Sets:</span>
          {selectStatements.map((stmtRes, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSelectedStmtIdx(idx);
                setSortCol(null);
                setSelectedRows(new Set());
                setInspectedCell(null);
              }}
              className={`px-2.5 py-0.5 rounded text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
                selectedStmtIdx === idx
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              Result {idx + 1} ({stmtRes.rowCount} rows)
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === 'results' && (
          <>
            <div className="flex-1 overflow-auto">
              {!execution ? (
                <div className="h-full flex flex-col items-center justify-center text-xs text-slate-500 dark:text-slate-400 p-6">
                  Execute a query using{' '}
                  <span className="font-mono mx-1 text-slate-700 dark:text-slate-200">
                    Ctrl + Enter
                  </span>{' '}
                  or <span className="font-mono mx-1 text-slate-700 dark:text-slate-200">F5</span>{' '}
                  to inspect SQLite query results.
                </div>
              ) : !activeResult ? (
                <div className="h-full flex flex-col items-center justify-center text-xs text-slate-500 dark:text-slate-400 p-6">
                  Command completed without returning rows. Switch to the Messages tab to inspect
                  affected row counts.
                </div>
              ) : (
                <table className="w-full border-collapse text-xs text-left">
                  <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#131D33] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="w-11 px-2.5 py-2 text-right font-mono text-[11px] text-slate-400 border-r border-slate-200 dark:border-slate-800">
                        #
                      </th>
                      {activeResult.columns.map((col, colIdx) => (
                        <th
                          key={`${col}_${colIdx}`}
                          onClick={() => toggleSort(colIdx)}
                          className="px-3 py-2 font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap select-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span>{col}</span>
                            {sortCol === colIdx ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="w-3 h-3 text-sky-500 shrink-0" />
                              ) : (
                                <ArrowDown className="w-3 h-3 text-sky-500 shrink-0" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-50 shrink-0" />
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {processedRows.map(({ row }, visibleIdx) => {
                      const isSelected = selectedRows.has(visibleIdx);
                      return (
                        <tr
                          key={visibleIdx}
                          onClick={() => toggleRowSelection(visibleIdx)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-sky-500/15 dark:bg-sky-500/20'
                              : visibleIdx % 2 === 1
                              ? 'bg-slate-50/50 dark:bg-slate-900/25 hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-slate-400 border-r border-slate-100 dark:border-slate-800/70 tabular-nums">
                            {visibleIdx + 1}
                          </td>
                          {row.map((cell, cIdx) => {
                            const isNum = typeof cell === 'number';
                            const isNull = cell === null || cell === undefined;
                            return (
                              <td
                                key={cIdx}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRowSelection(visibleIdx);
                                  setInspectedCell({
                                    column: activeResult.columns[cIdx],
                                    value: cell,
                                  });
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyCell(cell);
                                }}
                                title="Click to inspect · Double-click to copy cell"
                                className={`px-3 py-1.5 border-r border-slate-100 dark:border-slate-800/70 max-w-xs truncate ${
                                  isNum ? 'font-mono text-right tabular-nums' : ''
                                } ${
                                  isNull
                                    ? 'italic text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {formatCell(cell)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                    {processedRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={activeResult.columns.length + 1}
                          className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                        >
                          0 rows match the current query or filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {inspectedCell && (
              <div className="px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1424] flex items-center justify-between gap-3 text-xs shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-medium text-sky-600 dark:text-sky-400 shrink-0">
                    {inspectedCell.column}:
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                    {formatCell(inspectedCell.value)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyCell(inspectedCell.value)}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                  >
                    Copy Value
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedCell(null)}
                    className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'messages' && (
          <div className="flex-1 overflow-auto p-4 space-y-3 text-xs">
            {!execution ? (
              <div className="text-slate-500 dark:text-slate-400">No execution messages yet.</div>
            ) : (
              <>
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {execution.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-500" />
                    )}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {execution.success ? 'Query completed successfully' : 'Execution failed'} on{' '}
                      <span className="font-mono">{execution.databaseName}</span>
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      · {execution.durationMs} ms ·{' '}
                      {new Date(execution.executedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  {!execution.success && execution.errorMessage && settings.educationalMode && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleExplainError()}
                        disabled={explainingError}
                        className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-medium flex items-center gap-1.5"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        {explainingError ? 'Analyzing Error...' : 'Explain Error'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendToMentorForReview(
                            execution.sql,
                            execution.databaseName,
                            `I hit this SQLite error: ${execution.errorMessage}`
                          )
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Discuss in AI Mentor
                      </button>
                    </div>
                  )}
                </div>

                {execution.errorMessage && (
                  <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-mono">
                    {execution.errorMessage}
                  </div>
                )}

                <ul className="space-y-1 font-mono text-slate-600 dark:text-slate-300">
                  {execution.messages.map((msg, i) => (
                    <li key={i} className="leading-relaxed">
                      {msg}
                    </li>
                  ))}
                  <li className="text-slate-400 pt-1">
                    Completion time: {execution.executedAt} ({execution.durationMs} ms)
                  </li>
                </ul>

                {aiErrorExplanation && (
                  <div className="mt-3 p-3.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                    <div className="font-medium text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                      <Bot className="w-4 h-4" /> AI Mentor Error Breakdown
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {aiErrorExplanation}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="flex-1 overflow-auto p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Filter SQL or database..."
                    className="w-48 pl-6 pr-2 py-1 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div className="flex items-center gap-0.5 p-0.5 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                  {(['all', 'success', 'error'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setHistoryStatus(status)}
                      className={`px-2 py-0.5 rounded capitalize transition-colors ${
                        historyStatus === status
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearHistory()}
                  className="px-2 py-1 text-xs rounded text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear History
                </button>
              )}
            </div>

            {filteredHistory.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {history.length === 0
                  ? 'Executed queries will appear here automatically.'
                  : 'No history entries match your filter.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="py-2 flex items-start justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30 px-2 rounded"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span
                          className={
                            item.status === 'success'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-rose-600 dark:text-rose-400 font-medium'
                          }
                        >
                          {item.status === 'success' ? 'Success' : 'Error'}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {item.databaseName}
                        </span>
                        <span>·</span>
                        <span>{item.durationMs} ms</span>
                        <span>·</span>
                        <span>{item.rowCount} rows</span>
                        <span>·</span>
                        <span>{new Date(item.executedAt).toLocaleString()}</span>
                      </div>
                      <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap line-clamp-2">
                        {item.sql}
                      </pre>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void executeSql(item.databaseName, item.sql)}
                        title="Run query again"
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" /> Run
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(item.sql);
                          showCopyNotice('SQL copied');
                        }}
                        title="Copy SQL"
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openSqlInStudio(item.sql, item.databaseName, 'From History.sql')}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Open Tab
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
