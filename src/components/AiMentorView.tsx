import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Code2,
  Database,
  Eye,
  Lightbulb,
  Loader2,
  Map as MapIcon,
  MessageSquarePlus,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PRACTICE_CHALLENGES } from '../data/challenges';
import { SQL_CURRICULUM } from '../data/curriculum';
import { sqliteEngine } from '../db/sqliteEngine';
import type {
  DailyAssignment,
  GeneratedLearningPlan,
  InterviewQuestion,
  MentorEvaluation,
  QueryExecutionResult,
  RevisionRecommendation,
} from '../db/types';
import { useApp } from '../state/AppContext';

function summarizeExecutionForMentor(exec: QueryExecutionResult | null): string | undefined {
  if (!exec) return undefined;
  if (!exec.success) {
    return `Database: ${exec.databaseName}. Execution Error: ${exec.errorMessage || 'Unknown SQLite error'}. Messages: ${exec.messages.join(' ')}`;
  }
  const lastSelect = [...exec.statementResults].reverse().find((s) => s.isSelect);
  if (lastSelect) {
    const sampleRows = lastSelect.rows
      .slice(0, 8)
      .map((r) => JSON.stringify(r))
      .join('\n');
    return `Database: ${exec.databaseName}. Executed successfully in ${exec.durationMs} ms. Columns: [${lastSelect.columns.join(
      ', '
    )}]. Total rows returned: ${lastSelect.rowCount}.\nSample rows (up to 8):\n${sampleRows}`;
  }
  return `Database: ${exec.databaseName}. Executed successfully in ${exec.durationMs} ms. ${exec.messages.join(' ')}`;
}

function renderMessageWithSqlBlocks(
  content: string,
  activeDb: string,
  onTrySql: (sql: string, db: string) => void
) {
  const parts = content.split(/(```sql[\s\S]*?```|```[\s\S]*?```)/gi);
  return parts.map((part, idx) => {
    if (part.startsWith('```')) {
      const code = part.replace(/^```(?:sql)?\s*\n?/i, '').replace(/\n?```$/, '').trim();
      return (
        <div
          key={idx}
          className="my-2.5 rounded-md overflow-hidden border border-slate-700/80 bg-slate-950"
        >
          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono">SQLite SQL</span>
            <button
              type="button"
              onClick={() => onTrySql(code, activeDb)}
              className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1"
            >
              <Play className="w-3 h-3" /> Open in SQL Studio
            </button>
          </div>
          <pre className="p-3 text-xs font-mono text-sky-200 overflow-x-auto whitespace-pre-wrap">
            {code}
          </pre>
        </div>
      );
    }
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {part}
      </span>
    );
  });
}

