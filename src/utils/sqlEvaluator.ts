import { sqliteEngine } from '../db/sqliteEngine';
import type { SqlPrimitive } from '../db/types';

export interface EvaluationResult {
  passed: boolean;
  scores: {
    resultCorrectness: number;
    conceptApplication: number;
    queryStructure: number;
    readability: number;
    overall: number;
  };
  feedback: string[];
  alternativeApproachAccepted?: string;
  userRowCount: number;
  expectedRowCount: number;
  userColumns: string[];
  expectedColumns: string[];
}

export interface ExpectedOutputPreview {
  columns: string[];
  rowCount: number;
  sampleRows: SqlPrimitive[][];
}

export function getChallengeExpectedPreview(
  databaseName: string,
  solutionSql: string
): ExpectedOutputPreview | null {
  const exec = sqliteEngine.executeQuery(databaseName, solutionSql);
  if (!exec.success || exec.statementResults.length === 0) return null;
  const last = exec.statementResults[exec.statementResults.length - 1];
  if (!last || !last.isSelect) return null;
  return {
    columns: last.columns,
    rowCount: last.rows.length,
    sampleRows: last.rows.slice(0, 3),
  };
}

function normalizeValue(v: SqlPrimitive): string {
  if (v === null || v === undefined) return '__NULL__';
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  }
  if (v instanceof Uint8Array) return `[BLOB:${v.byteLength}]`;
  const trimmed = String(v).trim();
  const asNum = Number(trimmed);
  if (trimmed !== '' && Number.isFinite(asNum) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number.isInteger(asNum) ? String(asNum) : asNum.toFixed(2);
  }
  return trimmed;
}

function rowSignature(row: SqlPrimitive[]): string {
  return JSON.stringify(row.map(normalizeValue));
}

/**
 * If userCols is a 1-to-1 permutation of expectedCols by lowercased column name,
 * returns an index mapping `[userIdxForExpCol0, userIdxForExpCol1, ...]`, else null.
 */
function buildColumnPermutationMap(
  userCols: string[],
  expectedCols: string[]
): number[] | null {
  if (userCols.length !== expectedCols.length || userCols.length === 0) return null;
  const uLower = userCols.map((c) => c.trim().toLowerCase());
  const eLower = expectedCols.map((c) => c.trim().toLowerCase());

  // Already in identical order
  if (uLower.every((c, idx) => c === eLower[idx])) return null;

  const used = new Set<number>();
  const mapping: number[] = [];
  for (const expName of eLower) {
    const foundIdx = uLower.findIndex((uName, idx) => uName === expName && !used.has(idx));
    if (foundIdx === -1) return null;
    used.add(foundIdx);
    mapping.push(foundIdx);
  }
  return mapping;
}

function detectAlternativeStrategy(userSql: string, solutionSql: string): string | undefined {
  const u = userSql.toUpperCase();
  const s = solutionSql.toUpperCase();

  if (s.includes('LEFT JOIN') && s.includes('IS NULL') && u.includes('NOT EXISTS')) {
    return 'Alternative anti-join pattern accepted (NOT EXISTS instead of LEFT JOIN ... IS NULL).';
  }
  if (s.includes('NOT EXISTS') && u.includes('LEFT JOIN') && u.includes('IS NULL')) {
    return 'Alternative anti-join pattern accepted (LEFT JOIN ... IS NULL instead of NOT EXISTS).';
  }
  if (s.includes('NOT EXISTS') && u.includes('NOT IN')) {
    return 'Alternative anti-join pattern accepted (NOT IN). Note: NOT EXISTS remains safer if nullable columns exist.';
  }
  if (/\bWITH\b/.test(s) && !/\bWITH\b/.test(u) && (u.match(/\bSELECT\b/g)?.length ?? 0) > 1) {
    return 'Alternative derived-table subquery accepted in place of a CTE.';
  }
  if (!/\bWITH\b/.test(s) && /\bWITH\b/.test(u)) {
    return 'Clean CTE refactoring accepted.';
  }
  if (s.includes('DISTINCT') && !u.includes('DISTINCT') && u.includes('GROUP BY')) {
    return 'Alternative deduplication via GROUP BY accepted in place of DISTINCT.';
  }
  if (s.includes('UNION ALL') && !u.includes('UNION') && u.includes('CASE')) {
    return 'Alternative single-scan CASE WHEN categorization accepted in place of UNION ALL.';
  }
  if (s.includes('CASE') && u.includes('FILTER') && u.includes('WHERE')) {
    return 'Alternative SQLite FILTER (WHERE ...) aggregation syntax accepted.';
  }
  if (s.includes('OVER ()') && !u.includes('OVER ()') && (u.match(/\bSELECT\b/g)?.length ?? 0) > 1) {
    return 'Alternative scalar subquery grand-total accepted in place of OVER ().';
  }
  return undefined;
}

