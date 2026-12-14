import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  Database,
  Flame,
  FolderKanban,
  Play,
  Target,
  Trophy,
} from 'lucide-react';
import { PRACTICE_CHALLENGES } from '../data/challenges';
import {
  ALL_PLAN_DAYS,
  TOTAL_LEARNING_DAYS,
  TOTAL_LEARNING_TASKS,
} from '../data/learningPlan';
import { ANALYST_PROJECTS } from '../data/projects';
import { useApp } from '../state/AppContext';

export function DashboardView() {
  const {
    settings,
    learningLevel,
    currentPhase,
    overallProgressPct,
    progress,
    databases,
    inspections,
    history,
    setActiveNav,
    openSqlInStudio,
    topicPerformance,
    weakConcepts,
    weakTopicDrillTask,
    recommendedChallenge,
    openChallenge,
    openLearningDay,
  } = useApp();

  const completedTasksCount = (progress.completedCodingTaskIds || []).length;
  const masteredDaysCount = (progress.masteredDayIds || []).length;
  const nextActiveDay =
    ALL_PLAN_DAYS.find((d) => !(progress.masteredDayIds || []).includes(d.id)) ||
    ALL_PLAN_DAYS[0];
  const pendingChallengesCount = Math.max(
    0,
    PRACTICE_CHALLENGES.length - progress.completedChallengeIds.length
  );

  const hasUserActivity =
    completedTasksCount > 0 ||
    (progress.reviewedDayIds || []).length > 0 ||
    progress.completedChallengeIds.length > 0 ||
    progress.attempts.length > 0 ||
    history.length > 0;

  const findChallengeForConcept = (concept: string) => {
    const solved = new Set(progress.completedChallengeIds);
    return (
      PRACTICE_CHALLENGES.find((c) => c.concepts.includes(concept) && !solved.has(c.id)) ||
      PRACTICE_CHALLENGES.find((c) => c.concepts.includes(concept)) ||
      recommendedChallenge.challenge
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B1120]">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Welcome Header & Primary CTAs */}
        <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
              {learningLevel} · {currentPhase}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Welcome back, {settings.learnerName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Practice real SQL queries locally on SQLite WebAssembly, inspect relational schemas, and
              build analytical fluency for {settings.targetRole} roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openLearningDay(nextActiveDay.id)}
              className="px-4 py-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" /> Continue Learning (W{nextActiveDay.weekNumber}D{nextActiveDay.dayNumber})
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('studio')}
              className="px-4 py-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Database className="w-4 h-4 text-sky-500" /> Open SQL Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('mentor')}
              className="px-4 py-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Bot className="w-4 h-4 text-emerald-500" /> Ask AI Mentor
            </button>
          </div>
        </section>

        {/* Learning Activity KPI Strip */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Learning Activity Summary</span>
            <span>
              {hasUserActivity
                ? 'Live local progress tracked in IndexedDB'
                : 'Initial workspace state · Pre-seeded practice datasets ready'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Overall Progress</span>
                <BookOpen className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {overallProgressPct}%
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>SQL Tasks Solved</span>
                <BookOpen className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {completedTasksCount} / {TOTAL_LEARNING_TASKS}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {masteredDaysCount} of {TOTAL_LEARNING_DAYS} study days mastered
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Pending Exercises</span>
                <Trophy className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {pendingChallengesCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {progress.completedChallengeIds.length} of {PRACTICE_CHALLENGES.length} solved
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Daily Streak</span>
                <Flame className="w-4 h-4 text-orange-500" />
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {progress.streakDays} {progress.streakDays === 1 ? 'day' : 'days'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {history.length} queries executed locally
              </div>
            </div>
          </div>
        </section>

        {/* Recommended Next Exercise & Weak Topic Diagnostics */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recommended Next Exercise */}
          <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <Target className="w-4 h-4" /> Recommended Next Exercise
                </span>
                <button
                  type="button"
                  onClick={() => setActiveNav('challenges')}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1"
                >
                  All {PRACTICE_CHALLENGES.length} Exercises <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Module {recommendedChallenge.challenge.moduleNumber}:{' '}
                {recommendedChallenge.challenge.moduleTitle} ·{' '}
                {recommendedChallenge.challenge.difficulty} ·{' '}
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {recommendedChallenge.challenge.database}
                </span>
              </div>

              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                {recommendedChallenge.challenge.title}
              </h2>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {recommendedChallenge.challenge.businessContext}
              </p>

              <div className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                Why this exercise: {recommendedChallenge.reason}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Concepts: {recommendedChallenge.challenge.concepts.join(' · ')}
              </span>
              <button
                type="button"
                onClick={() => openChallenge(recommendedChallenge.challenge.id)}
                className="px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Start Exercise
              </button>
            </div>
          </div>

          {/* Weak Topics & Concept Accuracy */}
          <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Weak Topics & Concept Mastery
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('progress')}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
              >
                Full Report <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {topicPerformance.length === 0 ? (
              <div className="p-5 flex-1 flex flex-col justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <p className="leading-relaxed">
                  No graded practice attempts recorded yet. Submit an exercise in Practice
                  Challenges to track per-topic accuracy across SELECT, JOINs, Aggregations, CTEs,
                  and Window Functions.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openChallenge(recommendedChallenge.challenge.id)}
                    className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Try First Challenge
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNav('mentor')}
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Request AI Diagnostic
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {topicPerformance.slice(0, 5).map((tp) => {
                  const isWeak = weakConcepts.includes(tp.concept);
                  const target = findChallengeForConcept(tp.concept);
                  return (
                    <div
                      key={tp.concept}
                      className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                            {tp.concept}
                          </span>
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              isWeak
                                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {tp.accuracyPct}% ({tp.passed}/{tp.attempts})
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              isWeak ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.max(6, tp.accuracyPct)}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (weakTopicDrillTask && weakTopicDrillTask.concepts.includes(tp.concept)) {
                            openLearningDay(weakTopicDrillTask.dayId, weakTopicDrillTask.id);
                          } else {
                            openChallenge(target.id);
                          }
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 text-[11px]"
                      >
                        Practice
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Two-Column Detail Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent SQL Queries */}
          <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                Recent SQL Queries
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('studio')}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
              >
                Open Studio <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {history.length === 0 ? (
                <div className="p-5 space-y-3 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    No queries executed yet in this session. Try opening a starter query in SQL Studio:
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openSqlInStudio(
                        `SELECT c.country, COUNT(o.order_id) AS orders\nFROM Customers c\nLEFT JOIN Orders o ON c.customer_id = o.customer_id\nGROUP BY c.country\nORDER BY orders DESC;`,
                        'SalesDB',
                        'Starter Query.sql'
                      )
                    }
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Load Starter Query on SalesDB
                  </button>
                </div>
              ) : (
                history.slice(0, 5).map((q) => (
                  <div
                    key={q.id}
                    className="px-4 py-3 flex items-start justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {q.databaseName}
                        </span>
                        <span>·</span>
                        <span
                          className={
                            q.status === 'success'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {q.status === 'success' ? `${q.rowCount} rows` : 'Error'}
                        </span>
                        <span>·</span>
                        <span>{q.durationMs} ms</span>
                      </div>
                      <div className="font-mono text-slate-800 dark:text-slate-200 truncate">
                        {q.sql}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSqlInStudio(q.sql, q.databaseName, 'Reopened.sql')}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      Run Again
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Projects & Starter Sample Databases */}
          <div className="space-y-6">
            <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Analyst Projects
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveNav('projects')}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {ANALYST_PROJECTS.slice(0, 4).map((proj) => {
                  const doneSteps = progress.completedProjectSteps[proj.id]?.length || 0;
                  const totalSteps = proj.assignments.length;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => setActiveNav('projects')}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/30"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate flex items-center gap-2">
                          <FolderKanban className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {proj.database} · {proj.difficulty} · {proj.estimatedTime}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        {doneSteps}/{totalSteps} steps
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Available Local Databases
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pre-seeded Practice Datasets
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {databases.map((db) => {
                  const insp = inspections[db];
                  const tableCount = insp?.tables.length ?? 0;
                  const rowCount = insp?.tables.reduce((s, t) => s + t.rowCount, 0) ?? 0;
                  return (
                    <button
                      key={db}
                      type="button"
                      onClick={() => {
                        openSqlInStudio(
                          insp?.tables[0]
                            ? `SELECT *\nFROM "${insp.tables[0].name}"\nLIMIT 25;`
                            : '-- Write a query',
                          db,
                          `${db} Explore.sql`
                        );
                      }}
                      className="p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 text-left transition-colors bg-slate-50 dark:bg-slate-900/60"
                    >
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {db}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        {tableCount} tables · {rowCount} rows
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