export function AiMentorView() {
  const {
    conversations,
    activeConversationId,
    setActiveConversationId,
    createConversation,
    appendMessageToConversation,
    deleteConversation,
    learningPlans,
    saveLearningPlan,
    togglePlanStep,
    activeDatabase,
    setActiveDatabase,
    databases,
    tabs,
    activeTabId,
    lastExecution,
    learningLevel,
    currentPhase,
    weakConcepts,
    progress,
    settings,
    openSqlInStudio,
    setActiveNav,
    recordInterviewScore,
    pendingMentorPrefill,
    clearPendingMentorPrefill,
  } = useApp();

  const [mode, setMode] = useState<'chat' | 'daily' | 'review' | 'interview' | 'plan'>('chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Explicit SQL Studio permissions
  const [includeSchemaContext, setIncludeSchemaContext] = useState(true);
  const [includeStudioQueryAndResults, setIncludeStudioQueryAndResults] = useState(false);

  // Daily Assignment state
  const [dailyTargetDb, setDailyTargetDb] = useState(activeDatabase || 'SalesDB');
  const [dailyAssignment, setDailyAssignment] = useState<DailyAssignment | null>(null);
  const [dailyHintsRevealed, setDailyHintsRevealed] = useState(0);
  const [dailySql, setDailySql] = useState('');
  const [dailyLocalExec, setDailyLocalExec] = useState<QueryExecutionResult | null>(null);
  const [dailyEval, setDailyEval] = useState<MentorEvaluation | null>(null);
  const [dailyAllowReveal, setDailyAllowReveal] = useState(false);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyEvalLoading, setDailyEvalLoading] = useState(false);
  const [dailyError, setDailyError] = useState<string | null>(null);

  // Query Review state
  const [reviewDb, setReviewDb] = useState(activeDatabase || 'SalesDB');
  const [reviewGoal, setReviewGoal] = useState('');
  const [reviewSql, setReviewSql] = useState('');
  const [attachExecResult, setAttachExecResult] = useState(true);
  const [reviewOutput, setReviewOutput] = useState<string | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  // Interview Prep state
  const [interviewDb, setInterviewDb] = useState(activeDatabase || 'SalesDB');
  const [interviewDifficulty, setInterviewDifficulty] = useState('Intermediate');
  const [interviewTopic, setInterviewTopic] = useState('');
  const [interviewQuestion, setInterviewQuestion] = useState<InterviewQuestion | null>(null);
  const [interviewHintsRevealed, setInterviewHintsRevealed] = useState(0);
  const [interviewSql, setInterviewSql] = useState('');
  const [interviewLocalExec, setInterviewLocalExec] = useState<QueryExecutionResult | null>(null);
  const [interviewEval, setInterviewEval] = useState<MentorEvaluation | null>(null);
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewEvalLoading, setInterviewEvalLoading] = useState(false);
  const [interviewError, setInterviewError] = useState<string | null>(null);

  // Revision & Learning Plan state
  const [planGoal, setPlanGoal] = useState('Master Analytical SQL, CTEs, and Window Functions');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [revisionSummary, setRevisionSummary] = useState<string | null>(null);
  const [revisionTopics, setRevisionTopics] = useState<RevisionRecommendation[]>([]);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisionError, setRevisionError] = useState<string | null>(null);

  const activeStudioTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [activeTabId, tabs]
  );

  useEffect(() => {
    if (pendingMentorPrefill) {
      setMode('review');
      setReviewDb(pendingMentorPrefill.databaseName || activeDatabase || 'SalesDB');
      setReviewSql(pendingMentorPrefill.sql);
      setReviewGoal(pendingMentorPrefill.prompt || '');
      clearPendingMentorPrefill();
    }
  }, [activeDatabase, clearPendingMentorPrefill, pendingMentorPrefill]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [activeConversationId, conversations]
  );

  const completedTopics = useMemo(() => {
    const titles: string[] = [];
    for (const m of SQL_CURRICULUM) {
      for (const l of m.lessons) {
        if (progress.completedLessonIds.includes(l.id)) {
          titles.push(l.title);
        }
      }
    }
    return titles;
  }, [progress.completedLessonIds]);

  const nextCurriculumLesson = useMemo(() => {
    for (const m of SQL_CURRICULUM) {
      for (const l of m.lessons) {
        if (!progress.completedLessonIds.includes(l.id)) {
          return { moduleTitle: `Module ${m.number}: ${m.title}`, lesson: l };
        }
      }
    }
    return null;
  }, [progress.completedLessonIds]);

  const recentAccuracy = useMemo(() => {
    if (progress.attempts.length === 0) return null;
    const recent = progress.attempts.slice(0, 10);
    const avg = recent.reduce((sum, a) => sum + a.scores.overall, 0) / recent.length;
    return Math.round(avg);
  }, [progress.attempts]);

  const buildContextPayload = (targetDb?: string) => {
    const db = targetDb || activeDatabase || 'SalesDB';
    return {
      learningLevel,
      currentPhase,
      nextCurriculumTopic: nextCurriculumLesson
        ? `${nextCurriculumLesson.moduleTitle} — ${nextCurriculumLesson.lesson.title}`
        : 'Interview & Business Analytics Mastery',
      completedTopics,
      weakAreas: weakConcepts,
      recentAccuracy,
      completedChallengesCount: progress.completedChallengeIds.length,
      totalChallengesCount: PRACTICE_CHALLENGES.length,
      streakDays: progress.streakDays,
      availableDatasets: databases,
      activeDatabase: db,
      schemaSummary: includeSchemaContext ? sqliteEngine.getSchemaSummaryText(db) : undefined,
      studioQuery: includeStudioQueryAndResults ? activeStudioTab?.sql : undefined,
      studioExecutionSummary: includeStudioQueryAndResults
        ? summarizeExecutionForMentor(lastExecution)
        : undefined,
    };
  };

  const suggestedPrompts = useMemo(() => {
    const prompts = [
      nextCurriculumLesson
        ? `Teach me my next curriculum lesson ("${nextCurriculumLesson.lesson.title}") using ${nextCurriculumLesson.lesson.database} and ask me a practice question without giving the answer.`
        : 'Give me an end-to-end Data Analyst SQL business case using SalesDB without giving away the answer.',
      `Explain the difference between INNER JOIN and LEFT JOIN using ${activeDatabase || 'SalesDB'} business rows.`,
      'Why can JOINing two tables inflate SUM() totals, and how do I catch it?',
      weakConcepts.length > 0
        ? `Help me practice my weak area (${weakConcepts[0]}) with progressive hints.`
        : 'Quiz me on GROUP BY vs HAVING using realistic order metrics—give hints only if I ask.',
    ];
    if (lastExecution && !lastExecution.success) {
      prompts.unshift(
        `Help me understand why my recent query on ${lastExecution.databaseName} failed (give a hint first).`
      );
    }
    return prompts;
  }, [activeDatabase, lastExecution, nextCurriculumLesson, weakConcepts]);

  const handleSendMessage = async (customText?: string, forceAttachStudio = false) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;
    setChatError(null);

    let conv = activeConv;
    if (!conv) {
      conv = createConversation();
    }

    const userMsg = {
      id: `msg_${Date.now()}_u`,
      role: 'user' as const,
      content: text,
      timestamp: new Date().toISOString(),
    };
    await appendMessageToConversation(conv.id, userMsg);
    if (!customText) setInput('');
    setSending(true);

    try {
      const ctx = buildContextPayload();
      if (forceAttachStudio) {
        ctx.schemaSummary = sqliteEngine.getSchemaSummaryText(
          activeStudioTab?.databaseName || activeDatabase || 'SalesDB'
        );
        ctx.studioQuery = activeStudioTab?.sql;
        ctx.studioExecutionSummary = summarizeExecutionForMentor(lastExecution);
      }

      const historyForApi = [...conv.messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await fetch('/api/mentor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          context: ctx,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        setChatError(data.error || 'AI Mentor failed to respond.');
      } else {
        await appendMessageToConversation(conv.id, {
          id: `msg_${Date.now()}_a`,
          role: 'assistant',
          content: data.reply || '',
          timestamp: new Date().toISOString(),
        });
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setSending(false);
    }
  };

  const handleGenerateDailyAssignment = async () => {
    if (dailyLoading) return;
    setDailyLoading(true);
    setDailyError(null);
    setDailyEval(null);
    setDailyLocalExec(null);
    setDailyHintsRevealed(0);
    setDailyAllowReveal(false);

    try {
      const res = await fetch('/api/mentor/daily-assignment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDatabase: dailyTargetDb,
          focusConcept: weakConcepts[0] || nextCurriculumLesson?.lesson.title,
          context: buildContextPayload(dailyTargetDb),
        }),
      });
      const data = (await res.json()) as { assignment?: DailyAssignment; error?: string };
      if (!res.ok || !data.assignment) {
        setDailyError(data.error || 'Failed to generate daily assignment.');
      } else {
        setDailyAssignment(data.assignment);
        setDailySql(`-- Database: ${data.assignment.database || dailyTargetDb}\nSELECT `);
      }
    } catch (err) {
      setDailyError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setDailyLoading(false);
    }
  };

  const handleVerifyDailyAttempt = async () => {
    if (!dailyAssignment || !dailySql.trim() || dailyEvalLoading) return;
    setDailyError(null);
    setDailyEvalLoading(true);

    const db = databases.includes(dailyAssignment.database)
      ? dailyAssignment.database
      : dailyTargetDb;

    // Always run locally in SQLite WASM first so evaluation is strictly grounded in real output
    const exec = sqliteEngine.executeQuery(db, dailySql);
    setDailyLocalExec(exec);

    try {
      const res = await fetch('/api/mentor/evaluate-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: dailyAssignment.title,
          taskPrompt: `${dailyAssignment.businessScenario}\n\nTask: ${dailyAssignment.taskPrompt}`,
          expectedShape: `Expected columns: ${(dailyAssignment.expectedColumns || []).join(', ')}`,
          databaseName: db,
          submittedSql: dailySql,
          executionSuccess: exec.success,
          executionSummary: summarizeExecutionForMentor(exec),
          schemaSummary: includeSchemaContext ? sqliteEngine.getSchemaSummaryText(db) : undefined,
          revealFullSolution: dailyAllowReveal,
          context: buildContextPayload(db),
        }),
      });
      const data = (await res.json()) as { evaluation?: MentorEvaluation; error?: string };
      if (!res.ok || !data.evaluation) {
        setDailyError(data.error || 'Failed to evaluate submission.');
      } else {
        setDailyEval(data.evaluation);
      }
    } catch (err) {
      setDailyError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setDailyEvalLoading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewSql.trim() || reviewLoading) return;
    setReviewLoading(true);
    setReviewOutput(null);
    setChatError(null);

    try {
      let executionSummary: string | undefined;
      if (attachExecResult) {
        const exec = sqliteEngine.executeQuery(reviewDb, reviewSql);
        executionSummary = summarizeExecutionForMentor(exec);
      }

      const res = await fetch('/api/mentor/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: reviewSql,
          goal: reviewGoal.trim() || undefined,
          databaseName: reviewDb,
          schemaSummary: includeSchemaContext
            ? sqliteEngine.getSchemaSummaryText(reviewDb)
            : undefined,
          executionSummary,
          context: buildContextPayload(reviewDb),
        }),
      });
      const data = (await res.json()) as { review?: string; error?: string };
      if (!res.ok) {
        setChatError(data.error || 'Failed to review query.');
      } else {
        setReviewOutput(data.review || '');
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleGenerateInterview = async () => {
    if (interviewLoading) return;
    setInterviewLoading(true);
    setInterviewError(null);
    setInterviewEval(null);
    setInterviewLocalExec(null);
    setInterviewHintsRevealed(0);

    try {
      const res = await fetch('/api/mentor/interview-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDatabase: interviewDb,
          difficulty: interviewDifficulty,
          topic: interviewTopic.trim() || undefined,
          context: buildContextPayload(interviewDb),
        }),
      });
      const data = (await res.json()) as { question?: InterviewQuestion; error?: string };
      if (!res.ok || !data.question) {
        setInterviewError(data.error || 'Failed to generate interview question.');
      } else {
        setInterviewQuestion(data.question);
        setInterviewSql(`-- Interview Database: ${data.question.database || interviewDb}\nSELECT `);
      }
    } catch (err) {
      setInterviewError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setInterviewLoading(false);
    }
  };

  const handleEvaluateInterview = async () => {
    if (!interviewQuestion || !interviewSql.trim() || interviewEvalLoading) return;
    setInterviewError(null);
    setInterviewEvalLoading(true);

    const db = databases.includes(interviewQuestion.database)
      ? interviewQuestion.database
      : interviewDb;

    const exec = sqliteEngine.executeQuery(db, interviewSql);
    setInterviewLocalExec(exec);

    try {
      const res = await fetch('/api/mentor/evaluate-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: interviewQuestion.title,
          taskPrompt: `${interviewQuestion.companyContext}\n\nQuestion: ${interviewQuestion.questionPrompt}`,
          expectedShape: interviewQuestion.expectedOutputShape,
          databaseName: db,
          submittedSql: interviewSql,
          executionSuccess: exec.success,
          executionSummary: summarizeExecutionForMentor(exec),
          schemaSummary: includeSchemaContext ? sqliteEngine.getSchemaSummaryText(db) : undefined,
          revealFullSolution: false,
          context: buildContextPayload(db),
        }),
      });
      const data = (await res.json()) as { evaluation?: MentorEvaluation; error?: string };
      if (!res.ok || !data.evaluation) {
        setInterviewError(data.error || 'Failed to evaluate interview submission.');
      } else {
        setInterviewEval(data.evaluation);
        await recordInterviewScore(interviewQuestion.title, data.evaluation.score ?? 0);
      }
    } catch (err) {
      setInterviewError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setInterviewEvalLoading(false);
    }
  };

  const handleLoadRevisionTopics = async () => {
    if (revisionLoading) return;
    setRevisionLoading(true);
    setRevisionError(null);

    try {
      const res = await fetch('/api/mentor/revision-topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: buildContextPayload(),
        }),
      });
      const data = (await res.json()) as {
        revision?: { summary?: string; recommendations?: RevisionRecommendation[] };
        error?: string;
      };
      if (!res.ok || !data.revision) {
        setRevisionError(data.error || 'Failed to generate revision recommendations.');
      } else {
        setRevisionSummary(data.revision.summary || null);
        setRevisionTopics(data.revision.recommendations || []);
      }
    } catch (err) {
      setRevisionError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setRevisionLoading(false);
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (planLoading) return;
    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await fetch('/api/mentor/learning-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusGoal: planGoal,
          targetRole: settings.targetRole,
          context: buildContextPayload(),
        }),
      });
      const data = (await res.json()) as {
        plan?: {
          planTitle?: string;
          targetOutcome?: string;
          steps?: GeneratedLearningPlan['steps'];
        };
        error?: string;
      };
      if (!res.ok || !data.plan) {
        setPlanError(data.error || 'Failed to generate learning plan.');
      } else {
        const newPlan: GeneratedLearningPlan = {
          id: `plan_${Date.now()}`,
          planTitle: data.plan.planTitle || 'Personalized SQL Learning Plan',
          targetOutcome: data.plan.targetOutcome || planGoal,
          createdAt: new Date().toISOString(),
          steps: data.plan.steps || [],
          completedStepIndexes: [],
        };
        await saveLearningPlan(newPlan);
      }
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setPlanLoading(false);
    }
  };

  const renderExecPreview = (exec: QueryExecutionResult | null) => {
    if (!exec) return null;
    const stmt = exec.statementResults.find((s) => s.isSelect);
    return (
      <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            {exec.success ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
            )}
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Live SQLite Verification ({exec.databaseName})
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            {exec.durationMs} ms {stmt ? `· ${stmt.rowCount} rows` : ''}
          </span>
        </div>
        {!exec.success ? (
          <div className="p-3 text-xs font-mono text-rose-600 dark:text-rose-400">
            {exec.errorMessage}
          </div>
        ) : stmt ? (
          <div className="max-h-44 overflow-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 sticky top-0">
                <tr>
                  {stmt.columns.map((c, i) => (
                    <th key={i} className="px-2.5 py-1.5 font-mono border-b border-slate-200 dark:border-slate-800">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stmt.rows.slice(0, 6).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1 font-mono text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                        {cell === null ? 'NULL' : String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-3 text-xs font-mono text-slate-600 dark:text-slate-300">
            {exec.messages.join(' ')}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 dark:bg-[#0B1120]">
      {/* Left Instructor Navigation, Conversations & Explicit SQL Studio Context */}
      <aside className="w-76 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              createConversation('New SQL Mentoring Session');
              setMode('chat');
            }}
            className="w-full px-3 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center justify-center gap-2"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" /> New Coaching Session
          </button>

          <nav className="space-y-0.5" aria-label="AI Mentor modes">
            {[
              { id: 'chat' as const, label: 'Coach Chat', icon: Bot },
              { id: 'daily' as const, label: 'Daily Assignment', icon: CalendarCheck },
              { id: 'review' as const, label: 'Query Review', icon: Code2 },
              { id: 'interview' as const, label: 'Interview Prep', icon: Briefcase },
              { id: 'plan' as const, label: 'Revision & Study Plan', icon: MapIcon },
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Conversation History */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 text-[11px] font-medium text-slate-400">
            Coaching Sessions
          </div>
          {conversations.length === 0 ? (
            <div className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">
              Start a conversation or request a lesson from the curriculum.
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setActiveConversationId(c.id);
                  setMode('chat');
                }}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                  c.id === activeConversationId && mode === 'chat'
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 font-medium'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="truncate">{c.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteConversation(c.id);
                  }}
                  title="Delete conversation"
                  className="hidden group-hover:inline-flex p-0.5 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Learner Progress & SQL Studio Permission Controls */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs space-y-2.5 bg-slate-50 dark:bg-slate-900/50">
          <div className="space-y-1">
            <div className="font-medium text-slate-700 dark:text-slate-200">
              Curriculum & Progress
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 tabular-nums">
              <div>Level: {learningLevel}</div>
              <div>
                Lessons: {completedTopics.length}/
                {SQL_CURRICULUM.reduce((s, m) => s + m.lessons.length, 0)} · Challenges:{' '}
                {progress.completedChallengeIds.length}/{PRACTICE_CHALLENGES.length}
              </div>
              <div className="truncate">
                Weak Areas: {weakConcepts.length ? weakConcepts.join(', ') : 'None flagged'}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                SQL Studio Permissions
              </span>
              <select
                value={activeDatabase}
                onChange={(e) => setActiveDatabase(e.target.value)}
                aria-label="Mentor context database"
                className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                {databases.map((db) => (
                  <option key={db} value={db}>
                    {db}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSchemaContext}
                onChange={(e) => setIncludeSchemaContext(e.target.checked)}
                className="mt-0.5"
              />
              <span>Share selected DB schema ({activeDatabase}) on submit</span>
            </label>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeStudioQueryAndResults}
                onChange={(e) => setIncludeStudioQueryAndResults(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Share active SQL Studio tab & latest results
                {lastExecution ? ` (${lastExecution.databaseName})` : ''}
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setActiveNav('studio')}
            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 text-xs"
          >
            <Database className="w-3.5 h-3.5 text-sky-500" /> Open SQL Studio
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* 1. CONVERSATIONAL INSTRUCTOR */}
        {mode === 'chat' && (
          <>
            <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div>
                <h1 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-500" /> AI SQL Mentor
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {currentPhase} · Hints before answers · Grounded in SQLite 3
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeStudioTab?.sql.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendMessage(
                        `Please review my current SQL Studio query on ${activeStudioTab.databaseName} and guide me with hints without inventing execution output.`,
                        true
                      )
                    }
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-sky-500" /> Inspect Studio Query & Results
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {(!activeConv || activeConv.messages.length === 0) && (
                <div className="max-w-2xl mx-auto py-6 space-y-6">
                  <div className="space-y-2">
                    <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                      Learn SQL like a working Data Analyst
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Ask about concepts, practice exercises with progressive hints, or connect your
                      SQL Studio schema and query results when you want targeted debugging help.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Recommended Curriculum & Practice Prompts
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {suggestedPrompts.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void handleSendMessage(q)}
                          className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-sky-500/60 text-left text-xs text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeConv?.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`max-w-3xl ${msg.role === 'user' ? 'ml-auto' : 'mr-auto'}`}
                >
                  <div
                    className={`rounded-lg px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-sky-600 text-white whitespace-pre-wrap'
                        : 'bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {msg.role === 'assistant'
                      ? renderMessageWithSqlBlocks(
                          msg.content,
                          activeDatabase || 'SalesDB',
                          (sql, db) => openSqlInStudio(sql, db, 'Mentor Example.sql')
                        )
                      : msg.content}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="max-w-3xl flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-500" /> Instructor is reviewing
                  curriculum context...
                </div>
              )}

              {chatError && (
                <div className="max-w-3xl p-3 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shrink-0"
            >
              <div className="max-w-3xl mx-auto flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a SQL question, request a hint, or ask to practice your next curriculum topic..."
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  className="px-4 py-2.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </div>
            </form>
          </>
        )}

        {/* 2. DAILY SQL ASSIGNMENT */}
        {mode === 'daily' && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-emerald-500" /> Daily SQL Assignment
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Calibrated to your current phase ({currentPhase}) with progressive hints and
                    real SQLite execution verification.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={dailyTargetDb}
                    onChange={(e) => setDailyTargetDb(e.target.value)}
                    className="px-3 py-2 text-xs font-mono rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {databases.map((db) => (
                      <option key={db} value={db}>
                        {db}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleGenerateDailyAssignment()}
                    disabled={dailyLoading}
                    className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {dailyLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {dailyAssignment ? 'New Assignment' : 'Generate Daily Assignment'}
                  </button>
                </div>
              </div>

              {dailyError && (
                <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  {dailyError}
                </div>
              )}

              {!dailyAssignment ? (
                <div className="p-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <p>
                    Click <strong>Generate Daily Assignment</strong> to get a realistic business SQL
                    problem tailored to your progress on <strong>{dailyTargetDb}</strong>.
                  </p>
                  <p>Solutions are never spoiled upfront—unlock progressive hints only if needed.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {dailyAssignment.difficulty} · {dailyAssignment.database} ·{' '}
                      {dailyAssignment.curriculumTopic}
                    </div>
                    <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                      {dailyAssignment.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {dailyAssignment.businessScenario}
                    </p>
                    <div className="p-3.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                      <span className="font-semibold">Assignment Task: </span>
                      {dailyAssignment.taskPrompt}
                    </div>
                    {dailyAssignment.expectedColumns?.length > 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Expected columns:{' '}
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {dailyAssignment.expectedColumns.join(', ')}
                        </span>
                      </div>
                    )}
                    {dailyAssignment.pitfallWarning && (
                      <div className="text-xs text-amber-600 dark:text-amber-400">
                        Watch out: {dailyAssignment.pitfallWarning}
                      </div>
                    )}

                    {/* Progressive Hints */}
                    {dailyAssignment.hints?.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Progressive Hints (
                            {dailyHintsRevealed}/{dailyAssignment.hints.length})
                          </span>
                          {dailyHintsRevealed < dailyAssignment.hints.length && (
                            <button
                              type="button"
                              onClick={() => setDailyHintsRevealed((n) => n + 1)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Reveal Hint {dailyHintsRevealed + 1}
                            </button>
                          )}
                        </div>
                        {dailyAssignment.hints.slice(0, dailyHintsRevealed).map((hint, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded bg-amber-500/8 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-200"
                          >
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              Hint {idx + 1}:{' '}
                            </span>
                            {hint}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Attempt Editor & Real Execution Verification */}
                  <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Your SQLite Query
                      </span>
                      <div className="flex items-center gap-2">
                        {activeStudioTab?.sql.trim() && (
                          <button
                            type="button"
                            onClick={() => setDailySql(activeStudioTab.sql)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Pull from Active Studio Tab
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            openSqlInStudio(
                              dailySql,
                              databases.includes(dailyAssignment.database)
                                ? dailyAssignment.database
                                : dailyTargetDb,
                              `${dailyAssignment.title}.sql`
                            )
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Practice in SQL Studio
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={7}
                      value={dailySql}
                      onChange={(e) => setDailySql(e.target.value)}
                      className="w-full p-3 font-mono text-xs rounded-md bg-slate-950 text-slate-100 border border-slate-700 focus:outline-none focus:border-sky-500"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dailyAllowReveal}
                          onChange={(e) => setDailyAllowReveal(e.target.checked)}
                        />
                        I&apos;m stuck — allow mentor to share full approach if needed
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleVerifyDailyAttempt()}
                        disabled={!dailySql.trim() || dailyEvalLoading}
                        className="px-4 py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                      >
                        {dailyEvalLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        {dailyEvalLoading
                          ? 'Executing & Evaluating...'
                          : 'Run Locally & Verify with Mentor'}
                      </button>
                    </div>

                    {renderExecPreview(dailyLocalExec)}

                    {dailyEval && (
                      <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-semibold ${
                              dailyEval.passed
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {dailyEval.passed ? 'Verified & Passed' : 'Needs Revision'} ·{' '}
                            {dailyEval.verdict}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            Score: {dailyEval.score}/100
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong>Syntax:</strong> {dailyEval.syntaxFeedback}
                        </p>
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong>Logic & Results:</strong> {dailyEval.logicFeedback}
                        </p>
                        {dailyEval.nextHint && (
                          <p className="text-sky-700 dark:text-sky-300">
                            <strong>Next Hint:</strong> {dailyEval.nextHint}
                          </p>
                        )}
                        {dailyEval.improvedApproach && (
                          <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                            <strong>Guidance / Approach:</strong> {dailyEval.improvedApproach}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. QUERY REVIEW */}
        {mode === 'review' && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-sky-500" /> AI SQL Query Review
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Explicitly submit a query for syntax, logical grain, JOIN/NULL safety, and
                    verified SQLite execution review.
                  </p>
                </div>

                {activeStudioTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewDb(activeStudioTab.databaseName || activeDatabase);
                      setReviewSql(activeStudioTab.sql);
                    }}
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Load Active Studio Tab ({activeStudioTab.title})
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Target Database
                    </label>
                    <select
                      value={reviewDb}
                      onChange={(e) => setReviewDb(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      {databases.map((db) => (
                        <option key={db} value={db}>
                          {db}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Intended Business Question / Goal
                    </label>
                    <input
                      type="text"
                      value={reviewGoal}
                      onChange={(e) => setReviewGoal(e.target.value)}
                      placeholder="e.g., Calculate monthly paid revenue without duplicating multi-line orders"
                      className="w-full px-3 py-2 text-xs rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    SQL Query
                  </label>
                  <textarea
                    rows={8}
                    value={reviewSql}
                    onChange={(e) => setReviewSql(e.target.value)}
                    placeholder="Paste or write your SQLite query here..."
                    className="w-full p-3 font-mono text-xs rounded-md bg-slate-950 text-slate-100 border border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attachExecResult}
                      onChange={(e) => setAttachExecResult(e.target.checked)}
                    />
                    Run locally first and verify actual SQLite results/errors in this review
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!reviewSql.trim()}
                      onClick={() => openSqlInStudio(reviewSql, reviewDb, 'Reviewed Query.sql')}
                      className="px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40"
                    >
                      Open in SQL Studio
                    </button>
                    <button
                      type="submit"
                      disabled={!reviewSql.trim() || reviewLoading}
                      className="px-4 py-2 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white flex items-center gap-1.5"
                    >
                      {reviewLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {reviewLoading ? 'Reviewing Query...' : 'Submit for AI Review'}
                    </button>
                  </div>
                </div>
              </form>

              {chatError && (
                <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  {chatError}
                </div>
              )}

              {reviewOutput && (
                <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                    Mentor Evaluation Report
                  </div>
                  <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {reviewOutput}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. INTERVIEW PREP */}
        {mode === 'interview' && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h1 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-violet-500" /> SQL Interview Simulator
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Practice realistic Data & BI Analyst interview prompts grounded in local schemas,
                  progressive hints, and live SQLite evaluation.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Database
                  </label>
                  <select
                    value={interviewDb}
                    onChange={(e) => setInterviewDb(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {databases.map((db) => (
                      <option key={db} value={db}>
                        {db}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Difficulty
                  </label>
                  <select
                    value={interviewDifficulty}
                    onChange={(e) => setInterviewDifficulty(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Foundational">Foundational</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Senior BI / Hard">Senior BI / Hard</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Topic (optional)
                  </label>
                  <input
                    type="text"
                    value={interviewTopic}
                    onChange={(e) => setInterviewTopic(e.target.value)}
                    placeholder="e.g., Window Functions, Retention"
                    className="w-full px-3 py-2 text-xs rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handleGenerateInterview()}
                  disabled={interviewLoading}
                  className="px-4 py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {interviewLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {interviewQuestion ? 'New Question' : 'Generate Question'}
                </button>
              </div>

              {interviewError && (
                <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  {interviewError}
                </div>
              )}

              {interviewQuestion && (
                <div className="space-y-5">
                  <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {interviewQuestion.roleLevel} · {interviewQuestion.difficulty} ·{' '}
                      {interviewQuestion.database}
                    </div>
                    <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                      {interviewQuestion.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {interviewQuestion.companyContext}
                    </p>
                    <div className="p-3.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                      {interviewQuestion.questionPrompt}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Expected output shape: {interviewQuestion.expectedOutputShape}
                    </div>

                    {interviewQuestion.hints?.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Progressive Hints (
                            {interviewHintsRevealed}/{interviewQuestion.hints.length})
                          </span>
                          {interviewHintsRevealed < interviewQuestion.hints.length && (
                            <button
                              type="button"
                              onClick={() => setInterviewHintsRevealed((n) => n + 1)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Reveal Hint {interviewHintsRevealed + 1}
                            </button>
                          )}
                        </div>
                        {interviewQuestion.hints.slice(0, interviewHintsRevealed).map((h, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded bg-amber-500/8 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-200"
                          >
                            <strong>Hint {idx + 1}: </strong>
                            {h}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Interview SQL Solution
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          openSqlInStudio(
                            interviewSql,
                            databases.includes(interviewQuestion.database)
                              ? interviewQuestion.database
                              : interviewDb,
                            `${interviewQuestion.title}.sql`
                          )
                        }
                        className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        Draft in SQL Studio
                      </button>
                    </div>
                    <textarea
                      rows={7}
                      value={interviewSql}
                      onChange={(e) => setInterviewSql(e.target.value)}
                      className="w-full p-3 font-mono text-xs rounded-md bg-slate-950 text-slate-100 border border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Follow-up prompt: {interviewQuestion.followUpQuestion}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleEvaluateInterview()}
                        disabled={!interviewSql.trim() || interviewEvalLoading}
                        className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {interviewEvalLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        {interviewEvalLoading ? 'Evaluating...' : 'Run & Evaluate Interview Answer'}
                      </button>
                    </div>

                    {renderExecPreview(interviewLocalExec)}

                    {interviewEval && (
                      <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-semibold ${
                              interviewEval.passed
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {interviewEval.passed ? 'Interview Pass' : 'Follow-up Needed'} ·{' '}
                            {interviewEval.verdict}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            Score: {interviewEval.score}/100
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong>Syntax:</strong> {interviewEval.syntaxFeedback}
                        </p>
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong>Logic & Edge Cases:</strong> {interviewEval.logicFeedback}
                        </p>
                        {interviewEval.nextHint && (
                          <p className="text-sky-700 dark:text-sky-300">
                            <strong>Hint:</strong> {interviewEval.nextHint}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. REVISION RECOMMENDATIONS & STUDY PLAN */}
        {mode === 'plan' && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto space-y-8">
              {/* Recommended Revision Topics */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-sky-500" /> Recommended Revision Topics
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Based on your completed curriculum modules, challenge accuracy, and weak SQL
                      concepts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLoadRevisionTopics()}
                    disabled={revisionLoading}
                    className="px-3.5 py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {revisionLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    {revisionLoading ? 'Analyzing Progress...' : 'Recommend Revision Topics'}
                  </button>
                </div>

                {revisionError && (
                  <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                    {revisionError}
                  </div>
                )}

                {revisionSummary && (
                  <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {revisionSummary}
                  </div>
                )}

                {revisionTopics.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {revisionTopics.map((rec, i) => (
                      <div
                        key={i}
                        className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.priority} Priority · {rec.database}
                        </div>
                        <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                          {rec.topic}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {rec.reason}
                        </p>
                        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300">
                          <strong>Mini-Drill:</strong> {rec.miniDrillPrompt}
                        </div>
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="text-slate-400 truncate max-w-[180px]">
                            Lesson: {rec.recommendedLessonTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setMode('chat');
                              void handleSendMessage(
                                `Coach me on revision topic "${rec.topic}" using ${rec.database}: ${rec.miniDrillPrompt}. Give progressive hints instead of the solution.`
                              );
                            }}
                            className="text-sky-600 dark:text-sky-400 hover:underline font-medium shrink-0"
                          >
                            Practice with Mentor
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Personalized 5-Step Study Plan */}
              <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <MapIcon className="w-5 h-5 text-emerald-500" /> AI Personalized Study Plan
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Generate a structured 5-step Data Analyst SQL plan calibrated to your current
                    level and weak areas, saved locally.
                  </p>
                </div>

                <form
                  onSubmit={handleGeneratePlan}
                  className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="text"
                    value={planGoal}
                    onChange={(e) => setPlanGoal(e.target.value)}
                    placeholder="What do you want to focus on?"
                    className="flex-1 px-3 py-2 text-sm rounded bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={planLoading}
                    className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    {planLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {planLoading ? 'Generating Plan...' : 'Generate Study Plan'}
                  </button>
                </form>

                {planError && (
                  <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                    {planError}
                  </div>
                )}

                {learningPlans.length === 0 ? (
                  <div className="p-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                    No custom AI learning plans generated yet. Enter a focus goal above to build
                    one.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {learningPlans.map((plan) => (
                      <div
                        key={plan.id}
                        className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden"
                      >
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                            {plan.planTitle}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {plan.targetOutcome} · {plan.completedStepIndexes.length}/
                            {plan.steps.length} completed
                          </p>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {plan.steps.map((step, idx) => {
                            const done = plan.completedStepIndexes.includes(idx);
                            return (
                              <div key={idx} className="p-5 space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                      Step {idx + 1} · {step.difficulty} · {step.database}
                                    </div>
                                    <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                                      {step.topic}
                                    </h4>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void togglePlanStep(plan.id, idx)}
                                    className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${
                                      done
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                        : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {done ? 'Completed' : 'Mark Complete'}
                                  </button>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {step.explanation}
                                </p>
                                {step.practicalExampleSql && (
                                  <div className="space-y-1.5">
                                    <pre className="p-3 rounded bg-slate-950 text-sky-300 font-mono text-xs overflow-x-auto">
                                      {step.practicalExampleSql}
                                    </pre>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openSqlInStudio(
                                          step.practicalExampleSql,
                                          databases.includes(step.database)
                                            ? step.database
                                            : 'SalesDB',
                                          `${step.topic}.sql`
                                        )
                                      }
                                      className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                                    >
                                      Try example in SQL Studio
                                    </button>
                                  </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900/60">
                                    <div className="font-medium text-slate-700 dark:text-slate-200">
                                      Exercise
                                    </div>
                                    <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                                      {step.exercisePrompt}
                                    </div>
                                  </div>
                                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900/60">
                                    <div className="font-medium text-slate-700 dark:text-slate-200">
                                      Completion Criteria & Revision
                                    </div>
                                    <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                                      {step.completionCriteria} — Revision: {step.revisionExercise}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
