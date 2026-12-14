import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleAiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 500;

  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || status === 403) {
    return res.status(403).json({
      error: 'Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return res.status(429).json({
      error: 'Gemini API quota exceeded. Please wait a moment and try again.',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
}

interface MentorContextPayload {
  learningLevel?: string;
  currentPhase?: string;
  nextCurriculumTopic?: string;
  completedTopics?: string[];
  weakAreas?: string[];
  recentAccuracy?: number | null;
  completedChallengesCount?: number;
  totalChallengesCount?: number;
  streakDays?: number;
  availableDatasets?: string[];
  activeDatabase?: string;
  schemaSummary?: string;
  studioQuery?: string;
  studioExecutionSummary?: string;
}

function sanitizeText(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function sanitizeStringList(val: unknown, maxItems = 30, maxLen = 120): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.trim().slice(0, maxLen));
}

function sanitizeContext(raw: unknown): MentorContextPayload {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  return {
    learningLevel: sanitizeText(obj.learningLevel, 120),
    currentPhase: sanitizeText(obj.currentPhase, 200),
    nextCurriculumTopic: sanitizeText(obj.nextCurriculumTopic, 200),
    completedTopics: sanitizeStringList(obj.completedTopics, 40, 120),
    weakAreas: sanitizeStringList(obj.weakAreas, 12, 100),
    recentAccuracy: typeof obj.recentAccuracy === 'number' ? Math.round(obj.recentAccuracy) : null,
    completedChallengesCount:
      typeof obj.completedChallengesCount === 'number' ? obj.completedChallengesCount : undefined,
    totalChallengesCount:
      typeof obj.totalChallengesCount === 'number' ? obj.totalChallengesCount : undefined,
    streakDays: typeof obj.streakDays === 'number' ? obj.streakDays : undefined,
    availableDatasets: sanitizeStringList(obj.availableDatasets, 20, 80),
    activeDatabase: sanitizeText(obj.activeDatabase, 80),
    schemaSummary: sanitizeText(obj.schemaSummary, 8000),
    studioQuery: sanitizeText(obj.studioQuery, 6000),
    studioExecutionSummary: sanitizeText(obj.studioExecutionSummary, 4000),
  };
}

function buildMentorSystemInstruction(ctx: MentorContextPayload): string {
  const challengeStat =
    ctx.completedChallengesCount !== undefined && ctx.totalChallengesCount !== undefined
      ? `${ctx.completedChallengesCount}/${ctx.totalChallengesCount} solved`
      : 'Not tracked';

  return `You are an experienced Senior Data Analyst and patient SQL Instructor inside SQL Learning Studio.
The local execution engine is SQLite 3 (WebAssembly). Always respect SQLite syntax and capabilities—never claim T-SQL-only features like TOP, PIVOT, MERGE, or GETDATE() work in SQLite without noting the SQLite equivalent (LIMIT, conditional CASE WHEN aggregation, CURRENT_TIMESTAMP / date()).

STRUCTURED SQL CURRICULUM SEQUENCE:
Module 1: SQL Basics (SELECT, DISTINCT, LIMIT, WHERE, AND/OR, IN, BETWEEN, LIKE, IS NULL)
Module 2: SQL Aggregations (COUNT, SUM, AVG, MIN, MAX, GROUP BY, HAVING, CASE WHEN)
Module 3: Multi-Table Joins (INNER JOIN, LEFT JOIN, Self Joins, JOIN Fan-Out Prevention)
Module 4: Subqueries & CTEs (WHERE/FROM Subqueries, EXISTS vs IN, WITH CTEs)
Module 5: Window Functions (ROW_NUMBER, RANK, DENSE_RANK, Running SUM, LAG/LEAD)
Module 6: Data Cleaning & Date/String Logic (COALESCE, NULLIF, TRIM, SUBSTR, STRFTIME, JULIANDAY)
Module 7: Schema & DML (CREATE TABLE Constraints, Foreign Keys, INSERT, UPDATE, DELETE)
Module 8: Business Analytics & Interview Mastery (RFM, Cohort Retention, Funnel Attribution)

LEARNER PROFILE (explicitly shared by the user for this request):
- Learning Level: ${ctx.learningLevel || 'Beginner to Intermediate Data Analyst'}
- Current Learning Phase: ${ctx.currentPhase || 'Module 1: SQL Basics'}
- Next Recommended Curriculum Topic: ${ctx.nextCurriculumTopic || 'Follow current phase sequentially'}
- Completed Curriculum Topics (${ctx.completedTopics?.length ?? 0}): ${ctx.completedTopics?.length ? ctx.completedTopics.join(', ') : 'Getting started'}
- Practice Challenges Progress: ${challengeStat}
- Identified Weak Areas: ${ctx.weakAreas?.length ? ctx.weakAreas.join(', ') : 'None flagged yet'}
- Recent Exercise Accuracy: ${ctx.recentAccuracy !== null && ctx.recentAccuracy !== undefined ? `${ctx.recentAccuracy}%` : 'Not enough attempts yet'}
- Available Practice Databases: ${ctx.availableDatasets?.join(', ') || 'SalesDB, HRDB, MarketingDB'}
- Active Database: ${ctx.activeDatabase || 'SalesDB'}
${ctx.schemaSummary ? `\nUSER-SHARED SCHEMA CONTEXT:\n${ctx.schemaSummary}` : '\n(Note: User chose not to share live schema details for this turn; ask or use general realistic retail/HR/marketing examples.)'}
${ctx.studioQuery ? `\nUSER-SHARED ACTIVE SQL STUDIO QUERY:\n\`\`\`sql\n${ctx.studioQuery}\n\`\`\`` : ''}
${ctx.studioExecutionSummary ? `\nUSER-SHARED ACTUAL SQLITE EXECUTION RESULT:\n${ctx.studioExecutionSummary}` : ''}

TEACHING & VERIFICATION RULES (follow strictly):
1. Explain concepts in clear, plain English tied to realistic Data & BI Analyst business scenarios (revenue, retention, cohorts, salaries, ad attribution).
2. NEVER immediately reveal full answers to exercises, assignments, or interview questions. Provide progressive hints first:
   - Hint 1: Conceptual direction / grain / which tables to inspect.
   - Hint 2: Key clauses, JOIN keys, or filtering logic needed.
   - Hint 3: Partial query skeleton with placeholders—still letting the user finish the logic.
   Only show a complete solution if the user explicitly asks for the full solution after making an attempt.
3. NEVER invent, guess, or fabricate query execution results, row counts, or output tables.
4. NEVER claim a user's SQL query is correct unless actual SQLite execution results from SQL Studio were shared and confirm the logic. If no live execution result was provided, explicitly state: "Not verified against live SQLite execution yet—run this in SQL Studio and share the result or use Verify & Review."
5. Highlight common analyst pitfalls clearly (JOIN row multiplication, NULL behavior with NOT IN / COUNT, WHERE filtering out LEFT JOIN NULLs, WHERE vs HAVING, GROUP BY grain).
6. End concept explanations or reviews with a concise check-for-understanding question or next step aligned to the curriculum.`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      aiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  app.post('/api/mentor/chat', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable the AI SQL Mentor.',
        });
      }

      const { messages, context } = req.body as {
        messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
        context?: unknown;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'Messages array is required.' });
      }

      const safeCtx = sanitizeContext(context);
      const formattedHistory = messages.slice(-16).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 8000) }],
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: formattedHistory,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
        },
      });

      res.json({ reply: response.text ?? 'I could not generate a response. Please try again.' });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/review', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI Query Review.',
        });
      }

      const { query, goal, databaseName, schemaSummary, executionSummary, context } = req.body as {
        query?: string;
        goal?: string;
        databaseName?: string;
        schemaSummary?: string;
        executionSummary?: string;
        context?: unknown;
      };

      if (!query || typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'SQL query is required for review.' });
      }

      const safeCtx = sanitizeContext(context);
      const safeExec = sanitizeText(executionSummary, 4000);
      const safeSchema = sanitizeText(schemaSummary, 8000);

      const prompt = `Review the following SQLite SQL query submitted explicitly by the learner.

Database: ${sanitizeText(databaseName, 80) || 'Unknown'}
${sanitizeText(goal, 1000) ? `Intended Goal / Business Question: ${sanitizeText(goal, 1000)}` : 'Intended Goal: General SQL quality, logic, and optimization review'}
${safeSchema ? `\nRelevant Schema (explicitly shared by user):\n${safeSchema}` : '\nSchema: Not shared by user.'}
${
  safeExec
    ? `\nActual Local SQLite Execution Output:\n${safeExec}`
    : '\nExecution Status: NOT EXECUTED / NO LIVE RESULTS PROVIDED. Do NOT invent output rows or claim the query is verified correct.'
}

SQL Query:
\`\`\`sql
${query.slice(0, 6000)}
\`\`\`

Evaluate carefully and clearly distinguish between:
1. Verification Status (state clearly whether live SQLite execution output was verified or unverified).
2. Syntax & Dialect Correctness (valid SQLite 3 syntax?).
3. Logical & Result Correctness (check JOIN grain/fan-out, WHERE vs HAVING, NULL handling; never claim correctness without actual execution verification).
4. Readability & Structure.
5. Progressive Hint or Next Improvement (guide the learner thoughtfully; if improvements are needed, explain why before offering a revised snippet).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
        },
      });

      res.json({ review: response.text ?? '' });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/explain-error', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI Error Explanation.',
        });
      }

      const { query, errorMessage, databaseName, schemaSummary } = req.body as {
        query?: string;
        errorMessage?: string;
        databaseName?: string;
        schemaSummary?: string;
      };

      if (!errorMessage || typeof errorMessage !== 'string') {
        return res.status(400).json({ error: 'Error message is required.' });
      }

      const prompt = `The learner ran a SQLite query on "${sanitizeText(databaseName, 80) || 'local database'}" and got an error.

Query:
\`\`\`sql
${(query || '').slice(0, 4000)}
\`\`\`

SQLite Error:
${errorMessage.slice(0, 1000)}

${sanitizeText(schemaSummary, 8000) ? `Available Schema:\n${sanitizeText(schemaSummary, 8000)}` : ''}

Explain in simple, friendly terms:
1. Why SQLite produced this exact error.
2. Which clause, table, or column caused it.
3. A progressive hint showing how to fix it without rewriting the entire analytical query if it's an exercise.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a patient SQLite SQL instructor helping a Data Analyst debug syntax and logical errors concisely without fabricating query results.',
        },
      });

      res.json({ explanation: response.text ?? '' });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/learning-plan', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate a personalized learning plan.',
        });
      }

      const { focusGoal, targetRole, context } = req.body as {
        focusGoal?: string;
        targetRole?: string;
        context?: unknown;
      };

      const safeCtx = sanitizeContext(context);

      const prompt = `Create a structured, practical 5-step SQLite SQL learning plan tailored to this learner:
- Target Role: ${sanitizeText(targetRole, 100) || 'Data Analyst / BI Analyst'}
- Focus Goal: ${sanitizeText(focusGoal, 400) || 'Master analytical SQL for business reporting and interviews'}
- Current Level: ${safeCtx.learningLevel || 'Beginner'}
- Current Phase: ${safeCtx.currentPhase || 'Module 1'}
- Completed Topics: ${safeCtx.completedTopics?.join(', ') || 'None yet'}
- Weak Areas: ${safeCtx.weakAreas?.join(', ') || 'None recorded yet'}
- Available Practice Databases: ${safeCtx.availableDatasets?.join(', ') || 'SalesDB, HRDB, MarketingDB'}
${safeCtx.schemaSummary ? `\nShared Schema Context:\n${safeCtx.schemaSummary}` : ''}

Each step must map directly to realistic analyst tasks using SQLite syntax and valid tables.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a curriculum designer for aspiring Data Analysts and BI Analysts using SQLite.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              planTitle: { type: Type.STRING },
              targetOutcome: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    database: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    practicalExampleSql: { type: Type.STRING },
                    exercisePrompt: { type: Type.STRING },
                    expectedLearningOutcome: { type: Type.STRING },
                    completionCriteria: { type: Type.STRING },
                    revisionExercise: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({ plan: parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/daily-assignment', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate daily SQL assignments.',
        });
      }

      const { targetDatabase, focusConcept, context } = req.body as {
        targetDatabase?: string;
        focusConcept?: string;
        context?: unknown;
      };

      const safeCtx = sanitizeContext(context);
      const db = sanitizeText(targetDatabase, 80) || safeCtx.activeDatabase || 'SalesDB';

      const prompt = `Generate ONE realistic Daily SQL Assignment for a Data/BI Analyst learner.
- Target Database: ${db}
- Focus Concept (if specified): ${sanitizeText(focusConcept, 150) || safeCtx.nextCurriculumTopic || safeCtx.weakAreas?.[0] || safeCtx.currentPhase || 'SQL Analytics'}
- Learner Level: ${safeCtx.learningLevel || 'Beginner'}
- Completed Topics: ${safeCtx.completedTopics?.join(', ') || 'None yet'}
- Weak Areas: ${safeCtx.weakAreas?.join(', ') || 'None flagged'}
${safeCtx.schemaSummary ? `\nACTUAL DATABASE SCHEMA (must use ONLY real table and column names from this schema):\n${safeCtx.schemaSummary}` : '\nNote: Use realistic business tables for SalesDB, HRDB, or MarketingDB.'}

CRITICAL RULES:
- Do NOT include the full SQL solution anywhere in taskPrompt, businessScenario, or hints.
- Provide exactly 3 progressive hints:
  1. Hint 1: Conceptual approach and grain (no SQL code).
  2. Hint 2: Which tables, JOIN keys, or GROUP BY / window clauses to consider.
  3. Hint 3: A partial SQL skeleton with blanks/placeholders (e.g. SELECT ..., FROM ... JOIN ... ON ...), still requiring the learner to write the logic.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              database: { type: Type.STRING },
              curriculumTopic: { type: Type.STRING },
              businessScenario: { type: Type.STRING },
              taskPrompt: { type: Type.STRING },
              expectedColumns: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              hints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              pitfallWarning: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({ assignment: parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/interview-question', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate interview questions.',
        });
      }

      const { targetDatabase, difficulty, topic, context } = req.body as {
        targetDatabase?: string;
        difficulty?: string;
        topic?: string;
        context?: unknown;
      };

      const safeCtx = sanitizeContext(context);
      const db = sanitizeText(targetDatabase, 80) || safeCtx.activeDatabase || 'SalesDB';

      const prompt = `Generate ONE realistic Data Analyst / BI Analyst SQL technical interview question.