function conceptMatchesWithEquivalents(concept: string, upperSql: string): boolean {
  const token = concept.toUpperCase().replace(/[^A-Z0-9_ ]/g, '');
  if (token.includes('JOIN')) {
    return upperSql.includes('JOIN') || upperSql.includes('EXISTS');
  }
  if (token.includes('CTE') || token.includes('MULTIPLE CTES')) {
    return upperSql.includes('WITH ') || (upperSql.match(/\bSELECT\b/g)?.length ?? 0) > 1;
  }
  if (token.includes('WINDOW') || token.includes('OVER')) {
    return upperSql.includes('OVER') || (upperSql.match(/\bSELECT\b/g)?.length ?? 0) > 1;
  }
  if (token.includes('SUBQUER')) {
    return (upperSql.match(/\bSELECT\b/g)?.length ?? 0) > 1 || upperSql.includes('WITH ');
  }
  if (token.includes('NOT EXISTS')) {
    return (
      upperSql.includes('NOT EXISTS') ||
      (upperSql.includes('LEFT JOIN') && upperSql.includes('IS NULL')) ||
      upperSql.includes('NOT IN')
    );
  }
  if (token.includes('DISTINCT')) {
    return upperSql.includes('DISTINCT') || upperSql.includes('GROUP BY');
  }
  if (token.includes('UNION')) {
    return upperSql.includes('UNION') || upperSql.includes('CASE');
  }
  if (token.includes('CASE WHEN')) {
    return upperSql.includes('CASE') || upperSql.includes('FILTER');
  }
  if (token.includes('IN') && token === 'IN') {
    return /\bIN\s*\(/.test(upperSql) || /\bOR\b/.test(upperSql);
  }
  return upperSql.includes(token.split(' ')[0]);
}

export function evaluateChallengeQuery(options: {
  databaseName: string;
  userSql: string;
  solutionSql: string;
  concepts: string[];
  requireOrder?: boolean;
}): EvaluationResult {
  const { databaseName, userSql, solutionSql, concepts, requireOrder } = options;

  const userExec = sqliteEngine.executeQuery(databaseName, userSql);
  const expectedExec = sqliteEngine.executeQuery(databaseName, solutionSql);

  const expectedRes = expectedExec.statementResults[expectedExec.statementResults.length - 1];
  const expectedRows = expectedRes?.rows ?? [];
  const expectedCols = expectedRes?.columns ?? [];

  if (!userExec.success) {
    return {
      passed: false,
      scores: {
        resultCorrectness: 0,
        conceptApplication: 20,
        queryStructure: 25,
        readability: scoreReadability(userSql),
        overall: 10,
      },
      feedback: [
        `Query execution failed: ${userExec.errorMessage || 'Unknown SQLite error'}`,
        'Fix the SQL syntax or column/table reference before re-evaluating.',
      ],
      userRowCount: 0,
      expectedRowCount: expectedRows.length,
      userColumns: [],
      expectedColumns: expectedCols,
    };
  }

  const userRes = userExec.statementResults[userExec.statementResults.length - 1];
  if (!userRes || !userRes.isSelect) {
    return {
      passed: false,
      scores: {
        resultCorrectness: 0,
        conceptApplication: 30,
        queryStructure: 30,
        readability: scoreReadability(userSql),
        overall: 15,
      },
      feedback: ['Your query did not return a SELECT result set.'],
      userRowCount: 0,
      expectedRowCount: expectedRows.length,
      userColumns: [],
      expectedColumns: expectedCols,
    };
  }

  const rawUserRows = userRes.rows;
  const userCols = userRes.columns;
  const feedback: string[] = [];

  const colMap = buildColumnPermutationMap(userCols, expectedCols);
  const alignedUserRows = colMap
    ? rawUserRows.map((row) => colMap.map((uIdx) => row[uIdx]))
    : rawUserRows;

  let resultScore = 0;
  const sameColumnCount = userCols.length === expectedCols.length;
  const sameRowCount = alignedUserRows.length === expectedRows.length;

  if (!sameColumnCount) {
    feedback.push(
      `Column count mismatch: expected ${expectedCols.length} columns (${expectedCols.join(', ')}), got ${userCols.length}.`
    );
  } else {
    resultScore += 20;
    if (colMap) {
      feedback.push('Column order differed from the prompt, matched automatically by column name.');
    }
  }

  if (!sameRowCount) {
    feedback.push(
      `Row count mismatch: expected ${expectedRows.length} rows, got ${alignedUserRows.length}. Check your filters, JOIN type, or duplicate rows.`
    );
  } else {
    resultScore += 25;
  }

  let exactMatch = false;
  if (sameColumnCount && sameRowCount) {
    const userSigs = alignedUserRows.map(rowSignature);
    const expSigs = expectedRows.map(rowSignature);

    if (requireOrder) {
      const matchedOrdered = userSigs.filter((s, idx) => s === expSigs[idx]).length;
      const ratio = expectedRows.length === 0 ? 1 : matchedOrdered / expectedRows.length;
      resultScore += Math.round(ratio * 55);
      exactMatch = matchedOrdered === expectedRows.length;
      if (!exactMatch) {
        const sortedU = [...userSigs].sort();
        const sortedE = [...expSigs].sort();
        const unorderedEqual = sortedU.every((s, idx) => s === sortedE[idx]);
        if (unorderedEqual) {
          feedback.push('Values match, but the sort order differs from the expected ORDER BY.');
          resultScore = Math.max(resultScore, 80);
        } else {
          const firstDiffIdx = userSigs.findIndex((s, idx) => s !== expSigs[idx]);
          if (firstDiffIdx >= 0) {
            feedback.push(
              `Row ${firstDiffIdx + 1} differs from expected output (expected ${expSigs[firstDiffIdx]}, got ${userSigs[firstDiffIdx]}). Check aggregations, NULL handling, or JOIN keys.`
            );
          } else {
            feedback.push('Row values differ from the expected output. Inspect aggregations, NULL handling, or JOIN keys.');
          }
        }
      }
    } else {
      const sortedU = [...userSigs].sort();
      const sortedE = [...expSigs].sort();
      const matched = sortedU.filter((s, idx) => s === sortedE[idx]).length;
      const ratio = expectedRows.length === 0 ? 1 : matched / expectedRows.length;
      resultScore += Math.round(ratio * 55);
      exactMatch = matched === expectedRows.length;
      if (!exactMatch) {
        feedback.push('Some row values differ from the expected result.');
      }
    }
  } else if (sameColumnCount && alignedUserRows.length > 0 && expectedRows.length > 0) {
    const expSet = new Set(expectedRows.map(rowSignature));
    const overlap = alignedUserRows.filter((r) => expSet.has(rowSignature(r))).length;
    const partial = Math.round((overlap / Math.max(expectedRows.length, alignedUserRows.length)) * 35);
    resultScore += partial;
  }

  // Concept application check (credit equivalent logical approaches fairly)
  const upperSql = userSql.toUpperCase();
  let matchedConcepts = 0;
  for (const c of concepts) {
    if (conceptMatchesWithEquivalents(c, upperSql)) {
      matchedConcepts++;
    }
  }
  let conceptApplication = Math.min(
    100,
    Math.round(45 + (concepts.length ? (matchedConcepts / concepts.length) * 55 : 55))
  );

  const alternativeNote = exactMatch ? detectAlternativeStrategy(userSql, solutionSql) : undefined;
  if (exactMatch) {
    // Valid logically equivalent outputs should never be penalized by keyword heuristics
    conceptApplication = Math.max(conceptApplication, 90);
  }

  // Query structure check
  let queryStructure = 65;
  if (!upperSql.includes('SELECT *')) queryStructure += 15;
  else feedback.push('Tip: Select explicit columns instead of SELECT * for production analytics.');
  if (/\bJOIN\b/i.test(userSql) && /\bON\b/i.test(userSql)) queryStructure += 10;
  else if (!/\bJOIN\b/i.test(userSql)) queryStructure += 10;
  if (/\bAS\b/i.test(userSql) || exactMatch) queryStructure += 10;
  queryStructure = Math.min(100, queryStructure);

  const readability = scoreReadability(userSql);
  const overall = Math.round(
    resultScore * 0.6 + conceptApplication * 0.15 + queryStructure * 0.15 + readability * 0.1
  );

  if (exactMatch) {
    if (alternativeNote) {
      feedback.unshift(alternativeNote);
    }
    feedback.unshift('Output matches expected dataset (values, row count, and column structure verified).');
  }

  return {
    passed: exactMatch,
    scores: {
      resultCorrectness: Math.min(100, resultScore),
      conceptApplication,
      queryStructure,
      readability,
      overall: Math.min(100, overall),
    },
    feedback,
    alternativeApproachAccepted: alternativeNote,
    userRowCount: rawUserRows.length,
    expectedRowCount: expectedRows.length,
    userColumns: userCols,
    expectedColumns: expectedCols,
  };
}

function scoreReadability(sql: string): number {
  const lines = sql.split('\n').filter((l) => l.trim().length > 0);
  let score = 55;
  if (lines.length >= 3) score += 20;
  if (/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|WITH)\b/.test(sql)) score += 15;
  if (lines.some((l) => /^\s{2,}/.test(l))) score += 10;
  return Math.min(100, score);
}
