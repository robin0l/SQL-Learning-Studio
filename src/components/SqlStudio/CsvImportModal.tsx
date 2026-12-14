import React, { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { sqliteEngine } from '../../db/sqliteEngine';
import { useApp } from '../../state/AppContext';

type InferredType = 'INTEGER' | 'REAL' | 'TEXT';

function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        currentRow.push(currentField);
        if (currentRow.some((f) => f.trim() !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else if (ch !== '\r') {
        currentField += ch;
      }
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.trim() !== '')) {
      rows.push(currentRow);
    }
  }
  return rows;
}

function inferColumnType(samples: string[]): InferredType {
  const nonEmpty = samples.map((s) => s.trim()).filter((s) => s !== '' && s.toUpperCase() !== 'NULL');
  if (nonEmpty.length === 0) return 'TEXT';
  const allInt = nonEmpty.every((v) => /^-?\d+$/.test(v.replace(/,/g, '')));
  if (allInt) return 'INTEGER';
  const allReal = nonEmpty.every((v) => {
    const cleaned = v.replace(/[$,]/g, '');
    return cleaned !== '' && Number.isFinite(Number(cleaned));
  });
  if (allReal) return 'REAL';
  return 'TEXT';
}

export function CsvImportModal({
  databaseName,
  onClose,
}: {
  databaseName: string;
  onClose: () => void;
}) {
  const { persistDatabase, refreshExplorer, recordImportedDataset, addTab } = useApp();

  const [fileName, setFileName] = useState('');
  const [tableName, setTableName] = useState('');
  const [headers, setHeaders] = useState<Array<{ name: string; type: InferredType }>>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{ inserted: number; errors: string[] } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSummary(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (parsed.length < 2) {
        setError('CSV must contain a header row and at least 1 data row.');
        return;
      }
      const rawHeaders = parsed[0];
      const rows = parsed.slice(1);
      const inferred = rawHeaders.map((h, idx) => {
        const cleanCol = h.trim().replace(/[^A-Za-z0-9_]/g, '_') || `col_${idx + 1}`;
        const colSamples = rows.slice(0, 50).map((r) => r[idx] ?? '');
        return {
          name: cleanCol,
          type: inferColumnType(colSamples),
        };
      });

      const baseTbl = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_]/g, '_') || 'imported_table';
      setFileName(file.name);
      setTableName(baseTbl);
      setHeaders(inferred);
      setDataRows(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  const handleImport = async () => {
    setError(null);
    const cleanTbl = tableName.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,60}$/.test(cleanTbl)) {
      setError('Enter a valid SQL table name (letters, numbers, underscores).');
      return;
    }
    setImporting(true);
    try {
      const res = sqliteEngine.importCsvRows(databaseName, cleanTbl, headers, dataRows);
      await persistDatabase(databaseName);
      refreshExplorer(databaseName);
      await recordImportedDataset({
        id: `ds_${Date.now()}`,
        databaseName,
        tableName: cleanTbl,
        fileName: fileName || `${cleanTbl}.csv`,
        rowCount: res.inserted,
        columnCount: headers.length,
        importedAt: new Date().toISOString(),
      });
      setSummary(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Import CSV into <span className="font-mono text-sky-500">{databaseName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!summary ? (
            <>
              {/* File Drop / Picker */}
              <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:border-sky-500 transition-colors bg-slate-50 dark:bg-slate-800/40">
                <Upload className="w-6 h-6 text-sky-500 mb-2" />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {fileName ? `Selected: ${fileName}` : 'Choose a CSV file from your computer'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Columns and SQLite data types are automatically detected
                </span>
                <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
              </label>

              {headers.length > 0 && (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="w-72 space-y-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Target Table Name
                      </label>
                      <input
                        type="text"
                        value={tableName}
                        onChange={(e) => setTableName(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm font-mono rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Detected {headers.length} columns · {dataRows.length} rows
                    </div>
                  </div>

                  {/* Column Configuration */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                    <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200">
                      Column Mapping & Type Inference
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 p-3 max-h-48 overflow-y-auto">
                      {headers.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-1.5 p-1.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70"
                        >
                          <input
                            type="text"
                            value={h.name}
                            onChange={(e) =>
                              setHeaders((prev) =>
                                prev.map((col, idx) => (idx === i ? { ...col, name: e.target.value } : col))
                              )
                            }
                            className="flex-1 min-w-0 px-2 py-1 text-xs font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                          />
                          <select
                            value={h.type}
                            onChange={(e) =>
                              setHeaders((prev) =>
                                prev.map((col, idx) =>
                                  idx === i ? { ...col, type: e.target.value as InferredType } : col
                                )
                              )
                            }
                            className="px-1.5 py-1 text-xs font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                          >
                            <option value="TEXT">TEXT</option>
                            <option value="INTEGER">INTEGER</option>
                            <option value="REAL">REAL</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Data Preview (First {Math.min(8, dataRows.length)} rows)
                    </div>
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 dark:bg-slate-800">
                          <tr>
                            {headers.map((h, i) => (
                              <th key={i} className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-200">
                                {h.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {dataRows.slice(0, 8).map((row, rIdx) => (
                            <tr key={rIdx}>
                              {headers.map((_, cIdx) => (
                                <td key={cIdx} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                                  {row[cIdx] ?? ''}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </div>
              )}
            </>
          ) : (
            <div className="py-6 space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-medium text-sm">
                <CheckCircle2 className="w-5 h-5" />
                CSV Import Complete
              </div>
              <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5 text-slate-700 dark:text-slate-200">
                <div>
                  Table Created: <span className="font-mono font-semibold">{databaseName}.{tableName}</span>
                </div>
                <div className="tabular-nums">Rows Inserted: {summary.inserted}</div>
                <div className="tabular-nums">Row Errors: {summary.errors.length}</div>
              </div>
              {summary.errors.length > 0 && (
                <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 max-h-32 overflow-y-auto">
                  {summary.errors.slice(0, 10).map((e, i) => (
                    <div key={i}>{e}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          {!summary ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={headers.length === 0 || importing}
                onClick={() => void handleImport()}
                className="px-4 py-2 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white"
              >
                {importing ? 'Importing...' : `Import ${dataRows.length} Rows`}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  addTab({
                    title: `${tableName}.sql`,
                    databaseName,
                    sql: `SELECT *\nFROM "${tableName}"\nLIMIT 100;`,
                  });
                  onClose();
                }}
                className="px-4 py-2 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white"
              >
                Query Imported Table
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
