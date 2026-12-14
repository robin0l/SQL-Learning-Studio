import React, { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  BookTemplate,
  Bot,
  ChevronDown,
  Database,
  Eraser,
  FileCode2,
  FileSpreadsheet,
  GitFork,
  PanelBottomClose,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Save,
  Table as TableIcon,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { CreateDatabaseModal } from './CreateDatabaseModal';
import { CsvImportModal } from './CsvImportModal';
import { DatabaseExplorer } from './DatabaseExplorer';
import { DatabasePropertiesModal } from './DatabasePropertiesModal';
import {
  MonacoSqlEditor,
  type EditorCursorInfo,
  type MonacoSqlEditorHandle,
} from './MonacoSqlEditor';
import { ResultsPanel } from './ResultsPanel';
import { TableDataViewer } from './TableDataViewer';
import { TableDesignerModal } from './TableDesignerModal';

const BEGINNER_SQL_TEMPLATES: Array<{ label: string; description: string; sql: string }> = [
  {
    label: 'SELECT + INNER JOIN',
    description: 'Combine two related tables on a foreign key',
    sql: `SELECT
  t1.col1,
  t2.col2
FROM TableA t1
INNER JOIN TableB t2
  ON t1.id = t2.a_id
ORDER BY t1.col1
LIMIT 25;`,
  },
  {
    label: 'GROUP BY + HAVING',
    description: 'Aggregate rows and filter grouped totals',
    sql: `SELECT
  group_col,
  COUNT(*) AS record_count,
  ROUND(SUM(amount_col), 2) AS total_amount
FROM TableName
GROUP BY group_col
HAVING COUNT(*) >= 5
ORDER BY total_amount DESC;`,
  },
  {
    label: 'CTE (WITH Clause)',
    description: 'Break multi-step analysis into readable named blocks',
    sql: `WITH BaseSummary AS (
  SELECT
    group_col,
    SUM(metric_col) AS total_metric
  FROM TableName
  GROUP BY group_col
)
SELECT
  group_col,
  total_metric
FROM BaseSummary
ORDER BY total_metric DESC;`,
  },
  {
    label: 'Window Ranking',
    description: 'Rank rows within each category without collapsing rows',
    sql: `SELECT
  category_col,
  item_col,
  metric_col,
  DENSE_RANK() OVER (
    PARTITION BY category_col
    ORDER BY metric_col DESC
  ) AS rank_in_category
FROM TableName;`,
  },
  {
    label: 'CREATE TABLE',
    description: 'Create a new table with primary key and constraints',
    sql: `CREATE TABLE IF NOT EXISTS NewTable (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  amount REAL NOT NULL CHECK (amount >= 0),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);`,
  },
  {
    label: 'INSERT / UPDATE / DELETE',
    description: 'Modify rows safely with explicit WHERE filters',
    sql: `-- Insert
INSERT INTO TableName (col1, col2)
VALUES ('Sample', 100);

-- Update (always check WHERE first)
UPDATE TableName
SET col2 = 150
WHERE col1 = 'Sample';`,
  },
];

export function SqlStudioView() {
  const {
    databases,
    activeDatabase,
    setActiveDatabase,
    inspections,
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
    saveQuery,
    savedQueries,
    settings,
    sendToMentorForReview,
  } = useApp();

  const [explorerOpen, setExplorerOpen] = useState(true);
  const [explorerWidth, setExplorerWidth] = useState(280);
  const [resultsOpen, setResultsOpen] = useState(true);
  const [resultsHeight, setResultsHeight] = useState(270);

  const [showCreateDb, setShowCreateDb] = useState(false);
  const [tableDesignerDb, setTableDesignerDb] = useState<string | null>(null);
  const [csvImportDb, setCsvImportDb] = useState<string | null>(null);
  const [propertiesDb, setPropertiesDb] = useState<string | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [tabRenameValue, setTabRenameValue] = useState('');
  const [cursorInfo, setCursorInfo] = useState<EditorCursorInfo>({
    line: 1,
    column: 1,
    hasSelection: false,
    selectedLength: 0,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorHandleRef = useRef<MonacoSqlEditorHandle | null>(null);
  const templatesMenuRef = useRef<HTMLDivElement | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const currentDb = activeTab?.databaseName || activeDatabase || databases[0] || '';
  const currentInspection = currentDb ? inspections[currentDb] : undefined;

  useEffect(() => {
    if (!templatesOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (templatesMenuRef.current && !templatesMenuRef.current.contains(e.target as Node)) {
        setTemplatesOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [templatesOpen]);

  const handleRunQuery = async (overrideSql?: string) => {
    if (!currentDb || !activeTab) return;
    const sqlToRun =
      overrideSql !== undefined
        ? overrideSql
        : editorHandleRef.current?.getSelectedOrAllSql() ?? activeTab.sql;
    await executeSql(currentDb, sqlToRun);
    if (!resultsOpen) setResultsOpen(true);
  };

  const handleExplainPlan = async () => {
    if (!currentDb || !activeTab || studioCenterMode.type !== 'editor') return;
    const rawSql = (editorHandleRef.current?.getSelectedOrAllSql() ?? activeTab.sql).trim();
    if (!rawSql) return;
    const firstStmt = rawSql.replace(/;+$/, '');
    await executeSql(currentDb, `EXPLAIN QUERY PLAN ${firstStmt};`);
    if (!resultsOpen) setResultsOpen(true);
  };

  const handleQuickSave = async () => {
    if (!activeTab) return;
    const existingSaved = activeTab.savedQueryId
      ? savedQueries.find((q) => q.id === activeTab.savedQueryId)
      : undefined;
    if (existingSaved) {
      await saveQuery(existingSaved.name, currentDb, activeTab.sql, existingSaved.id);
      updateTab(activeTab.id, { isDirty: false });
      setSaveFeedback(`Saved "${existingSaved.name}"`);
      setTimeout(() => setSaveFeedback(null), 1800);
    } else {
      setSaveName(activeTab.title.replace(/\.sql$/i, ''));
      setSaveDialogOpen(true);
    }
  };

  const handleSaveQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab || !saveName.trim()) return;
    const saved = await saveQuery(saveName.trim(), currentDb, activeTab.sql, activeTab.savedQueryId);
    updateTab(activeTab.id, {
      title: `${saved.name}.sql`,
      savedQueryId: saved.id,
      isDirty: false,
    });
    setSaveDialogOpen(false);
    setSaveFeedback(`Saved "${saved.name}"`);
    setTimeout(() => setSaveFeedback(null), 1800);
  };

  const startExplorerDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = explorerWidth;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(480, Math.max(200, startW + (ev.clientX - startX)));
      setExplorerWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResultsDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = resultsHeight;
    const onMove = (ev: MouseEvent) => {
      const maxH = containerRef.current ? containerRef.current.clientHeight - 190 : 520;
      const next = Math.min(maxH, Math.max(140, startH - (ev.clientY - startY)));
      setResultsHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div ref={containerRef} className="h-full flex overflow-hidden bg-slate-100 dark:bg-[#0B1120]">
      {/* Left Pane: Resizable Object Explorer */}
      {explorerOpen && (
        <>
          <div style={{ width: explorerWidth }} className="shrink-0 h-full overflow-hidden">
            <DatabaseExplorer
              onOpenCreateDb={() => setShowCreateDb(true)}
              onOpenTableDesigner={(db) => setTableDesignerDb(db)}
              onOpenCsvImport={(db) => setCsvImportDb(db)}
              onOpenDbProperties={(db) => setPropertiesDb(db)}
              onInsertIdentifier={(identifier) => {
                if (studioCenterMode.type !== 'editor') {
                  setStudioCenterMode({ type: 'editor' });
                }
                editorHandleRef.current?.insertSnippet(identifier);
              }}
            />
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Database Explorer"
            onMouseDown={startExplorerDrag}
            onDoubleClick={() => setExplorerWidth(280)}
            title="Drag to resize Object Explorer · Double-click to reset width"
            className="w-1.5 shrink-0 cursor-col-resize bg-slate-200 dark:bg-slate-800 hover:bg-sky-500/80 transition-colors flex items-center justify-center group"
          >
            <div className="w-px h-8 bg-slate-400/50 dark:bg-slate-600 group-hover:bg-white rounded-full" />
          </div>
        </>
      )}

      {/* Right Main Area: SSMS Toolbar + Persistent Tabs + Editor/Viewer + Resizable Results */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* SSMS Query Execution Toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExplorerOpen((o) => !o)}
              title={explorerOpen ? 'Collapse Object Explorer' : 'Open Object Explorer'}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {explorerOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            {/* Database Connection Context Selector */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs">
              <Database className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <select
                value={currentDb}
                onChange={(e) => {
                  const nextDb = e.target.value;
                  setActiveDatabase(nextDb);
                  if (activeTab) updateTab(activeTab.id, { databaseName: nextDb });
                }}
                aria-label="Active database"
                className="bg-transparent font-mono font-medium text-slate-800 dark:text-slate-100 focus:outline-none pr-1"
              >
                {databases.map((db) => (
                  <option key={db} value={db} className="bg-white dark:bg-slate-900">
                    {db}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:block" />

            {/* Primary Execution Actions */}
            <button
              type="button"
              onClick={() => void handleRunQuery()}
              disabled={!currentDb || studioCenterMode.type !== 'editor'}
              title="Execute SQL (Ctrl+Enter or F5)"
              className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {cursorInfo.hasSelection ? 'Run Selection' : 'Execute'}
            </button>

            <button
              type="button"
              onClick={() => void handleExplainPlan()}
              disabled={!currentDb || studioCenterMode.type !== 'editor' || !activeTab?.sql.trim()}
              title="Inspect SQLite EXPLAIN QUERY PLAN without modifying data"
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <GitFork className="w-3.5 h-3.5 text-sky-500" /> Explain Plan
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden md:block" />

            {/* Formatting & Templates */}
            <button
              type="button"
              onClick={() => editorHandleRef.current?.format()}
              disabled={studioCenterMode.type !== 'editor'}
              title="Format SQL keywords and indentation (Shift+Alt+F)"
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <AlignLeft className="w-3.5 h-3.5" /> Format
            </button>

            <div className="relative" ref={templatesMenuRef}>
              <button
                type="button"
                disabled={studioCenterMode.type !== 'editor'}
                onClick={() => setTemplatesOpen((o) => !o)}
                title="Insert beginner-friendly SQL query template"
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <BookTemplate className="w-3.5 h-3.5" /> Templates <ChevronDown className="w-3 h-3" />
              </button>
              {templatesOpen && (
                <div className="absolute left-0 mt-1.5 z-40 w-72 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    Insert SQL Template at Cursor
                  </div>
                  {BEGINNER_SQL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        editorHandleRef.current?.insertSnippet(tpl.sql);
                        setTemplatesOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 space-y-0.5"
                    >
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                        {tpl.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleQuickSave()}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>

            <button
              type="button"
              onClick={() => {
                if (!activeTab) return;
                updateTab(activeTab.id, { sql: '', isDirty: true });
                editorHandleRef.current?.focus();
              }}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Eraser className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          {/* Right Toolbar Group: Schema Tools, Mentor Review & Results Toggle */}
          <div className="flex flex-wrap items-center gap-1.5">
            {saveFeedback && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium px-1.5 whitespace-nowrap">
                {saveFeedback}
              </span>
            )}

            <button
              type="button"
              disabled={!currentDb}
              onClick={() => currentDb && setTableDesignerDb(currentDb)}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <TableIcon className="w-3.5 h-3.5" /> New Table
            </button>

            <button
              type="button"
              disabled={!currentDb}
              onClick={() => currentDb && setCsvImportDb(currentDb)}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Import CSV
            </button>

            <button
              type="button"
              disabled={!activeTab?.sql.trim()}
              onClick={() =>
                activeTab &&
                sendToMentorForReview(
                  activeTab.sql,
                  currentDb,
                  lastExecution && !lastExecution.success
                    ? `My query produced this error: ${lastExecution.errorMessage}`
                    : 'Please review my query logic, structure, and optimization.'
                )
              }
              className="px-2.5 py-1.5 rounded bg-sky-600/10 hover:bg-sky-600/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Bot className="w-3.5 h-3.5" /> AI Review
            </button>

            <button
              type="button"
              onClick={() => setResultsOpen((o) => !o)}
              title={resultsOpen ? 'Collapse Results panel' : 'Open Results panel'}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {resultsOpen ? (
                <PanelBottomClose className="w-4 h-4" />
              ) : (
                <PanelBottomOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Center Pane */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Persistent Query & Data Viewer Tab Strip */}
          <div className="flex items-center gap-1 px-2 pt-1.5 bg-slate-100 dark:bg-[#0D1424] border-b border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
            {tabs.map((tab) => {
              const isActive = studioCenterMode.type === 'editor' && tab.id === activeTabId;
              const isRenaming = renamingTabId === tab.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => {
                    setActiveTabId(tab.id);
                    if (studioCenterMode.type !== 'editor') {
                      setStudioCenterMode({ type: 'editor' });
                    }
                  }}
                  onMouseDown={(e) => {
                    if (e.button === 1 && tabs.length > 1) {
                      e.preventDefault();
                      closeTab(tab.id);
                    }
                  }}
                  onDoubleClick={() => {
                    setRenamingTabId(tab.id);
                    setTabRenameValue(tab.title);
                  }}
                  title={`${tab.databaseName} · Double-click to rename`}
                  className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-md text-xs cursor-pointer border-t border-x transition-colors shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                      : 'bg-slate-200/45 dark:bg-slate-900/50 border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  {isRenaming ? (
                    <input
                      type="text"
                      autoFocus
                      value={tabRenameValue}
                      onChange={(e) => setTabRenameValue(e.target.value)}
                      onBlur={() => {
                        if (tabRenameValue.trim()) {
                          updateTab(tab.id, { title: tabRenameValue.trim() });
                        }
                        setRenamingTabId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (tabRenameValue.trim()) {
                            updateTab(tab.id, { title: tabRenameValue.trim() });
                          }
                          setRenamingTabId(null);
                        } else if (e.key === 'Escape') {
                          setRenamingTabId(null);
                        }
                      }}
                      className="w-28 px-1 py-0 text-xs bg-white dark:bg-slate-800 border border-sky-500 rounded"
                    />
                  ) : (
                    <span className="truncate max-w-[160px] whitespace-nowrap">
                      {tab.title}
                      {tab.isDirty ? ' *' : ''}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                    {tab.databaseName}
                  </span>
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.id);
                      }}
                      aria-label={`Close ${tab.title}`}
                      className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700 opacity-60 hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

            {studioCenterMode.type === 'table_viewer' && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-t-md text-xs bg-white dark:bg-[#0F172A] border-t border-x border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-300 font-medium shrink-0">
                <TableIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono whitespace-nowrap">
                  {studioCenterMode.databaseName}.{studioCenterMode.tableName}
                </span>
                <button
                  type="button"
                  onClick={() => setStudioCenterMode({ type: 'editor' })}
                  aria-label="Close table data viewer"
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 opacity-75 hover:opacity-100"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => addTab()}
              title="New SQL query tab"
              className="p-1.5 mb-0.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {studioCenterMode.type === 'table_viewer' ? (
            <div className="flex-1 min-h-0">
              <TableDataViewer
                databaseName={studioCenterMode.databaseName}
                tableName={studioCenterMode.tableName}
                onClose={() => setStudioCenterMode({ type: 'editor' })}
              />
            </div>
          ) : (
            <>
              {/* Monaco SQL Editor */}
              <div className="flex-1 min-h-0">
                {activeTab && (
                  <MonacoSqlEditor
                    ref={editorHandleRef}
                    value={activeTab.sql}
                    onChange={(next) => updateTab(activeTab.id, { sql: next, isDirty: true })}
                    onRun={(sqlToRun) => void handleRunQuery(sqlToRun)}
                    onCursorChange={setCursorInfo}
                    inspection={currentInspection}
                    theme={settings.theme}
                    fontSize={settings.editorFontSize}
                    tabSize={settings.editorTabSize}
                    autocompleteEnabled={settings.autocompleteEnabled}
                  />
                )}
              </div>

              {/* Clean Editor Status Line */}
              <div className="px-3 h-6 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0D1424] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-700 dark:text-slate-300">{currentDb}</span>
                  <span aria-hidden="true">·</span>
                  <span>SQLite 3 (WebAssembly)</span>
                  {currentInspection && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{currentInspection.tables.length} tables</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3 font-mono">
                  {cursorInfo.hasSelection && (
                    <span className="text-sky-600 dark:text-sky-400">
                      {cursorInfo.selectedLength} selected
                    </span>
                  )}
                  <span>
                    Ln {cursorInfo.line}, Col {cursorInfo.column}
                  </span>
                  <span className="hidden sm:inline">Ctrl+Enter / F5 to run</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom Pane: Resizable Results, Messages & History */}
        {resultsOpen && (
          <>
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize Results Panel"
              onMouseDown={startResultsDrag}
              onDoubleClick={() => setResultsHeight(270)}
              title="Drag to resize Results panel · Double-click to reset height"
              className="h-1.5 shrink-0 cursor-row-resize bg-slate-200 dark:bg-slate-800 hover:bg-sky-500/80 transition-colors flex items-center justify-center group"
            >
              <div className="h-px w-10 bg-slate-400/50 dark:bg-slate-600 group-hover:bg-white rounded-full" />
            </div>
            <div style={{ height: resultsHeight }} className="shrink-0 overflow-hidden">
              <ResultsPanel execution={lastExecution} />
            </div>
          </>
        )}
      </div>

      {/* Studio Modals */}
      {showCreateDb && <CreateDatabaseModal onClose={() => setShowCreateDb(false)} />}
      {tableDesignerDb && (
        <TableDesignerModal databaseName={tableDesignerDb} onClose={() => setTableDesignerDb(null)} />
      )}
      {csvImportDb && (
        <CsvImportModal databaseName={csvImportDb} onClose={() => setCsvImportDb(null)} />
      )}
      {propertiesDb && (
        <DatabasePropertiesModal databaseName={propertiesDb} onClose={() => setPropertiesDb(null)} />
      )}

      {/* Save Query Modal */}
      {saveDialogOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuery}
            className="w-full max-w-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4"
          >
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Save Query Locally
            </h3>
            <input
              type="text"
              autoFocus
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Query title (e.g., Monthly Revenue Trend)"
              className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveDialogOpen(false)}
                className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white"
              >
                Save Query
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
