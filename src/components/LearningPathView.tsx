import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  Clock,
  Code2,
  Database,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Send,
  Table2,
} from 'lucide-react';
import {
  ALL_PLAN_DAYS,
  DAILY_STUDY_STRUCTURE,
  LEARNING_DAY_BY_ID,
  SIX_WEEK_PLAN,
  TOTAL_LEARNING_DAYS,
  TOTAL_LEARNING_TASKS,
  type LearningCodingTask,
  type LearningPlanDay,
} from '../data/learningPlan';
import { sqliteEngine } from '../db/sqliteEngine';
import type { QueryExecutionResult } from '../db/types';
import { useApp } from '../state/AppContext';
import {
  evaluateChallengeQuery,
  getChallengeExpectedPreview,
  type EvaluationResult,
} from '../utils/sqlEvaluator';
import { MonacoSqlEditor } from './SqlStudio/MonacoSqlEditor';

function buildScratchHeader(task: LearningCodingTask): string {
  return `-- Write your SQLite query from scratch\n-- Database: ${task.database} · Tables: ${task.relevantTables.join(
    ', '
  )}\n-- Expected columns: ${task.expectedColumns.join(', ')}\n\n`;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const KIND_LABELS: Record<LearningCodingTask['kind'], string> = {
  drill: 'Syntax Drill',
  syntax: 'Core Coding',
  mixed: 'Mixed Retention',
  business: 'Business Case',
  assessment: 'Assessment',
};

export function LearningPathView() {
  const {
    ready,
    progress,
    inspections,
    settings,
    ensureAutoSalesDb,
    markDayReviewed,
    recordLearningTaskAttempt,
    sendToMentorForReview,
    openSqlInStudio,
    weakConcepts,
    weakTopicDrillTask,
    selectedLearningDayId,
    setSelectedLearningDayId,
    selectedLearningTaskId,
    setSelectedLearningTaskId,
    openLearningDay,
  } = useApp();

  const completedTaskSet = useMemo(
    () => new Set(progress.completedCodingTaskIds || []),
    [progress.completedCodingTaskIds]
  );
  const reviewedDaySet = useMemo(
    () => new Set(progress.reviewedDayIds || []),
    [progress.reviewedDayIds]
  );
  const masteredDaySet = useMemo(
    () => new Set(progress.masteredDayIds || []),
    [progress.masteredDayIds]
  );

  const activeDay: LearningPlanDay = useMemo(
    () => LEARNING_DAY_BY_ID[selectedLearningDayId] || ALL_PLAN_DAYS[0],
    [selectedLearningDayId]
  );

  const activeTask: LearningCodingTask = useMemo(() => {
    if (selectedLearningTaskId) {
      const match = activeDay.tasks.find((t) => t.id === selectedLearningTaskId);
      if (match) return match;
    }
    return (
      activeDay.tasks.find((t) => !completedTaskSet.has(t.id)) ||
      activeDay.tasks[0]
    );
  }, [activeDay.tasks, completedTaskSet, selectedLearningTaskId]);

  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: false,
    4: false,
    5: false,
    6: false,
  });
  const [showConceptPanel, setShowConceptPanel] = useState<boolean>(true);
  const [showStudyGuide, setShowStudyGuide] = useState<boolean>(false);
  const [showSchemaRef, setShowSchemaRef] = useState<boolean>(true);
  const [selectedMcqOption, setSelectedMcqOption] = useState<number | null>(null);
  const [exampleResult, setExampleResult] = useState<QueryExecutionResult | null>(null);

  // Per-task scratch SQL editor state (starts completely empty except metadata comments)
  const [sqlByTask, setSqlByTask] = useState<Record<string, string>>({});
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [taskExecResult, setTaskExecResult] = useState<QueryExecutionResult | null>(null);
  const [taskEvaluation, setTaskEvaluation] = useState<EvaluationResult | null>(null);
  const [outputTab, setOutputTab] = useState<'actual' | 'expected'>('actual');

  // Optional Week 6 assessment timer
  const [timerSeconds, setTimerSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Ensure active week is expanded when selectedLearningDayId changes externally
  useEffect(() => {
    setExpandedWeeks((prev) => ({ ...prev, [activeDay.weekNumber]: true }));
    setSelectedMcqOption(null);
    setExampleResult(null);
    setTimerRunning(false);
    setTimerSeconds(activeDay.timeLimitMinutes ? activeDay.timeLimitMinutes * 60 : 0);
  }, [activeDay.id, activeDay.timeLimitMinutes, activeDay.weekNumber]);

  // Reset per-task feedback when switching tasks
  useEffect(() => {
    setHintLevel(0);
    setTaskExecResult(null);
    setTaskEvaluation(null);
    setOutputTab('actual');
  }, [activeTask.id]);

  // Auto-provision AutoSalesDB if Week 5 uses it
  useEffect(() => {
    if (!ready) return;
    if (activeDay.database === 'AutoSalesDB' || activeTask.database === 'AutoSalesDB') {
      void ensureAutoSalesDb();
    }
  }, [ready, activeDay.database, activeTask.database, ensureAutoSalesDb]);

  // Countdown tick for timed assessments
  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) {
      if (timerSeconds <= 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setTimerSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds]);

  const activeDbReady = Boolean(inspections[activeTask.database]);
  const exampleDbReady = Boolean(inspections[activeDay.database]);

  const expectedPreview = useMemo(() => {
    if (!ready || !activeDbReady) return null;
    return getChallengeExpectedPreview(activeTask.database, activeTask.solutionSql);
  }, [ready, activeDbReady, activeTask.database, activeTask.solutionSql]);

  const currentSql = sqlByTask[activeTask.id] ?? buildScratchHeader(activeTask);

  const activeDayTasksDone = activeDay.tasks.filter((t) => completedTaskSet.has(t.id)).length;
  const activeDayMastered = masteredDaySet.has(activeDay.id);
  const activeDayReviewed = reviewedDaySet.has(activeDay.id);

  const totalPlanPct =
    TOTAL_LEARNING_TASKS === 0
      ? 0
      : Math.round((completedTaskSet.size / TOTAL_LEARNING_TASKS) * 100);

  const handleSelectDay = (day: LearningPlanDay) => {
    setSelectedLearningDayId(day.id);
    const firstPending = day.tasks.find((t) => !completedTaskSet.has(t.id)) || day.tasks[0];
    setSelectedLearningTaskId(firstPending?.id ?? null);
  };

  const handleRunExample = () => {
    if (!exampleDbReady) return;
    const res = sqliteEngine.executeQuery(activeDay.database, activeDay.practicalExample.sql);
    setExampleResult(res);
  };

  const handleRunTaskQuery = (sqlOverride?: string) => {
    if (!activeDbReady) return;
    const sqlToRun = sqlOverride ?? currentSql;
    const res = sqliteEngine.executeQuery(activeTask.database, sqlToRun);
    setTaskExecResult(res);
    setOutputTab('actual');
  };

  const handleSubmitAndVerify = async () => {
    if (!activeDbReady) return;
    const sqlToRun = currentSql;
    const stripped = sqlToRun.replace(/--[^\n]*\n?/g, '').trim();
    if (!stripped) {
      setTaskEvaluation({
        passed: false,
        scores: {
          resultCorrectness: 0,
          conceptApplication: 0,
          queryStructure: 0,
          readability: 0,
          overall: 0,
        },
        feedback: ['Write your SQL query from scratch in the editor above before submitting.'],
        userRowCount: 0,
        expectedRowCount: expectedPreview?.rowCount ?? 0,
        userColumns: [],
        expectedColumns: activeTask.expectedColumns,
      });
      return;
    }

    const res = sqliteEngine.executeQuery(activeTask.database, sqlToRun);
    setTaskExecResult(res);
    setOutputTab('actual');

    const evalRes = evaluateChallengeQuery({
      databaseName: activeTask.database,
      userSql: sqlToRun,
      solutionSql: activeTask.solutionSql,
      concepts: activeTask.concepts,
      requireOrder: activeTask.requireOrder,
    });
    setTaskEvaluation(evalRes);

    await recordLearningTaskAttempt({
      task: activeTask,
      day: activeDay,
      sql: sqlToRun,
      evaluation: evalRes,
    });
  };

  const handleGoNextTaskOrDay = () => {
    const curIdx = activeDay.tasks.findIndex((t) => t.id === activeTask.id);
    if (curIdx >= 0 && curIdx + 1 < activeDay.tasks.length) {
      setSelectedLearningTaskId(activeDay.tasks[curIdx + 1].id);
      return;
    }
    const dayIdx = ALL_PLAN_DAYS.findIndex((d) => d.id === activeDay.id);
    if (dayIdx >= 0 && dayIdx + 1 < ALL_PLAN_DAYS.length) {
      handleSelectDay(ALL_PLAN_DAYS[dayIdx + 1]);
    }
  };

  const relevantTableSchemas = useMemo(() => {
    const insp = inspections[activeTask.database];
    if (!insp) return [];
    const wanted = new Set(activeTask.relevantTables.map((t) => t.toLowerCase()));
    const matched = insp.tables.filter((t) => wanted.has(t.name.toLowerCase()));
    return matched.length > 0 ? matched : insp.tables.slice(0, 5);
  }, [inspections, activeTask.database, activeTask.relevantTables]);

  const exampleLastResult =
    exampleResult?.statementResults[exampleResult.statementResults.length - 1] ?? null;
  const taskLastResult =
    taskExecResult?.statementResults[taskExecResult.statementResults.length - 1] ?? null;

  const taskPastAttempts = useMemo(
    () => progress.attempts.filter((a) => a.challengeId === activeTask.id),
    [progress.attempts, activeTask.id]
  );

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 dark:bg-[#0B1120]">
      {/* Left 6-Week Curriculum Sidebar */}
      <aside className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-500" /> 6-Week Analyst Plan
            </h1>
            <span className="font-mono text-xs text-sky-600 dark:text-sky-400 font-semibold tabular-nums">
              {totalPlanPct}%
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${totalPlanPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              {completedTaskSet.size}/{TOTAL_LEARNING_TASKS} SQL tasks solved
            </span>
            <span>
              {masteredDaySet.size}/{TOTAL_LEARNING_DAYS} days mastered
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {SIX_WEEK_PLAN.map((week) => {
            const weekTasks = week.days.flatMap((d) => d.tasks);
            const weekDone = weekTasks.filter((t) => completedTaskSet.has(t.id)).length;
            const isOpen = !!expandedWeeks[week.weekNumber];

            return (
              <div
                key={week.id}
                className="rounded-md border border-slate-200 dark:border-slate-800/80 overflow-hidden bg-slate-50/50 dark:bg-slate-900/30"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedWeeks((prev) => ({
                      ...prev,
                      [week.weekNumber]: !prev[week.weekNumber],
                    }))
                  }
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        Week {week.weekNumber}: {week.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {week.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {weekDone}/{weekTasks.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-[#0F172A]">
                    {week.days.map((day) => {
                      const doneCount = day.tasks.filter((t) => completedTaskSet.has(t.id)).length;
                      const isMastered = masteredDaySet.has(day.id);
                      const isReviewedOnly = reviewedDaySet.has(day.id) && !isMastered;
                      const isActive = activeDay.id === day.id;

                      return (
                        <button
                          key={day.id}
                          type="button"
                          onClick={() => handleSelectDay(day)}
                          className={`w-full px-3 py-2 flex items-start gap-2 text-left transition-colors ${
                            isActive
                              ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {isMastered ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          ) : doneCount > 0 || isReviewedOnly ? (
                            <CircleDot className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5 text-xs font-medium">
                              <span className="truncate">
                                Day {day.dayNumber}: {day.title}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                                {doneCount}/{day.tasks.length}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {day.isWeeklyAssessment
                                ? `Weekly Assessment${day.timeLimitMinutes ? ` · ${day.timeLimitMinutes}m timed` : ''}`
                                : isMastered
                                ? 'Mastered'
                                : doneCount > 0
                                ? `In progress · ${doneCount} of ${day.tasks.length} solved`
                                : isReviewedOnly
                                ? 'Concept reviewed · coding pending'
                                : day.database}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Practical SQL Coding Workbench */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto p-5 lg:p-6 space-y-5">
          {/* Weak Topic Auto-Revisit Strip (when failed attempts trigger weakConcepts) */}
          {weakConcepts.length > 0 && weakTopicDrillTask && (
            <div className="px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="truncate">
                  Weak SQL topics detected from previous mistakes:{' '}
                  <strong className="font-mono">{weakConcepts.slice(0, 4).join(' · ')}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => openLearningDay(weakTopicDrillTask.dayId, weakTopicDrillTask.id)}
                className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium shrink-0"
              >
                Revisit Weak Topic Task
              </button>
            </div>
          )}

          {/* Day Header + Daily Schedule Toggle */}
          <header className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    Week {activeDay.weekNumber} · Day {activeDay.dayNumber}
                  </span>
                  <span>·</span>
                  <span>
                    {activeDayMastered
                      ? 'Mastered (All tasks verified)'
                      : activeDayReviewed
                      ? 'Concept Reviewed (Pass coding tasks to master)'
                      : 'Not Started'}
                  </span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {activeDayTasksDone}/{activeDay.tasks.length} tasks passed
                  </span>
                </div>
                <h2 className="font-display text-xl lg:text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activeDay.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {activeDay.focusSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeDay.timeLimitMinutes && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatTimer(timerSeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="text-sky-600 dark:text-sky-400 hover:underline font-medium ml-1"
                    >
                      {timerRunning ? 'Pause' : 'Start'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerSeconds((activeDay.timeLimitMinutes ?? 25) * 60);
                      }}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-1"
                    >
                      Reset
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowStudyGuide((v) => !v)}
                  className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {showStudyGuide ? 'Hide 60–90m Routine' : 'Daily 60–90m Routine'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowConceptPanel((v) => !v)}
                  className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {showConceptPanel ? 'Hide Concept Brief' : 'Show Concept & Example'}
                </button>
              </div>
            </div>

            {showStudyGuide && (
              <div className="p-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                {DAILY_STUDY_STRUCTURE.map((step, i) => (
                  <div
                    key={step.activity}
                    className="p-2.5 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800"
                  >
                    <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                      0{i + 1} · {step.minutes}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {step.activity}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {step.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </header>

          {/* Compact Concept Brief + Practical Live Example (Minimal Theory, 10+15 min) */}
          {showConceptPanel && (
            <section className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-4 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 10-min Concept Rules */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      1. Concept Rules (10 min)
                    </h3>
                    <button
                      type="button"
                      onClick={() => void markDayReviewed(activeDay.id)}
                      disabled={activeDayReviewed}
                      className={`text-[11px] font-medium px-2.5 py-1 rounded border transition-colors ${
                        activeDayReviewed
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {activeDayReviewed
                        ? activeDayMastered
                          ? 'Concept Reviewed & Mastered'
                          : 'Concept Reviewed'
                        : 'Mark Concept Reviewed'}
                    </button>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeDay.quickConceptNotes.map((note, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {note}
                      </li>
                    ))}
                  </ul>

                  {activeDay.quickCheck && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Quick Sanity Check (does not grant Mastery — solve coding tasks below):
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {activeDay.quickCheck.prompt}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {activeDay.quickCheck.options.map((opt, idx) => {
                          const picked = selectedMcqOption === idx;
                          const isCorrect = idx === activeDay.quickCheck!.correctIndex;
                          let cls =
                            'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300';
                          if (selectedMcqOption !== null) {
                            if (isCorrect) {
                              cls =
                                'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                            } else if (picked) {
                              cls =
                                'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                            }
                          }
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setSelectedMcqOption(idx);
                                if (isCorrect) void markDayReviewed(activeDay.id);
                              }}
                              className={`px-2.5 py-1.5 rounded border text-left text-[11px] transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {selectedMcqOption !== null && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {activeDay.quickCheck.explanation}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 15-min Live Practical Example */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      2. Live Example ({activeDay.database} · 15 min)
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRunExample}
                        disabled={!exampleDbReady}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-medium flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" /> Run Example
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openSqlInStudio(
                            activeDay.practicalExample.sql,
                            activeDay.database,
                            `${activeDay.id}-example.sql`
                          )
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Open in Studio
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-800 dark:text-slate-100">
                      {activeDay.practicalExample.title}:
                    </strong>{' '}
                    {activeDay.practicalExample.scenario}
                  </p>

                  <pre className="p-2.5 rounded bg-slate-950 text-sky-300 font-mono text-[11px] overflow-x-auto border border-slate-800 max-h-40">
                    {activeDay.practicalExample.sql}
                  </pre>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Takeaway: {activeDay.practicalExample.takeaway}
                  </div>

                  {exampleLastResult && (
                    <div className="border border-slate-200 dark:border-slate-800 rounded overflow-x-auto max-h-36">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-100 dark:bg-slate-800">
                          <tr>
                            {exampleLastResult.columns.map((c) => (
                              <th key={c} className="px-2.5 py-1 font-mono text-slate-700 dark:text-slate-200">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {exampleLastResult.rows.slice(0, 5).map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-2.5 py-1 ${
                                    typeof cell === 'number' ? 'font-mono tabular-nums' : ''
                                  } ${cell === null ? 'italic text-slate-400' : 'text-slate-700 dark:text-slate-300'}`}
                                >
                                  {cell === null ? 'NULL' : String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Scratch Coding Tasks Section (30m Drills + 15m Business Challenge) */}
          <section className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Task Switcher Tabs */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeDay.tasks.map((task, idx) => {
                  const passed = completedTaskSet.has(task.id);
                  const selected = activeTask.id === task.id;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => setSelectedLearningTaskId(task.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                        selected
                          ? 'bg-sky-600 text-white border-sky-600'
                          : passed
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Code2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        Task {idx + 1}: {KIND_LABELS[task.kind]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Code from scratch · Pass all {activeDay.tasks.length} tasks to master Day{' '}
                {activeDay.dayNumber}
              </div>
            </div>

            {/* Active Coding Task Prompt & Schema Reference */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1">
                      <Database className="w-3.5 h-3.5" /> {activeTask.database}
                    </span>
                    <span>·</span>
                    <span>{activeTask.difficulty}</span>
                    <span>·</span>
                    <span>{activeTask.concepts.join(' · ')}</span>
                  </div>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    {activeTask.title}
                    {completedTaskSet.has(activeTask.id) && (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSchemaRef((v) => !v)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <Table2 className="w-3.5 h-3.5 text-sky-500" />
                  {showSchemaRef ? 'Hide Table Columns' : 'Inspect Table Columns'}
                </button>
              </div>

              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeTask.prompt}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Expected columns:{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {activeTask.expectedColumns.join(', ')}
                  </span>
                </span>
                {expectedPreview && (
                  <span className="tabular-nums">
                    Expected rows:{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {expectedPreview.rowCount}
                    </span>
                  </span>
                )}
                {activeTask.requireOrder && (
                  <span>Exact ORDER BY sequence verified</span>
                )}
              </div>

              {showSchemaRef && relevantTableSchemas.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                  {relevantTableSchemas.map((tbl) => (
                    <div
                      key={tbl.name}
                      className="p-2.5 rounded bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-mono font-semibold text-slate-800 dark:text-slate-100 mb-1">
                        <span>{tbl.name}</span>
                        <span className="text-slate-400 font-normal tabular-nums">
                          {tbl.rowCount} rows
                        </span>
                      </div>
                      <div className="font-mono text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tbl.columns.map((c) => `${c.name}${c.pk ? ' (PK)' : ''}`).join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Scratch SQL Monaco Editor & Action Toolbar */}
            <div className="border-b border-slate-200 dark:border-slate-800">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Scratch SQL Editor ({activeTask.database}) · Ctrl+Enter to run
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSqlByTask((prev) => ({
                        ...prev,
                        [activeTask.id]: buildScratchHeader(activeTask),
                      }))
                    }
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>

                  <button
                    type="button"
                    onClick={() => setHintLevel((h) => Math.min(3, h + 1))}
                    disabled={hintLevel >= 3}
                    className="px-2.5 py-1 rounded border border-amber-500/40 text-xs text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Lightbulb className="w-3 h-3" /> Hint ({hintLevel}/3)
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      sendToMentorForReview(
                        currentSql,
                        activeTask.database,
                        `Task: ${activeTask.title} (${activeTask.concepts.join(', ')}). ${activeTask.prompt}${
                          taskExecResult?.errorMessage
                            ? ` Current SQLite error: ${taskExecResult.errorMessage}`
                            : ''
                        }`
                      )
                    }
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                  >
                    <Bot className="w-3.5 h-3.5 text-emerald-500" /> Ask AI Mentor
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRunTaskQuery()}
                    disabled={!activeDbReady}
                    className="px-3 py-1 rounded bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-current" /> Run Query
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSubmitAndVerify()}
                    disabled={!activeDbReady}
                    className="px-3.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" /> Submit & Verify
                  </button>
                </div>
              </div>

              <div className="h-56">
                <MonacoSqlEditor
                  value={currentSql}
                  onChange={(next) =>
                    setSqlByTask((prev) => ({
                      ...prev,
                      [activeTask.id]: next,
                    }))
                  }
                  onRun={(sqlToRun) => handleRunTaskQuery(sqlToRun)}
                  inspection={inspections[activeTask.database] ?? null}
                  theme={settings.theme}
                  fontSize={settings.editorFontSize}
                  tabSize={settings.editorTabSize}
                  autocompleteEnabled={settings.autocompleteEnabled}
                  height="100%"
                />
              </div>
            </div>

            {/* Progressive Hints Drawer */}
            {hintLevel > 0 && (
              <div className="px-4 py-3 bg-amber-500/8 border-b border-amber-500/30 space-y-1.5 text-xs">
                <div className="font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Progressive Hints (
                  {hintLevel}/3)
                </div>
                {activeTask.hints.slice(0, hintLevel).map((hint, idx) => (
                  <div
                    key={idx}
                    className="text-slate-700 dark:text-slate-200 font-mono whitespace-pre-wrap bg-white/70 dark:bg-slate-900/70 p-2 rounded border border-amber-500/20"
                  >
                    <span className="font-sans font-semibold text-amber-700 dark:text-amber-300 mr-1.5">
                      Hint {idx + 1}:
                    </span>
                    {hint}
                  </div>
                ))}
              </div>
            )}

            {/* Verification / Mistake Review Banner */}
            {taskEvaluation && (
              <div
                className={`px-4 py-3.5 border-b ${
                  taskEvaluation.passed
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-amber-500/10 border-amber-500/30'
                } space-y-2.5`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {taskEvaluation.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {taskEvaluation.passed
                        ? 'Passed — Output Verified in SQLite'
                        : 'Needs Revision — Review Feedback (10 min Mistake Check)'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    <span>Overall: {taskEvaluation.scores.overall}%</span>
                    <span>·</span>
                    <span>Result: {taskEvaluation.scores.resultCorrectness}%</span>
                    <span>·</span>
                    <span>Concepts: {taskEvaluation.scores.conceptApplication}%</span>
                    <span>·</span>
                    <span>Structure: {taskEvaluation.scores.queryStructure}%</span>
                  </div>
                </div>

                <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                  {taskEvaluation.feedback.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    <strong>Syntax & Analyst Note:</strong> {activeTask.syntaxNotes}
                  </span>

                  {taskEvaluation.passed && (
                    <button
                      type="button"
                      onClick={handleGoNextTaskOrDay}
                      className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium shrink-0"
                    >
                      Continue to Next Task
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Live Result vs Expected Preview Tabs */}
            <div className="bg-white dark:bg-[#0F172A]">
              <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setOutputTab('actual')}
                    className={`pb-1 font-medium border-b-2 transition-colors ${
                      outputTab === 'actual'
                        ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Your SQLite Output
                    {taskLastResult ? ` (${taskLastResult.rowCount} rows)` : ''}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOutputTab('expected')}
                    className={`pb-1 font-medium border-b-2 transition-colors flex items-center gap-1 ${
                      outputTab === 'expected'
                        ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3 h-3" /> Expected Shape Preview (Top 3)
                  </button>
                </div>

                {taskPastAttempts.length > 0 && (
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {taskPastAttempts.length}{' '}
                    {taskPastAttempts.length === 1 ? 'submission' : 'submissions'} logged
                  </span>
                )}
              </div>

              {outputTab === 'actual' ? (
                <div className="p-3 min-h-[140px] max-h-72 overflow-auto">
                  {!taskExecResult ? (
                    <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      Write your query from scratch above, then click <strong>Run Query</strong> to
                      inspect results or <strong>Submit & Verify</strong> to grade your solution.
                    </div>
                  ) : !taskExecResult.success ? (
                    <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-xs font-mono text-rose-700 dark:text-rose-300">
                      SQLite Error: {taskExecResult.errorMessage}
                    </div>
                  ) : !taskLastResult || taskLastResult.rows.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      Query executed in {taskExecResult.durationMs} ms and returned 0 rows.
                    </div>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
                        <tr>
                          {taskLastResult.columns.map((c) => (
                            <th
                              key={c}
                              className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-200"
                            >
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {taskLastResult.rows.slice(0, 50).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-3 py-1.5 ${
                                  typeof cell === 'number' ? 'font-mono tabular-nums' : ''
                                } ${
                                  cell === null
                                    ? 'italic text-slate-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {cell === null ? 'NULL' : String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ) : (
                <div className="p-3 min-h-[140px] max-h-72 overflow-auto">
                  {!expectedPreview ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      Loading preview...
                    </div>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
                        <tr>
                          {expectedPreview.columns.map((c) => (
                            <th
                              key={c}
                              className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-200"
                            >
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {expectedPreview.sampleRows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-3 py-1.5 ${
                                  typeof cell === 'number' ? 'font-mono tabular-nums' : ''
                                } ${
                                  cell === null
                                    ? 'italic text-slate-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {cell === null ? 'NULL' : String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
