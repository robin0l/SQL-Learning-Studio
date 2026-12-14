import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import type {
  ColumnInfo,
  DatabaseInspection,
  DatabaseMetadata,
  IndexInfo,
  QueryExecutionResult,
  SqlPrimitive,
  StatementResult,
  TableSchema,
  ViewInfo,
} from './types';

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      current += ch;
      if (ch === '*' && next === '/') {
        current += '/';
        i++;
        inBlockComment = false;
      }
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === '-' && next === '-') {
        inLineComment = true;
        current += ch;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        current += ch;
        continue;
      }
    }
    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function stripLeadingComments(stmt: string): string {
  return stmt
    .replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*/g, '')
    .trim();
}

function quoteIdent(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

export class LocalSqliteEngine {
  private sqlJs: SqlJsStatic | null = null;
  private databases = new Map<string, Database>();
  private metadataMap = new Map<string, DatabaseMetadata>();

  async init(): Promise<void> {
    if (this.sqlJs) return;
    this.sqlJs = await initSqlJs({
      locateFile: () => sqlWasmUrl,
      useOldExtensionFunctions: false,
    });
  }

  private ensureSqlJs(): SqlJsStatic {
    if (!this.sqlJs) {
      throw new Error('SQLite WebAssembly engine is not initialized yet.');
    }
    return this.sqlJs;
  }

  loadDatabaseFromBinary(metadata: DatabaseMetadata, binary: Uint8Array): void {
    const SQL = this.ensureSqlJs();
    const existing = this.databases.get(metadata.name);
    if (existing) {
      existing.close();
    }
    const db = new SQL.Database(binary);
    db.run('PRAGMA foreign_keys = ON;');
    this.databases.set(metadata.name, db);
    this.metadataMap.set(metadata.name, {
      ...metadata,
      byteSize: binary.byteLength,
    });
  }

  createDatabase(name: string, description: string, isSample = false, seedSql?: string): DatabaseMetadata {
    const SQL = this.ensureSqlJs();
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Database name cannot be empty.');
    if (this.databases.has(cleanName)) {
      throw new Error(`Database "${cleanName}" already exists.`);
    }

    const db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    if (seedSql) {
      db.exec(seedSql);
    }
    const exported = db.export();
    const now = new Date().toISOString();
    const meta: DatabaseMetadata = {
      name: cleanName,
      description: description.trim() || 'Local SQLite workspace database',
      dialect: 'sqlite',
      createdAt: now,
      updatedAt: now,
      isSample,
      schemas: ['main'],
      logicalFileLabel: `${cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.sqlite`,
      byteSize: exported.byteLength,
    };
    this.databases.set(cleanName, db);
    this.metadataMap.set(cleanName, meta);
    return meta;
  }

  renameDatabase(oldName: string, newName: string): DatabaseMetadata {
    const cleanNew = newName.trim();
    if (!cleanNew) throw new Error('New database name cannot be empty.');
    if (oldName === cleanNew) {
      const meta = this.metadataMap.get(oldName);
      if (!meta) throw new Error(`Database "${oldName}" not found.`);
      return meta;
    }
    if (this.databases.has(cleanNew)) {
      throw new Error(`Database "${cleanNew}" already exists.`);
    }
    const db = this.databases.get(oldName);
    const meta = this.metadataMap.get(oldName);
    if (!db || !meta) throw new Error(`Database "${oldName}" not found.`);

    this.databases.delete(oldName);
    this.metadataMap.delete(oldName);

    const updated: DatabaseMetadata = {
      ...meta,
      name: cleanNew,
      updatedAt: new Date().toISOString(),
      logicalFileLabel: `${cleanNew.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.sqlite`,
    };
    this.databases.set(cleanNew, db);
    this.metadataMap.set(cleanNew, updated);
    return updated;
  }

  deleteDatabase(name: string): void {
    const db = this.databases.get(name);
    if (db) {
      db.close();
    }
    this.databases.delete(name);
    this.metadataMap.delete(name);
  }

  exportDatabaseBinary(name: string): Uint8Array {
    const db = this.databases.get(name);
    if (!db) throw new Error(`Database "${name}" not found.`);
    const bytes = db.export();
    const meta = this.metadataMap.get(name);
    if (meta) {
      meta.byteSize = bytes.byteLength;
      meta.updatedAt = new Date().toISOString();
    }
    return bytes;
  }

  listDatabaseNames(): string[] {
    return Array.from(this.databases.keys());
  }

  getDatabaseMetadata(name: string): DatabaseMetadata | undefined {
    return this.metadataMap.get(name);
  }

  executeQuery(databaseName: string, sql: string): QueryExecutionResult {
    const db = this.databases.get(databaseName);
    const executedAt = new Date().toISOString();
    const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (!db) {
      return {
        id,
        success: false,
        databaseName,
        dialect: 'sqlite',
        sql,
        durationMs: 0,
        statementResults: [],
        messages: [`Database "${databaseName}" does not exist.`],
        errorMessage: `Database "${databaseName}" does not exist.`,
        executedAt,
      };
    }

    const statements = splitSqlStatements(sql);
    if (statements.length === 0) {
      return {
        id,
        success: false,
        databaseName,
        dialect: 'sqlite',
        sql,
        durationMs: 0,
        statementResults: [],
        messages: ['No executable SQL statements found.'],
        errorMessage: 'Editor is empty or contains only comments.',
        executedAt,
      };
    }

    const start = performance.now();
    const statementResults: StatementResult[] = [];
    const messages: string[] = [];

    try {
      for (let idx = 0; idx < statements.length; idx++) {
        const stmt = statements[idx];
        const stripped = stripLeadingComments(stmt);
        if (!stripped) continue;

        const keyword = stripped.split(/\s+/)[0]?.toUpperCase() || '';
        const isDmlKeyword =
          keyword === 'INSERT' ||
          keyword === 'UPDATE' ||
          keyword === 'DELETE' ||
          keyword === 'REPLACE';
        const isResultQuery =
          keyword === 'SELECT' ||
          keyword === 'WITH' ||
          keyword === 'PRAGMA' ||
          keyword === 'EXPLAIN' ||
          keyword === 'VALUES';

        const execRes = db.exec(stmt);
        const rawModified = db.getRowsModified();

        if (execRes.length > 0) {
          for (const res of execRes) {
            statementResults.push({
              statement: stmt,
              columns: res.columns,
              rows: res.values as SqlPrimitive[][],
              rowCount: res.values.length,
              rowsModified: isDmlKeyword ? rawModified : 0,
              isSelect: true,
            });
            messages.push(
              `Statement ${idx + 1}: Returned ${res.values.length} row${res.values.length === 1 ? '' : 's'}.`
            );
          }
        } else if (isResultQuery) {
          // Check whether the statement actually projects result columns (e.g., 0-row SELECT vs WITH ... DELETE/UPDATE)
          let cols: string[] = [];
          try {
            const prepared = db.prepare(stmt);
            cols = prepared.getColumnNames();
            prepared.free();
          } catch {
            cols = [];
          }
          const actuallySelect = cols.length > 0 || keyword !== 'WITH';
          const modified = actuallySelect ? 0 : rawModified;
          statementResults.push({
            statement: stmt,
            columns: cols,
            rows: [],
            rowCount: 0,
            rowsModified: modified,
            isSelect: actuallySelect,
          });
          if (actuallySelect) {
            messages.push(`Statement ${idx + 1}: Query executed successfully. 0 rows returned.`);
          } else {
            messages.push(
              `Statement ${idx + 1} (CTE DML): ${modified} row${modified === 1 ? '' : 's'} affected.`
            );
          }
        } else {
          const modified = isDmlKeyword ? rawModified : 0;
          statementResults.push({
            statement: stmt,
            columns: [],
            rows: [],
            rowCount: 0,
            rowsModified: modified,
            isSelect: false,
          });
          if (isDmlKeyword) {
            messages.push(
              `Statement ${idx + 1} (${keyword}): ${modified} row${modified === 1 ? '' : 's'} affected.`
            );
          } else {
            messages.push(`Statement ${idx + 1} (${keyword || 'SQL'}): Command completed successfully.`);
          }
        }
      }

      const durationMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));
      const meta = this.metadataMap.get(databaseName);
      if (meta) {
        meta.updatedAt = new Date().toISOString();
        meta.byteSize = db.export().byteLength;
      }

      return {
        id,
        success: true,
        databaseName,
        dialect: 'sqlite',
        sql,
        durationMs,
        statementResults,
        messages,
        executedAt,
      };
    } catch (err) {
      const durationMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));
      const errMsg = err instanceof Error ? err.message : String(err);
      const extraHint =
        /^\s*(CREATE\s+DATABASE|USE\s+)/i.test(sql)
          ? ' Note: SQLite does not support CREATE DATABASE or USE statements in SQL; use the Database Explorer (+) button or database selector dropdown to create and switch databases.'
          : '';
      return {
        id,
        success: false,
        databaseName,
        dialect: 'sqlite',
        sql,
        durationMs,
        statementResults,
        messages: [...messages, `SQLite Error: ${errMsg}${extraHint}`],
        errorMessage: errMsg,
        executedAt,
      };
    }
  }

  runParameterized(databaseName: string, sql: string, params: SqlPrimitive[]): void {
    const db = this.databases.get(databaseName);
    if (!db) throw new Error(`Database "${databaseName}" not found.`);
    const stmt = db.prepare(sql);
    try {
      stmt.bind(params);
      stmt.step();
    } finally {
      stmt.free();
    }
  }

  inspectDatabase(databaseName: string): DatabaseInspection | null {
    const db = this.databases.get(databaseName);
    const meta = this.metadataMap.get(databaseName);
    if (!db || !meta) return null;

    const masterRes = db.exec(
      `SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name;`
    );
    const entries = masterRes[0]?.values ?? [];

    const allIndexes: IndexInfo[] = [];
    const tables: TableSchema[] = [];
    const views: ViewInfo[] = [];

    for (const [type, name, tblName, sql] of entries) {
      if (type === 'index') {
        const idxColsRes = db.exec(`PRAGMA index_info(${quoteIdent(String(name))});`);
        const cols = (idxColsRes[0]?.values ?? []).map((r) => String(r[2]));
        const idxSql = sql ? String(sql) : null;
        allIndexes.push({
          name: String(name),
          tableName: String(tblName),
          unique: idxSql ? /\bUNIQUE\b/i.test(idxSql) : false,
          columns: cols,
          sql: idxSql,
        });
      }
    }

    for (const [type, name, , sql] of entries) {
      const objName = String(name);
      if (type === 'table') {
        const colRes = db.exec(`PRAGMA table_info(${quoteIdent(objName)});`);
        const fkRes = db.exec(`PRAGMA foreign_key_list(${quoteIdent(objName)});`);
        const idxListRes = db.exec(`PRAGMA index_list(${quoteIdent(objName)});`);

        const fkMap = new Map<string, { table: string; toColumn: string }>();
        for (const row of fkRes[0]?.values ?? []) {
          const fromCol = String(row[3]);
          const refTable = String(row[2]);
          const toCol = String(row[4]);
          fkMap.set(fromCol, { table: refTable, toColumn: toCol });
        }

        const uniqueSingleCols = new Set<string>();
        for (const idxRow of idxListRes[0]?.values ?? []) {
          const idxName = String(idxRow[1]);
          const isUnique = Number(idxRow[2]) === 1;
          if (isUnique) {
            const infoRes = db.exec(`PRAGMA index_info(${quoteIdent(idxName)});`);
            const cols = infoRes[0]?.values ?? [];
            if (cols.length === 1) {
              uniqueSingleCols.add(String(cols[0][2]));
            }
          }
        }

        const columns: ColumnInfo[] = (colRes[0]?.values ?? []).map((r) => {
          const colName = String(r[1]);
          return {
            cid: Number(r[0]),
            name: colName,
            type: String(r[2] || 'TEXT'),
            notnull: Number(r[3]) === 1,
            defaultValue: r[4] !== null && r[4] !== undefined ? String(r[4]) : null,
            pk: Number(r[5]),
            isUnique: uniqueSingleCols.has(colName),
            foreignKey: fkMap.get(colName) ?? null,
          };
        });

        let rowCount = 0;
        try {
          const cntRes = db.exec(`SELECT COUNT(*) FROM ${quoteIdent(objName)};`);
          rowCount = Number(cntRes[0]?.values?.[0]?.[0] ?? 0);
        } catch {
          rowCount = 0;
        }

        tables.push({
          name: objName,
          schemaGroup: 'main',
          rowCount,
          columns,
          indexes: allIndexes.filter((i) => i.tableName === objName),
          sql: sql ? String(sql) : null,
        });
      } else if (type === 'view') {
        const colRes = db.exec(`PRAGMA table_info(${quoteIdent(objName)});`);
        const columns: ColumnInfo[] = (colRes[0]?.values ?? []).map((r) => ({
          cid: Number(r[0]),
          name: String(r[1]),
          type: String(r[2] || 'TEXT'),
          notnull: Number(r[3]) === 1,
          defaultValue: null,
          pk: 0,
        }));
        views.push({
          name: objName,
          sql: sql ? String(sql) : null,
          columns,
        });
      }
    }

    return {
      metadata: {
        ...meta,
        byteSize: db.export().byteLength,
      },
      tables,
      views,
      indexes: allIndexes,
      functions: [
        'COUNT()',
        'SUM()',
        'AVG()',
        'MIN()',
        'MAX()',
        'COALESCE()',
        'ROW_NUMBER()',
        'RANK()',
        'DENSE_RANK()',
        'LAG()',
        'LEAD()',
        'STRFTIME()',
        'SUBSTR()',
        'ROUND()',
      ],
    };
  }

  getSchemaSummaryText(databaseName: string): string {
    const info = this.inspectDatabase(databaseName);
    if (!info) return '';
    const lines: string[] = [`Database: ${databaseName} (SQLite 3)`];
    for (const t of info.tables) {
      const cols = t.columns
        .map((c) => {
          const flags: string[] = [];
          if (c.pk > 0) flags.push('PK');
          if (c.foreignKey) flags.push(`FK->${c.foreignKey.table}.${c.foreignKey.toColumn}`);
          if (c.notnull && c.pk === 0) flags.push('NOT NULL');
          return `${c.name} ${c.type}${flags.length ? ` [${flags.join(', ')}]` : ''}`;
        })
        .join(', ');
      lines.push(`- ${t.name} (${t.rowCount} rows): ${cols}`);
    }
    if (info.views.length > 0) {
      lines.push(`Views: ${info.views.map((v) => v.name).join(', ')}`);
    }
    return lines.join('\n');
  }

  importCsvRows(
    databaseName: string,
    tableName: string,
    columns: Array<{ name: string; type: 'INTEGER' | 'REAL' | 'TEXT' }>,
    rows: string[][]
  ): { inserted: number; errors: string[] } {
    const db = this.databases.get(databaseName);
    if (!db) throw new Error(`Database "${databaseName}" not found.`);

    const colDefs = columns.map((c) => `${quoteIdent(c.name)} ${c.type}`).join(', ');
    db.exec(`CREATE TABLE ${quoteIdent(tableName)} (${colDefs});`);

    const placeholders = columns.map(() => '?').join(', ');
    const insertSql = `INSERT INTO ${quoteIdent(tableName)} (${columns.map((c) => quoteIdent(c.name)).join(', ')}) VALUES (${placeholders});`;

    let inserted = 0;
    const errors: string[] = [];

    db.exec('BEGIN TRANSACTION;');
    const stmt = db.prepare(insertSql);
    try {
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        try {
          const bound: SqlPrimitive[] = columns.map((col, idx) => {
            const raw = (row[idx] ?? '').trim();
            if (raw === '' || raw.toUpperCase() === 'NULL') return null;
            if (col.type === 'INTEGER') {
              const num = Number(raw.replace(/,/g, ''));
              return Number.isInteger(num) ? num : raw;
            }
            if (col.type === 'REAL') {
              const num = Number(raw.replace(/[$,]/g, ''));
              return Number.isFinite(num) ? num : raw;
            }
            return raw;
          });
          stmt.bind(bound);
          stmt.step();
          stmt.reset();
          inserted++;
        } catch (err) {
          errors.push(`Row ${r + 1}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      stmt.free();
    }

    return { inserted, errors };
  }
}

export const sqliteEngine = new LocalSqliteEngine();
