import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsUp,
  Database,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  FunctionSquare,
  KeyRound,
  Layers,
  Link2,
  ListTree,
  Plus,
  RefreshCw,
  Search,
  Server,
  Table as TableIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { sqliteEngine } from '../../db/sqliteEngine';
import { useApp } from '../../state/AppContext';

interface ContextMenuState {
  x: number;
  y: number;
  kind: 'database' | 'table' | 'view';
  databaseName: string;
  objectName?: string;
}

export function DatabaseExplorer({
  onOpenCreateDb,
  onOpenTableDesigner,
  onOpenCsvImport,
  onOpenDbProperties,
  onInsertIdentifier,
}: {
  onOpenCreateDb: () => void;
  onOpenTableDesigner: (dbName: string) => void;
  onOpenCsvImport: (dbName: string) => void;
  onOpenDbProperties: (dbName: string) => void;
  onInsertIdentifier?: (identifier: string) => void;
}) {
  const {
    databases,
    activeDatabase,
    setActiveDatabase,
    inspections,
    refreshExplorer,
    renameDatabase,
    deleteDatabase,
    executeSql,
    addTab,
    setStudioCenterMode,
    savedQueries,
    deleteSavedQuery,
    importedDatasets,
  } = useApp();

  const [search, setSearch] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    root_databases: true,
    db_SalesDB: true,
    folder_SalesDB_tables: true,
    root_saved: true,
    root_imported: false,
  });

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'database' | 'table';
    databaseName: string;
    tableName?: string;
  } | null>(null);
  const [renamePrompt, setRenamePrompt] = useState<{
    kind: 'database' | 'table';
    databaseName: string;
    oldName: string;
    newName: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const toggle = (key: string) => {
    setExpandedNodes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const collapseAll = () => {
    setExpandedNodes({
      root_databases: true,
      root_saved: false,
      root_imported: false,
    });
  };

  const q = search.trim().toLowerCase();

  const filteredSaved = useMemo(
    () =>
      savedQueries.filter(
        (sq) => !q || sq.name.toLowerCase().includes(q) || sq.databaseName.toLowerCase().includes(q)
      ),
    [q, savedQueries]
  );

  const filteredImported = useMemo(
    () =>
      importedDatasets.filter(
        (ds) =>
          !q ||
          ds.tableName.toLowerCase().includes(q) ||
          ds.fileName.toLowerCase().includes(q) ||
          ds.databaseName.toLowerCase().includes(q)
      ),
    [importedDatasets, q]
  );

  const handleExportSqlite = (dbName: string) => {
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
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamePrompt) return;
    setActionError(null);
    try {
      if (renamePrompt.kind === 'database') {
        await renameDatabase(renamePrompt.oldName, renamePrompt.newName);
      } else {
        const clean = renamePrompt.newName.trim().replace(/"/g, '""');
        const oldClean = renamePrompt.oldName.replace(/"/g, '""');
        const res = await executeSql(
          renamePrompt.databaseName,
          `ALTER TABLE "${oldClean}" RENAME TO "${clean}";`
        );
        if (!res.success) {
          setActionError(res.errorMessage || 'Failed to rename table.');
          return;
        }
      }
      setRenamePrompt(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    setActionError(null);
    try {
      if (confirmDelete.kind === 'database') {
        await deleteDatabase(confirmDelete.databaseName);
      } else if (confirmDelete.tableName) {
        const clean = confirmDelete.tableName.replace(/"/g, '""');
        const res = await executeSql(confirmDelete.databaseName, `DROP TABLE "${clean}";`);
        if (!res.success) {
          setActionError(res.errorMessage || 'Failed to drop table.');
          return;
        }
      }
      setConfirmDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleScriptObject = (dbName: string, objName: string, kind: 'table' | 'view') => {
    const insp = inspections[dbName];
    const ddl =
      kind === 'table'
        ? insp?.tables.find((t) => t.name === objName)?.sql
        : insp?.views.find((v) => v.name === objName)?.sql;
    setActiveDatabase(dbName);
    addTab({
      title: `${objName}_DDL.sql`,
      databaseName: dbName,
      sql: ddl ? `${ddl.trim()};` : `-- No DDL definition found for ${objName}`,
    });
  };

  return (
    <div
      className="h-full flex flex-col bg-slate-50 dark:bg-[#0D1424] select-none relative"
      onClick={() => contextMenu && setContextMenu(null)}
    >
      {/* Explorer Header (SSMS Object Explorer style) */}
      <div className="px-3 h-10 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-[#0F172A]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Server className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
            Object Explorer
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCreateDb}
            title="Create new database"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={collapseAll}
            title="Collapse all tree nodes"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronsUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => refreshExplorer(activeDatabase)}
            title="Refresh object explorer"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Search Objects */}
      <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tables, columns, views..."
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2 text-xs space-y-1">
        <div className="px-1.5 py-1 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="truncate">Local SQLite Engine</span>
          <span className="font-mono text-[10px] text-slate-400 shrink-0">v3 WASM</span>
        </div>

        {/* Databases Root */}
        <div>
          <button
            type="button"
            onClick={() => toggle('root_databases')}
            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-medium"
          >
            {expandedNodes.root_databases ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            )}
            <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span className="truncate">Databases</span>
            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">{databases.length}</span>
          </button>

          {expandedNodes.root_databases && (
            <div className="pl-3 mt-0.5 space-y-0.5">
              {databases.map((dbName) => {
                const insp = inspections[dbName];
                const isDbOpen = expandedNodes[`db_${dbName}`] || Boolean(q);
                const isActive = activeDatabase === dbName;

                const matchingTables = (insp?.tables || []).filter(
                  (t) =>
                    !q ||
                    t.name.toLowerCase().includes(q) ||
                    t.columns.some((c) => c.name.toLowerCase().includes(q))
                );
                const matchingViews = (insp?.views || []).filter(
                  (v) => !q || v.name.toLowerCase().includes(q)
                );
                const matchingIndexes = (insp?.indexes || []).filter(
                  (i) => !q || i.name.toLowerCase().includes(q)
                );

                return (
                  <div key={dbName}>
                    <div
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, kind: 'database', databaseName: dbName });
                      }}
                      className={`group flex items-center gap-1.5 px-1.5 py-1 rounded cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                      }`}
                      onClick={() => {
                        setActiveDatabase(dbName);
                        toggle(`db_${dbName}`);
                      }}
                    >
                      {isDbOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      )}
                      <Database className="w-3.5 h-3.5 shrink-0 text-sky-500" />
                      <span className="truncate font-mono text-[12px]">{dbName}</span>
                      {isActive && (
                        <span className="ml-auto text-[10px] text-sky-600 dark:text-sky-400 group-hover:hidden shrink-0">
                          Active
                        </span>
                      )}
                      <div className="ml-auto hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDatabase(dbName);
                            addTab({ databaseName: dbName });
                          }}
                          title="New query tab on this database"
                          className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
                        >
                          <FileCode2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDatabase(dbName);
                            onOpenTableDesigner(dbName);
                          }}
                          title="New table"
                          className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDatabase(dbName);
                            onOpenCsvImport(dbName);
                          }}
                          title="Import CSV"
                          className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
                        >
                          <Upload className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isDbOpen && insp && (
                      <div className="pl-3.5 mt-0.5 space-y-0.5">
                        {/* Tables Folder */}
                        <div>
                          <div className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300">
                            <button
                              type="button"
                              onClick={() => toggle(`folder_${dbName}_tables`)}
                              className="flex items-center gap-1.5 flex-1 min-w-0 text-left"
                            >
                              {expandedNodes[`folder_${dbName}_tables`] || Boolean(q) ? (
                                <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                              ) : (
                                <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                              )}
                              <Folder className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              <span className="truncate">Tables</span>
                              <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                                {matchingTables.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveDatabase(dbName);
                                onOpenTableDesigner(dbName);
                              }}
                              title="Create new table"
                              className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-500"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {(expandedNodes[`folder_${dbName}_tables`] || Boolean(q)) && (
                            <div className="pl-3 space-y-0.5">
                              {matchingTables.map((tbl) => {
                                const isTblOpen = expandedNodes[`tbl_${dbName}_${tbl.name}`] || Boolean(q);
                                return (
                                  <div key={tbl.name}>
                                    <div
                                      onContextMenu={(e) => {
                                        e.preventDefault();
                                        setContextMenu({
                                          x: e.clientX,
                                          y: e.clientY,
                                          kind: 'table',
                                          databaseName: dbName,
                                          objectName: tbl.name,
                                        });
                                      }}
                                      onDoubleClick={() => {
                                        if (onInsertIdentifier && dbName === activeDatabase) {
                                          onInsertIdentifier(tbl.name);
                                        } else {
                                          setActiveDatabase(dbName);
                                          setStudioCenterMode({
                                            type: 'table_viewer',
                                            databaseName: dbName,
                                            tableName: tbl.name,
                                          });
                                        }
                                      }}
                                      title="Click to expand columns · Double-click to insert name · Right-click for actions"
                                      className="group flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 cursor-pointer"
                                      onClick={() => toggle(`tbl_${dbName}_${tbl.name}`)}
                                    >
                                      {isTblOpen ? (
                                        <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                                      ) : (
                                        <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                                      )}
                                      <TableIcon className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                      <span className="truncate font-mono text-[12px]">{tbl.name}</span>
                                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums group-hover:hidden">
                                        {tbl.rowCount.toLocaleString()}
                                      </span>
                                      <div className="ml-auto hidden group-hover:flex items-center gap-0.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDatabase(dbName);
                                            setStudioCenterMode({
                                              type: 'table_viewer',
                                              databaseName: dbName,
                                              tableName: tbl.name,
                                            });
                                          }}
                                          title="Open table data viewer"
                                          className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
                                        >
                                          <Eye className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDatabase(dbName);
                                            addTab({
                                              title: `${tbl.name}.sql`,
                                              databaseName: dbName,
                                              sql: `SELECT *\nFROM "${tbl.name}"\nLIMIT 100;`,
                                            });
                                          }}
                                          title="Select top 100"
                                          className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
                                        >
                                          <FileCode2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    {isTblOpen && (
                                      <div className="pl-5 py-0.5 space-y-0.5">
                                        {tbl.columns.map((col) => (
                                          <div
                                            key={col.name}
                                            onDoubleClick={() => onInsertIdentifier?.(col.name)}
                                            title={`${tbl.name}.${col.name} (${col.type}${col.pk > 0 ? ', PK' : ''}${col.notnull ? ', NOT NULL' : ''}${col.foreignKey ? `, FK -> ${col.foreignKey.table}.${col.foreignKey.toColumn}` : ''}) — Double-click to insert`}
                                            className="flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer"
                                          >
                                            {col.pk > 0 ? (
                                              <KeyRound className="w-3 h-3 shrink-0 text-amber-500" />
                                            ) : col.foreignKey ? (
                                              <Link2 className="w-3 h-3 shrink-0 text-sky-400" />
                                            ) : (
                                              <span className="w-3 h-3 shrink-0 inline-block text-center text-slate-400">
                                                ·
                                              </span>
                                            )}
                                            <span className="font-mono truncate text-slate-700 dark:text-slate-300">
                                              {col.name}
                                            </span>
                                            <span className="ml-auto font-mono text-[10px] text-slate-400 shrink-0">
                                              {col.type}
                                              {col.pk > 0 ? ' PK' : col.foreignKey ? ' FK' : ''}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                              {matchingTables.length === 0 && (
                                <div className="px-2 py-1 text-[11px] text-slate-400">No tables</div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Views Folder */}
                        <div>
                          <button
                            type="button"
                            onClick={() => toggle(`folder_${dbName}_views`)}
                            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300"
                          >
                            {expandedNodes[`folder_${dbName}_views`] ? (
                              <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                            )}
                            <Layers className="w-3.5 h-3.5 shrink-0 text-violet-400" />
                            <span className="truncate">Views</span>
                            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                              {matchingViews.length}
                            </span>
                          </button>
                          {expandedNodes[`folder_${dbName}_views`] && (
                            <div className="pl-4 space-y-0.5">
                              {matchingViews.length === 0 ? (
                                <div className="px-2 py-0.5 text-[11px] text-slate-400">No views</div>
                              ) : (
                                matchingViews.map((v) => (
                                  <button
                                    key={v.name}
                                    type="button"
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      setContextMenu({
                                        x: e.clientX,
                                        y: e.clientY,
                                        kind: 'view',
                                        databaseName: dbName,
                                        objectName: v.name,
                                      });
                                    }}
                                    onClick={() => {
                                      setActiveDatabase(dbName);
                                      addTab({
                                        title: `${v.name}.sql`,
                                        databaseName: dbName,
                                        sql: `SELECT *\nFROM "${v.name}"\nLIMIT 100;`,
                                      });
                                    }}
                                    className="w-full flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-left text-[11px] text-slate-600 dark:text-slate-300"
                                  >
                                    <FileCode2 className="w-3 h-3 shrink-0 text-violet-400" />
                                    <span className="truncate font-mono">{v.name}</span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>

                        {/* Indexes Folder */}
                        <div>
                          <button
                            type="button"
                            onClick={() => toggle(`folder_${dbName}_indexes`)}
                            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300"
                          >
                            {expandedNodes[`folder_${dbName}_indexes`] ? (
                              <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                            )}
                            <ListTree className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                            <span className="truncate">Indexes</span>
                            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                              {matchingIndexes.length}
                            </span>
                          </button>
                          {expandedNodes[`folder_${dbName}_indexes`] && (
                            <div className="pl-4 space-y-0.5">
                              {matchingIndexes.length === 0 ? (
                                <div className="px-2 py-0.5 text-[11px] text-slate-400">No explicit indexes</div>
                              ) : (
                                matchingIndexes.map((idx) => (
                                  <div
                                    key={idx.name}
                                    className="px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate"
                                    title={`${idx.tableName}(${idx.columns.join(', ')})`}
                                  >
                                    {idx.name} · {idx.tableName}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>

                        {/* Functions Folder */}
                        <div>
                          <button
                            type="button"
                            onClick={() => toggle(`folder_${dbName}_functions`)}
                            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300"
                          >
                            {expandedNodes[`folder_${dbName}_functions`] ? (
                              <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                            )}
                            <FunctionSquare className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">Functions</span>
                            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                              {insp.functions.length}
                            </span>
                          </button>
                          {expandedNodes[`folder_${dbName}_functions`] && (
                            <div className="pl-4 space-y-0.5">
                              {insp.functions.map((fn) => (
                                <div
                                  key={fn}
                                  onDoubleClick={() => onInsertIdentifier?.(fn)}
                                  title="Double-click to insert function"
                                  className="px-1.5 py-0.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-mono text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer"
                                >
                                  {fn}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Schemas Folder */}
                        <div>
                          <button
                            type="button"
                            onClick={() => toggle(`folder_${dbName}_schemas`)}
                            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300"
                          >
                            {expandedNodes[`folder_${dbName}_schemas`] ? (
                              <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                            )}
                            <Folder className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">Schemas</span>
                            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">1</span>
                          </button>
                          {expandedNodes[`folder_${dbName}_schemas`] && (
                            <div className="pl-4 px-1.5 py-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              main (SQLite default schema)
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Queries */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => toggle('root_saved')}
            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-medium"
          >
            {expandedNodes.root_saved ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            )}
            <FileCode2 className="w-3.5 h-3.5 shrink-0 text-sky-500" />
            <span className="truncate">Saved Queries</span>
            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
              {filteredSaved.length}
            </span>
          </button>
          {expandedNodes.root_saved && (
            <div className="pl-4 mt-0.5 space-y-0.5">
              {filteredSaved.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-400">No saved queries yet</div>
              ) : (
                filteredSaved.map((sq) => (
                  <div
                    key={sq.id}
                    className="group flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300 cursor-pointer"
                    onClick={() => {
                      setActiveDatabase(sq.databaseName);
                      addTab({
                        title: `${sq.name}.sql`,
                        databaseName: sq.databaseName,
                        sql: sq.sql,
                        savedQueryId: sq.id,
                      });
                    }}
                  >
                    <span className="truncate">{sq.name}</span>
                    <span className="ml-auto text-[10px] font-mono text-slate-400 group-hover:hidden">
                      {sq.databaseName}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteSavedQuery(sq.id);
                      }}
                      title="Delete saved query"
                      className="ml-auto hidden group-hover:inline-flex p-0.5 rounded hover:text-rose-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Imported Datasets */}
        <div>
          <button
            type="button"
            onClick={() => toggle('root_imported')}
            className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-medium"
          >
            {expandedNodes.root_imported ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            )}
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
            <span className="truncate">Imported Datasets</span>
            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
              {filteredImported.length}
            </span>
          </button>
          {expandedNodes.root_imported && (
            <div className="pl-4 mt-0.5 space-y-0.5">
              {filteredImported.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-400">No CSV imports yet</div>
              ) : (
                filteredImported.map((ds) => (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => {
                      setActiveDatabase(ds.databaseName);
                      setStudioCenterMode({
                        type: 'table_viewer',
                        databaseName: ds.databaseName,
                        tableName: ds.tableName,
                      });
                    }}
                    className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-left text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate font-mono">{ds.tableName}</span>
                    <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                      {ds.rowCount}r
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right-click Context Menu */}
      {contextMenu && (
        <div
          style={{ top: Math.min(contextMenu.y, window.innerHeight - 260), left: Math.min(contextMenu.x, window.innerWidth - 210) }}
          className="fixed z-50 w-52 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-xs text-slate-700 dark:text-slate-200"
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.kind === 'database' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveDatabase(contextMenu.databaseName);
                  addTab({ databaseName: contextMenu.databaseName });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <FileCode2 className="w-3.5 h-3.5" /> New Query Tab
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTableDesigner(contextMenu.databaseName);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Plus className="w-3.5 h-3.5" /> Create Table
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenCsvImport(contextMenu.databaseName);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" /> Import CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenDbProperties(contextMenu.databaseName);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5" /> Properties & Metadata
              </button>
              <button
                type="button"
                onClick={() => {
                  handleExportSqlite(contextMenu.databaseName);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5" /> Export .sqlite File
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setRenamePrompt({
                    kind: 'database',
                    databaseName: contextMenu.databaseName,
                    oldName: contextMenu.databaseName,
                    newName: contextMenu.databaseName,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Edit3 className="w-3.5 h-3.5" /> Rename Database
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete({ kind: 'database', databaseName: contextMenu.databaseName });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Database
              </button>
            </>
          )}

          {contextMenu.kind === 'table' && contextMenu.objectName && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveDatabase(contextMenu.databaseName);
                  setStudioCenterMode({
                    type: 'table_viewer',
                    databaseName: contextMenu.databaseName,
                    tableName: contextMenu.objectName!,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Eye className="w-3.5 h-3.5" /> Edit / View Data
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveDatabase(contextMenu.databaseName);
                  addTab({
                    title: `${contextMenu.objectName}.sql`,
                    databaseName: contextMenu.databaseName,
                    sql: `SELECT *\nFROM "${contextMenu.objectName}"\nLIMIT 100;`,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <FileCode2 className="w-3.5 h-3.5" /> Select Top 100 Rows
              </button>
              <button
                type="button"
                onClick={() => {
                  handleScriptObject(contextMenu.databaseName, contextMenu.objectName!, 'table');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5" /> Script CREATE TABLE
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setRenamePrompt({
                    kind: 'table',
                    databaseName: contextMenu.databaseName,
                    oldName: contextMenu.objectName!,
                    newName: contextMenu.objectName!,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Edit3 className="w-3.5 h-3.5" /> Rename Table
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete({
                    kind: 'table',
                    databaseName: contextMenu.databaseName,
                    tableName: contextMenu.objectName,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" /> Drop Table
              </button>
            </>
          )}

          {contextMenu.kind === 'view' && contextMenu.objectName && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveDatabase(contextMenu.databaseName);
                  addTab({
                    title: `${contextMenu.objectName}.sql`,
                    databaseName: contextMenu.databaseName,
                    sql: `SELECT *\nFROM "${contextMenu.objectName}"\nLIMIT 100;`,
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <FileCode2 className="w-3.5 h-3.5" /> Select Top 100 Rows
              </button>
              <button
                type="button"
                onClick={() => {
                  handleScriptObject(contextMenu.databaseName, contextMenu.objectName!, 'view');
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5" /> Script CREATE VIEW
              </button>
            </>
          )}
        </div>
      )}

      {/* Rename Modal */}
      {renamePrompt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4"
          >
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Rename {renamePrompt.kind === 'database' ? 'Database' : 'Table'}
            </h3>
            <input
              type="text"
              autoFocus
              value={renamePrompt.newName}
              onChange={(e) => setRenamePrompt({ ...renamePrompt, newName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
            />
            {actionError && <div className="text-xs text-rose-500">{actionError}</div>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRenamePrompt(null);
                  setActionError(null);
                }}
                className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Confirm {confirmDelete.kind === 'database' ? 'Database Deletion' : 'Drop Table'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmDelete.kind === 'database'
                ? `Permanently delete "${confirmDelete.databaseName}" and all its local SQLite tables?`
                : `Execute DROP TABLE "${confirmDelete.tableName}" in "${confirmDelete.databaseName}"? This removes all rows permanently.`}
            </p>
            {actionError && <div className="text-xs text-rose-500">{actionError}</div>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(null);
                  setActionError(null);
                }}
                className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConfirm()}
                className="px-3 py-1.5 text-xs font-medium rounded bg-rose-600 hover:bg-rose-500 text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
