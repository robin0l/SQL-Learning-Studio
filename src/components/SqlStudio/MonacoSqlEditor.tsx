import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import Editor, { loader, type OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import type { DatabaseInspection } from '../../db/types';
import { extractTableAliases, formatSql } from '../../utils/sqlFormatter';

// Configure Monaco to use the bundled local package instead of an external CDN
if (typeof window !== 'undefined') {
  (window as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
    getWorker() {
      const blob = new Blob(['self.onmessage = () => {};'], { type: 'application/javascript' });
      return new Worker(URL.createObjectURL(blob));
    },
  };
}
loader.config({ monaco });

let themesDefined = false;
function ensureCustomThemes(monacoInstance: typeof monaco) {
  if (themesDefined) return;
  themesDefined = true;

  monacoInstance.editor.defineTheme('sql-studio-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword.sql', foreground: '38BDF8', fontStyle: 'bold' },
      { token: 'keyword', foreground: '38BDF8', fontStyle: 'bold' },
      { token: 'operator.sql', foreground: '94A3B8' },
      { token: 'string.sql', foreground: '34D399' },
      { token: 'string', foreground: '34D399' },
      { token: 'number', foreground: 'FBBF24' },
      { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
      { token: 'predefined.sql', foreground: 'C084FC' },
    ],
    colors: {
      'editor.background': '#0B1120',
      'editor.foreground': '#E2E8F0',
      'editorLineNumber.foreground': '#475569',
      'editorLineNumber.activeForeground': '#94A3B8',
      'editor.lineHighlightBackground': '#131D33',
      'editor.selectionBackground': '#0284C744',
      'editor.inactiveSelectionBackground': '#0284C722',
      'editorCursor.foreground': '#38BDF8',
      'editorSuggestWidget.background': '#0F172A',
      'editorSuggestWidget.border': '#1E293B',
      'editorSuggestWidget.selectedBackground': '#1E293B',
      'editorHoverWidget.background': '#0F172A',
      'editorHoverWidget.border': '#1E293B',
      'editorGutter.background': '#0B1120',
    },
  });

  monacoInstance.editor.defineTheme('sql-studio-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'keyword.sql', foreground: '0369A1', fontStyle: 'bold' },
      { token: 'keyword', foreground: '0369A1', fontStyle: 'bold' },
      { token: 'string.sql', foreground: '047857' },
      { token: 'string', foreground: '047857' },
      { token: 'number', foreground: 'B45309' },
      { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
      { token: 'predefined.sql', foreground: '7E22CE' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#0F172A',
      'editorLineNumber.foreground': '#94A3B8',
      'editorLineNumber.activeForeground': '#334155',
      'editor.lineHighlightBackground': '#F8FAFC',
      'editor.selectionBackground': '#0284C726',
      'editorCursor.foreground': '#0284C7',
      'editorSuggestWidget.background': '#FFFFFF',
      'editorSuggestWidget.border': '#E2E8F0',
      'editorHoverWidget.background': '#FFFFFF',
      'editorHoverWidget.border': '#E2E8F0',
    },
  });
}

const SQLITE_KEYWORDS = [
  'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE',
  'IS NULL', 'IS NOT NULL', 'AS', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
  'GROUP BY', 'HAVING', 'INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'ON', 'USING',
  'UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT', 'WITH', 'RECURSIVE',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
  'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'CREATE VIEW', 'DROP VIEW',
  'CREATE INDEX', 'DROP INDEX', 'IF NOT EXISTS', 'PRIMARY KEY', 'AUTOINCREMENT',
  'FOREIGN KEY', 'REFERENCES', 'UNIQUE', 'DEFAULT', 'CHECK', 'CONSTRAINT',
  'BEGIN TRANSACTION', 'COMMIT', 'ROLLBACK', 'PRAGMA', 'EXPLAIN QUERY PLAN',
  'OVER', 'PARTITION BY', 'ROWS BETWEEN', 'UNBOUNDED PRECEDING', 'CURRENT ROW',
  'EXISTS', 'NOT EXISTS', 'CAST',
];

