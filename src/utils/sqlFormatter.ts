const MULTI_WORD_CLAUSES = [
  'LEFT OUTER JOIN',
  'RIGHT OUTER JOIN',
  'FULL OUTER JOIN',
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'CROSS JOIN',
  'GROUP BY',
  'ORDER BY',
  'PARTITION BY',
  'INSERT INTO',
  'DELETE FROM',
  'CREATE TABLE',
  'CREATE VIEW',
  'CREATE INDEX',
  'ALTER TABLE',
  'DROP TABLE',
  'DROP VIEW',
  'DROP INDEX',
  'UNION ALL',
  'IS NOT NULL',
  'IS NULL',
  'NOT NULL',
  'PRIMARY KEY',
  'FOREIGN KEY',
  'IF NOT EXISTS',
  'IF EXISTS',
  'ROWS BETWEEN',
  'UNBOUNDED PRECEDING',
  'CURRENT ROW',
  'EXPLAIN QUERY PLAN',
];

const SINGLE_KEYWORDS = new Set([
  'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE',
  'AS', 'ON', 'USING', 'HAVING', 'LIMIT', 'OFFSET', 'ASC', 'DESC', 'UNION', 'INTERSECT',
  'EXCEPT', 'WITH', 'RECURSIVE', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'OVER',
  'VALUES', 'UPDATE', 'SET', 'INTO', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'CROSS', 'FULL',
  'OUTER', 'EXISTS', 'CAST', 'COALESCE', 'NULLIF', 'NULL', 'TRUE', 'FALSE',
  'AUTOINCREMENT', 'REFERENCES', 'UNIQUE', 'DEFAULT', 'CHECK', 'CONSTRAINT',
  'PRAGMA', 'EXPLAIN', 'BEGIN', 'TRANSACTION', 'COMMIT', 'ROLLBACK',
  'INTEGER', 'TEXT', 'REAL', 'NUMERIC', 'BLOB',
]);

const NEWLINE_CLAUSES = new Set([
  'SELECT',
  'FROM',
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'CROSS JOIN',
  'LEFT OUTER JOIN',
  'RIGHT OUTER JOIN',
  'FULL OUTER JOIN',
  'JOIN',
  'WHERE',
  'GROUP BY',
  'HAVING',
  'ORDER BY',
  'LIMIT',
  'OFFSET',
  'UNION',
  'UNION ALL',
  'INTERSECT',
  'EXCEPT',
  'VALUES',
  'SET',
]);

interface Token {
  type: 'comment' | 'string' | 'ident' | 'word' | 'punct' | 'whitespace';
  value: string;
}