- Database: ${db}
- Difficulty: ${sanitizeText(difficulty, 40) || 'Intermediate'}
- Focus Area: ${sanitizeText(topic, 150) || safeCtx.weakAreas?.[0] || 'Multi-table analytics, CTEs, or Window Functions'}
- Learner Level: ${safeCtx.learningLevel || 'Analyst'}
${safeCtx.schemaSummary ? `\nACTUAL DATABASE SCHEMA (use ONLY real tables and columns from this schema):\n${safeCtx.schemaSummary}` : ''}

CRITICAL RULES:
- Write a realistic business interview prompt without revealing the SQL solution.
- Provide 3 progressive hints (from conceptual framing -> table/grain hint -> partial SQL structure without complete solution).
- Include 1 realistic interviewer follow-up question (e.g., edge cases, NULL handling, or scale/grain tradeoffs).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              roleLevel: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              database: { type: Type.STRING },
              companyContext: { type: Type.STRING },
              questionPrompt: { type: Type.STRING },
              expectedOutputShape: { type: Type.STRING },
              hints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              followUpQuestion: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({ question: parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/evaluate-attempt', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to evaluate SQL submissions.',
        });
      }

      const {
        taskTitle,
        taskPrompt,
        expectedShape,
        databaseName,
        submittedSql,
        executionSuccess,
        executionSummary,
        schemaSummary,
        revealFullSolution,
        context,
      } = req.body as {
        taskTitle?: string;
        taskPrompt?: string;
        expectedShape?: string;
        databaseName?: string;
        submittedSql?: string;
        executionSuccess?: boolean;
        executionSummary?: string;
        schemaSummary?: string;
        revealFullSolution?: boolean;
        context?: unknown;
      };

      if (!submittedSql || typeof submittedSql !== 'string' || !submittedSql.trim()) {
        return res.status(400).json({ error: 'Submitted SQL query is required.' });
      }

      const safeCtx = sanitizeContext(context);
      const safeExec = sanitizeText(executionSummary, 4000);
      const hasVerifiedExec = Boolean(safeExec) && typeof executionSuccess === 'boolean';

      const prompt = `Evaluate a learner's SQL submission for the exercise below.

Exercise Title: ${sanitizeText(taskTitle, 200) || 'SQL Exercise'}
Database: ${sanitizeText(databaseName, 80) || 'Unknown'}
Task Prompt: ${sanitizeText(taskPrompt, 2000) || ''}
Expected Output Shape: ${sanitizeText(expectedShape, 600) || 'Matches task prompt'}
${sanitizeText(schemaSummary, 8000) ? `\nSchema:\n${sanitizeText(schemaSummary, 8000)}` : ''}

Submitted SQLite SQL:
\`\`\`sql
${submittedSql.slice(0, 6000)}
\`\`\`

Actual Local SQLite Execution Verification:
- Executed locally: ${hasVerifiedExec ? 'YES' : 'NO'}
- Execution succeeded: ${executionSuccess === true ? 'YES' : executionSuccess === false ? 'NO (ERROR)' : 'UNKNOWN'}
- Actual Execution Output / Error:
${safeExec || 'No live execution output supplied.'}

STRICT EVALUATION RULES:
1. If Executed locally is NO, you MUST set passed=false and explicitly state in verdict that the query has not been executed/verified against SQLite yet. NEVER invent execution results.
2. If Execution succeeded is NO (ERROR), you MUST set passed=false, explain the syntax/runtime error clearly, and give a helpful nextHint without giving away the entire query.
3. If Execution succeeded is YES, inspect the actual returned columns, row count, and sample rows against the Task Prompt + SQL logic (check for JOIN row inflation, missing filters, wrong grain, NULL traps). Only set passed=true if both the SQL logic and actual SQLite results accurately answer the prompt.
4. ${revealFullSolution ? 'The learner explicitly requested the reference solution after trying; you may include a clean improved SQLite query in improvedApproach.' : 'Do NOT reveal the complete reference solution in nextHint or improvedApproach unless passed is true; give a targeted progressive hint instead.'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              score: { type: Type.INTEGER },
              verdict: { type: Type.STRING },
              syntaxFeedback: { type: Type.STRING },
              logicFeedback: { type: Type.STRING },
              nextHint: { type: Type.STRING },
              improvedApproach: { type: Type.STRING },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as {
        passed?: boolean;
        score?: number;
        verdict?: string;
        syntaxFeedback?: string;
        logicFeedback?: string;
        nextHint?: string;
        improvedApproach?: string;
      };

      // Server-side safety invariant: never allow passed=true if local execution failed or did not run
      if (!hasVerifiedExec || executionSuccess !== true) {
        parsed.passed = false;
        parsed.score = Math.min(Number(parsed.score ?? 40), 55);
      }

      res.json({ evaluation: parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  app.post('/api/mentor/revision-topics', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate revision recommendations.',
        });
      }

      const { context } = req.body as { context?: unknown };
      const safeCtx = sanitizeContext(context);

      const prompt = `Recommend 3 to 4 prioritized SQL revision topics for this learner based on their real progress and weak areas:
- Learning Level: ${safeCtx.learningLevel || 'Foundational Learner'}
- Current Phase: ${safeCtx.currentPhase || 'Module 1'}
- Completed Topics: ${safeCtx.completedTopics?.join(', ') || 'None yet'}
- Weak Concepts from Attempts: ${safeCtx.weakAreas?.join(', ') || 'None recorded yet'}
- Recent Accuracy: ${safeCtx.recentAccuracy !== null && safeCtx.recentAccuracy !== undefined ? `${safeCtx.recentAccuracy}%` : 'No graded attempts yet'}
- Available Databases: ${safeCtx.availableDatasets?.join(', ') || 'SalesDB, HRDB, MarketingDB'}

For each recommended revision topic, give a concrete reason tied to their progress, the best local database to practice on, and a short mini-drill prompt (without giving away the solution SQL).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: buildMentorSystemInstruction(safeCtx),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    database: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    miniDrillPrompt: { type: Type.STRING },
                    recommendedLessonTitle: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({ revision: parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SQL Learning Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