const SQLITE_FUNCTIONS: Array<{ label: string; insertText: string; detail: string }> = [
  { label: 'COUNT(*)', insertText: 'COUNT(${1:*})', detail: 'Count matching rows' },
  { label: 'COUNT(DISTINCT )', insertText: 'COUNT(DISTINCT ${1:column})', detail: 'Count unique non-null values' },
  { label: 'SUM()', insertText: 'SUM(${1:column})', detail: 'Sum numeric column values' },
  { label: 'AVG()', insertText: 'AVG(${1:column})', detail: 'Average numeric values' },
  { label: 'MIN()', insertText: 'MIN(${1:column})', detail: 'Minimum value' },
  { label: 'MAX()', insertText: 'MAX(${1:column})', detail: 'Maximum value' },
  { label: 'ROUND()', insertText: 'ROUND(${1:expr}, ${2:2})', detail: 'Round numeric expression' },
  { label: 'COALESCE()', insertText: 'COALESCE(${1:expr}, ${2:fallback})', detail: 'First non-null expression' },
  { label: 'NULLIF()', insertText: 'NULLIF(${1:a}, ${2:b})', detail: 'Return NULL if a = b' },
  { label: 'ABS()', insertText: 'ABS(${1:expr})', detail: 'Absolute value' },
  { label: 'LENGTH()', insertText: 'LENGTH(${1:text})', detail: 'String character length' },
  { label: 'LOWER()', insertText: 'LOWER(${1:text})', detail: 'Convert string to lowercase' },
  { label: 'UPPER()', insertText: 'UPPER(${1:text})', detail: 'Convert string to uppercase' },
  { label: 'TRIM()', insertText: 'TRIM(${1:text})', detail: 'Trim leading/trailing spaces' },
  { label: 'SUBSTR()', insertText: 'SUBSTR(${1:text}, ${2:1}, ${3:4})', detail: 'Extract substring' },
  { label: 'REPLACE()', insertText: 'REPLACE(${1:text}, ${2:old}, ${3:new})', detail: 'Replace text occurrences' },
  { label: 'STRFTIME()', insertText: "STRFTIME('${1:%Y-%m}', ${2:date_col})", detail: 'Format date/time string' },
  { label: 'DATE()', insertText: 'DATE(${1:date_col})', detail: 'Extract YYYY-MM-DD date' },
  { label: 'DATETIME()', insertText: 'DATETIME(${1:date_col})', detail: 'Format YYYY-MM-DD HH:MM:SS' },
  { label: 'JULIANDAY()', insertText: 'JULIANDAY(${1:date_col})', detail: 'Julian day number for date diff' },
  {
    label: 'ROW_NUMBER() OVER ()',
    insertText: 'ROW_NUMBER() OVER (PARTITION BY ${1:group_col} ORDER BY ${2:sort_col} DESC)',
    detail: 'Unique sequential row number per partition',
  },
  {
    label: 'RANK() OVER ()',
    insertText: 'RANK() OVER (PARTITION BY ${1:group_col} ORDER BY ${2:sort_col} DESC)',
    detail: 'Rank with gaps on ties',
  },
  {
    label: 'DENSE_RANK() OVER ()',
    insertText: 'DENSE_RANK() OVER (PARTITION BY ${1:group_col} ORDER BY ${2:sort_col} DESC)',
    detail: 'Rank without gaps on ties',
  },
  {
    label: 'LAG() OVER ()',
    insertText: 'LAG(${1:col}, ${2:1}) OVER (PARTITION BY ${3:group_col} ORDER BY ${4:sort_col})',
    detail: 'Access previous row value in partition',
  },
  {
    label: 'LEAD() OVER ()',
    insertText: 'LEAD(${1:col}, ${2:1}) OVER (PARTITION BY ${3:group_col} ORDER BY ${4:sort_col})',
    detail: 'Access next row value in partition',
  },
  {
    label: 'SUM() OVER ()',
    insertText: 'SUM(${1:col}) OVER (PARTITION BY ${2:group_col} ORDER BY ${3:sort_col})',
    detail: 'Running or partitioned window sum',
  },
];