function tokenizeSql(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /\s/.test(sql[j])) j++;
      tokens.push({ type: 'whitespace', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === '-' && next === '-') {
      let j = i + 2;
      while (j < sql.length && sql[j] !== '\n') j++;
      tokens.push({ type: 'comment', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === '/' && next === '*') {
      let j = i + 2;
      while (j < sql.length && !(sql[j] === '*' && sql[j + 1] === '/')) j++;
      j = Math.min(sql.length, j + 2);
      tokens.push({ type: 'comment', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") {
          j += 2;
          continue;
        }
        if (sql[j] === "'") {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: 'string', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === '"' || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === quote && sql[j + 1] === quote) {
          j += 2;
          continue;
        }
        if (sql[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: 'ident', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (/[A-Za-z_][A-Za-z0-9_$]*/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /[A-Za-z0-9_$]/.test(sql[j])) j++;
      tokens.push({ type: 'word', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    tokens.push({ type: 'punct', value: ch });
    i++;
  }

  return tokens;
}

export function formatSql(sql: string, tabSize = 2): string {
  const trimmed = sql.trim();
  if (!trimmed) return sql;

  const indentUnit = ' '.repeat(Math.max(2, tabSize));
  const rawTokens = tokenizeSql(trimmed);

  // Uppercase keywords cleanly while keeping comments/strings/quoted identifiers intact
  const normalized: Token[] = rawTokens.map((t) => {
    if (t.type === 'word') {
      const upper = t.value.toUpperCase();
      if (SINGLE_KEYWORDS.has(upper)) {
        return { ...t, value: upper };
      }
    }
    return t;
  });

  // Rebuild with clean clause line breaks outside parentheses
  let out = '';
  let parenDepth = 0;
  const nonWsTokens = normalized.filter((t) => t.type !== 'whitespace');

  for (let i = 0; i < nonWsTokens.length; i++) {
    const tok = nonWsTokens[i];
    const prev = nonWsTokens[i - 1];
    const next = nonWsTokens[i + 1];
    const next2 = nonWsTokens[i + 2];

    if (tok.type === 'comment') {
      if (out && !out.endsWith('\n')) out += '\n';
      out += tok.value + '\n';
      continue;
    }

    // Check multi-word clause starting here
    let matchedClause: string | null = null;
    if (tok.type === 'word') {
      const twoWord = next?.type === 'word' ? `${tok.value} ${next.value}` : '';
      const threeWord =
        next?.type === 'word' && next2?.type === 'word'
          ? `${tok.value} ${next.value} ${next2.value}`
          : '';
      if (MULTI_WORD_CLAUSES.includes(threeWord)) matchedClause = threeWord;
      else if (MULTI_WORD_CLAUSES.includes(twoWord)) matchedClause = twoWord;
      else if (NEWLINE_CLAUSES.has(tok.value)) matchedClause = tok.value;
    }

    if (matchedClause && NEWLINE_CLAUSES.has(matchedClause) && parenDepth === 0) {
      const words = matchedClause.split(' ');
      if (out && !out.endsWith('\n')) {
        out = out.trimEnd() + '\n';
      }
      out += matchedClause;
      i += words.length - 1;
      continue;
    }

    if (tok.type === 'punct') {
      if (tok.value === '(') {
        parenDepth++;
        const attachTight = prev?.type === 'word' && !SINGLE_KEYWORDS.has(prev.value);
        if (!attachTight && out && !out.endsWith(' ') && !out.endsWith('\n') && !out.endsWith('(')) {
          out += ' ';
        }
        out += '(';
        continue;
      }
      if (tok.value === ')') {
        parenDepth = Math.max(0, parenDepth - 1);
        out = out.trimEnd() + ')';
        continue;
      }
      if (tok.value === ',') {
        out = out.trimEnd() + ',';
        if (parenDepth === 0 && next && next.type !== 'comment') {
          out += '\n' + indentUnit;
        } else {
          out += ' ';
        }
        continue;
      }
      if (tok.value === ';') {
        out = out.trimEnd() + ';';
        if (next) out += '\n\n';
        continue;
      }
      if (tok.value === '.') {
        out = out.trimEnd() + '.';
        continue;
      }
      if (out && !out.endsWith(' ') && !out.endsWith('\n') && !out.endsWith('(')) {
        out += ' ';
      }
      out += tok.value;
      continue;
    }

    const needsSpace =
      out.length > 0 &&
      !out.endsWith(' ') &&
      !out.endsWith('\n') &&
      !out.endsWith('(') &&
      !out.endsWith('.');

    if (needsSpace) {
      out += ' ';
    } else if (out.endsWith('\n') && prev?.type === 'word' && prev.value === 'SELECT') {
      out += indentUnit;
    }

    // Put indent after clause starters like SELECT / WHERE / AND / OR when on their own lines
    if (
      parenDepth === 0 &&
      tok.type === 'word' &&
      (tok.value === 'AND' || tok.value === 'OR') &&
      !out.endsWith('\n')
    ) {
      out = out.trimEnd() + '\n' + indentUnit + tok.value;
      continue;
    }

    if (out.endsWith('SELECT') || out.endsWith('WHERE') || out.endsWith('GROUP BY') || out.endsWith('ORDER BY')) {
      out += ' ';
    }

    out += tok.value;
  }

  return out.trim() + (sql.endsWith('\n') ? '\n' : '');
}

/**
 * Extracts table & alias mappings from SQL text (`FROM Orders o`, `JOIN Customers AS c`).
 * Keys are lowercase alias/table names, values are canonical table names from schema.
 */
export function extractTableAliases(sql: string, knownTables: string[]): Map<string, string> {
  const aliasMap = new Map<string, string>();
  const canonicalByLower = new Map<string, string>();
  for (const tbl of knownTables) {
    canonicalByLower.set(tbl.toLowerCase(), tbl);
    aliasMap.set(tbl.toLowerCase(), tbl);
  }

  // Strip comments and string literals before scanning FROM / JOIN clauses
  const cleaned = sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:''|[^'])*'/g, "''");

  const pattern = /\b(?:FROM|JOIN|UPDATE|INTO)\s+(?:"([^"]+)"|`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*))(?:\s+(?:AS\s+)?(?:"([^"]+)"|`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*)))?/gi;
  const reservedAfterTable = new Set([
    'ON', 'WHERE', 'INNER', 'LEFT', 'RIGHT', 'CROSS', 'FULL', 'JOIN',
    'GROUP', 'ORDER', 'HAVING', 'LIMIT', 'UNION', 'INTERSECT', 'EXCEPT',
    'SET', 'VALUES', 'SELECT', 'USING',
  ]);

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(cleaned)) !== null) {
    const rawTable = match[1] || match[2] || match[3];
    if (!rawTable) continue;
    const canonical = canonicalByLower.get(rawTable.toLowerCase());
    if (!canonical) continue;

    const rawAlias = match[4] || match[5] || match[6];
    if (rawAlias && !reservedAfterTable.has(rawAlias.toUpperCase())) {
      aliasMap.set(rawAlias.toLowerCase(), canonical);
    }
  }

  return aliasMap;
}