export interface EditorCursorInfo {
  line: number;
  column: number;
  hasSelection: boolean;
  selectedLength: number;
}

export interface MonacoSqlEditorHandle {
  runSelectionOrAll: () => void;
  getSelectedOrAllSql: () => string;
  format: () => void;
  insertSnippet: (text: string) => void;
  focus: () => void;
}

interface MonacoSqlEditorProps {
  value: string;
  onChange: (next: string) => void;
  onRun?: (sqlToRun: string) => void;
  onCursorChange?: (info: EditorCursorInfo) => void;
  inspection?: DatabaseInspection | null;
  theme?: 'dark' | 'light';
  fontSize?: number;
  tabSize?: number;
  autocompleteEnabled?: boolean;
  height?: string;
}

export const MonacoSqlEditor = forwardRef<MonacoSqlEditorHandle, MonacoSqlEditorProps>(
  function MonacoSqlEditor(
    {
      value,
      onChange,
      onRun,
      onCursorChange,
      inspection,
      theme = 'dark',
      fontSize = 13,
      tabSize = 2,
      autocompleteEnabled = true,
      height = '100%',
    },
    ref
  ) {
    const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
    const onRunRef = useRef(onRun);
    onRunRef.current = onRun;
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const onCursorChangeRef = useRef(onCursorChange);
    onCursorChangeRef.current = onCursorChange;
    const inspectionRef = useRef(inspection);
    inspectionRef.current = inspection;
    const autocompleteRef = useRef(autocompleteEnabled);
    autocompleteRef.current = autocompleteEnabled;
    const tabSizeRef = useRef(tabSize);
    tabSizeRef.current = tabSize;

    const getSelectedOrAll = () => {
      const editor = editorRef.current;
      if (!editor) return value;
      const sel = editor.getSelection();
      const model = editor.getModel();
      if (sel && model && !sel.isEmpty()) {
        return model.getValueInRange(sel);
      }
      return editor.getValue();
    };

    const runFormat = () => {
      const editor = editorRef.current;
      if (!editor) return;
      const current = editor.getValue();
      const formatted = formatSql(current, tabSizeRef.current);
      if (formatted !== current) {
        const model = editor.getModel();
        if (model) {
          editor.pushUndoStop();
          editor.executeEdits('sql-formatter', [
            {
              range: model.getFullModelRange(),
              text: formatted,
            },
          ]);
          editor.pushUndoStop();
        } else {
          onChangeRef.current(formatted);
        }
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        runSelectionOrAll: () => {
          onRunRef.current?.(getSelectedOrAll());
        },
        getSelectedOrAllSql: getSelectedOrAll,
        format: runFormat,
        insertSnippet: (text: string) => {
          const editor = editorRef.current;
          if (!editor) return;
          const sel = editor.getSelection();
          if (sel) {
            editor.executeEdits('sql-snippet', [{ range: sel, text }]);
            editor.focus();
          }
        },
        focus: () => {
          editorRef.current?.focus();
        },
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    useEffect(() => {
      const completionDisposable = monaco.languages.registerCompletionItemProvider('sql', {
        triggerCharacters: ['.', ' '],
        provideCompletionItems(model, position) {
          if (!autocompleteRef.current) {
            return { suggestions: [] };
          }
          const insp = inspectionRef.current;
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
          const dotMatch = linePrefix.match(/(?:"([^"]+)"|`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*))\.\s*([A-Za-z0-9_]*)$/);

          const fullSql = model.getValue();
          const allTableAndViewNames = [
            ...(insp?.tables.map((t) => t.name) ?? []),
            ...(insp?.views.map((v) => v.name) ?? []),
          ];
          const aliasMap = extractTableAliases(fullSql, allTableAndViewNames);

          // 1. Qualifier dot completion: `Orders.` or `o.`
          if (dotMatch && insp) {
            const qualifier = (dotMatch[1] || dotMatch[2] || dotMatch[3] || '').toLowerCase();
            const targetName = aliasMap.get(qualifier);
            const matchedTable = insp.tables.find((t) => t.name.toLowerCase() === (targetName ?? qualifier).toLowerCase());
            const matchedView = insp.views.find((v) => v.name.toLowerCase() === (targetName ?? qualifier).toLowerCase());
            const cols = matchedTable?.columns ?? matchedView?.columns ?? [];
            if (cols.length > 0) {
              const ownerName = matchedTable?.name ?? matchedView?.name ?? qualifier;
              return {
                suggestions: cols.map((col, idx) => {
                  const flags: string[] = [col.type];
                  if (col.pk > 0) flags.push('PK');
                  if (col.foreignKey) flags.push(`FK->${col.foreignKey.table}.${col.foreignKey.toColumn}`);
                  if (col.notnull && col.pk === 0) flags.push('NOT NULL');
                  return {
                    label: col.name,
                    kind: monaco.languages.CompletionItemKind.Field,
                    detail: `${ownerName}.${col.name} (${flags.join(', ')})`,
                    documentation: matchedTable
                      ? `Column of table ${ownerName} (${matchedTable.rowCount} rows)`
                      : `Column of view ${ownerName}`,
                    insertText: col.name,
                    sortText: `0_${String(idx).padStart(3, '0')}`,
                    range,
                  };
                }),
              };
            }
          }

          const suggestions: monaco.languages.CompletionItem[] = [];
          const referencedTables = new Set(
            Array.from(aliasMap.values()).map((n) => n.toLowerCase())
          );

          // 2. Active database tables & views + contextual columns
          if (insp) {
            for (const tbl of insp.tables) {
              const colPreview = tbl.columns.map((c) => `${c.name}: ${c.type}`).join('\n');
              suggestions.push({
                label: tbl.name,
                kind: monaco.languages.CompletionItemKind.Class,
                detail: `Table · ${tbl.rowCount.toLocaleString()} rows`,
                documentation: {
                  value: `**${tbl.name}** (${tbl.columns.length} columns)\n\n\`\`\`\n${colPreview}\n\`\`\``,
                },
                insertText: tbl.name,
                sortText: `1_${tbl.name}`,
                range,
              });

              const isReferenced = referencedTables.has(tbl.name.toLowerCase());
              for (const col of tbl.columns) {
                const flags = [col.type];
                if (col.pk > 0) flags.push('PK');
                if (col.foreignKey) flags.push(`FK -> ${col.foreignKey.table}.${col.foreignKey.toColumn}`);
                suggestions.push({
                  label: col.name,
                  kind: monaco.languages.CompletionItemKind.Field,
                  detail: `${tbl.name}.${col.name} (${flags.join(', ')})`,
                  insertText: col.name,
                  sortText: isReferenced ? `0_${col.name}_${tbl.name}` : `2_${col.name}_${tbl.name}`,
                  range,
                });
              }
            }

            for (const v of insp.views) {
              suggestions.push({
                label: v.name,
                kind: monaco.languages.CompletionItemKind.Interface,
                detail: 'View',
                documentation: v.sql || undefined,
                insertText: v.name,
                sortText: `1_${v.name}`,
                range,
              });
            }
          }

          // 3. SQLite keywords
          for (const kw of SQLITE_KEYWORDS) {
            suggestions.push({
              label: kw,
              kind: monaco.languages.CompletionItemKind.Keyword,
              insertText: kw,
              sortText: `3_${kw}`,
              range,
            });
          }

          // 4. SQLite aggregate / scalar / window functions
          for (const fn of SQLITE_FUNCTIONS) {
            suggestions.push({
              label: fn.label,
              kind: monaco.languages.CompletionItemKind.Function,
              detail: fn.detail,
              insertText: fn.insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              sortText: `4_${fn.label}`,
              range,
            });
          }

          return { suggestions };
        },
      });

      const hoverDisposable = monaco.languages.registerHoverProvider('sql', {
        provideHover(model, position) {
          const insp = inspectionRef.current;
          if (!insp) return null;
          const word = model.getWordAtPosition(position);
          if (!word) return null;

          const token = word.word;
          const tokenLower = token.toLowerCase();

          // Check if token is a table
          const tbl = insp.tables.find((t) => t.name.toLowerCase() === tokenLower);
          if (tbl) {
            const cols = tbl.columns
              .map((c) => {
                const extra = [
                  c.type,
                  c.pk > 0 ? 'PRIMARY KEY' : '',
                  c.notnull && c.pk === 0 ? 'NOT NULL' : '',
                  c.foreignKey ? `FK -> ${c.foreignKey.table}.${c.foreignKey.toColumn}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
                return `- \`${c.name}\` (${extra})`;
              })
              .join('\n');
            return {
              range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
              contents: [
                { value: `**Table \`${tbl.name}\`** — ${tbl.rowCount.toLocaleString()} rows` },
                { value: cols },
              ],
            };
          }

          // Check if token is a column in any table
          const matches: string[] = [];
          for (const t of insp.tables) {
            const col = t.columns.find((c) => c.name.toLowerCase() === tokenLower);
            if (col) {
              const tags = [col.type];
              if (col.pk > 0) tags.push('PK');
              if (col.foreignKey) tags.push(`FK -> ${col.foreignKey.table}.${col.foreignKey.toColumn}`);
              matches.push(`- **${t.name}.${col.name}** (\`${tags.join(', ')}\`)`);
            }
          }
          if (matches.length > 0) {
            return {
              range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
              contents: [{ value: `**Column \`${token}\`**\n\n${matches.join('\n')}` }],
            };
          }

          return null;
        },
      });

      return () => {
        completionDisposable.dispose();
        hoverDisposable.dispose();
      };
    }, []);

    const handleMount: OnMount = (editor, monacoInstance) => {
      ensureCustomThemes(monacoInstance);
      monacoInstance.editor.setTheme(theme === 'dark' ? 'sql-studio-dark' : 'sql-studio-light');
      editorRef.current = editor;

      const emitCursor = () => {
        const pos = editor.getPosition();
        const sel = editor.getSelection();
        const model = editor.getModel();
        if (!pos) return;
        const selectedLength =
          sel && model && !sel.isEmpty() ? model.getValueInRange(sel).length : 0;
        onCursorChangeRef.current?.({
          line: pos.lineNumber,
          column: pos.column,
          hasSelection: selectedLength > 0,
          selectedLength,
        });
      };

      editor.onDidChangeCursorPosition(emitCursor);
      editor.onDidChangeCursorSelection(emitCursor);
      emitCursor();

      const executeShortcut = () => {
        onRunRef.current?.(getSelectedOrAll());
      };

      editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, executeShortcut);
      editor.addCommand(monacoInstance.KeyCode.F5, executeShortcut);
      editor.addCommand(
        monacoInstance.KeyMod.Shift | monacoInstance.KeyMod.Alt | monacoInstance.KeyCode.KeyF,
        runFormat
      );
    };

    return (
      <Editor
        height={height}
        language="sql"
        theme={theme === 'dark' ? 'sql-studio-dark' : 'sql-studio-light'}
        value={value}
        onChange={(val) => onChange(val ?? '')}
        onMount={handleMount}
        options={{
          fontSize,
          tabSize,
          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          lineNumbers: 'on',
          glyphMargin: false,
          folding: true,
          lineDecorationsWidth: 10,
          matchBrackets: 'always',
          wordWrap: 'on',
          padding: { top: 12, bottom: 12 },
          quickSuggestions: autocompleteEnabled,
          suggestOnTriggerCharacters: autocompleteEnabled,
          suggestSelection: 'first',
          wordBasedSuggestions: 'off',
          renderLineHighlight: 'line',
          cursorBlinking: 'smooth',
          smoothScrolling: true,
        }}
      />
    );
  }
);
