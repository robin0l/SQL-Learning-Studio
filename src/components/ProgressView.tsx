import { useMemo } from 'react';
import { BarChart3, CheckCircle2, Flame, Target, Trophy } from 'lucide-react';
import { PRACTICE_CHALLENGES } from '../data/challenges';
import {
  ALL_LEARNING_TASKS,
  LEARNING_TASK_BY_ID,
  SIX_WEEK_PLAN,
  TOTAL_LEARNING_DAYS,
  TOTAL_LEARNING_TASKS,
} from '../data/learningPlan';
import { ANALYST_PROJECTS } from '../data/projects';
import { useApp } from '../state/AppContext';

export function ProgressView() {
  const { progress, weakConcepts, topicPerformance, openChallenge, openLearningDay, setActiveNav } =
    useApp();

  const completedTasks = (progress.completedCodingTaskIds || []).length;
  const masteredDays = (progress.masteredDayIds || []).length;
  const completedChallenges = progress.completedChallengeIds.length;
  const completedProjects = progress.completedProjectIds.length;

  const avgAccuracy = useMemo(() => {
    if (progress.attempts.length === 0) return 0;
    const sum = progress.attempts.reduce((acc, a) => acc + a.scores.overall, 0);
    return Math.round(sum / progress.attempts.length);
  }, [progress.attempts]);

  const interviewAvg = useMemo(() => {
    const interviewIds = new Set(
      PRACTICE_CHALLENGES.filter((c) => c.difficulty === 'Interview').map((c) => c.id)
    );
    const allScores = [
      ...progress.attempts
        .filter((a) => interviewIds.has(a.challengeId))
        .map((a) => a.scores.overall),
      ...progress.interviewScores.map((s) => s.score),
    ];
    if (allScores.length === 0) return null;
    const avg = allScores.reduce((s, val) => s + val, 0) / allScores.length;
    return Math.round(avg);
  }, [progress.attempts, progress.interviewScores]);

  const recentAttempts = useMemo(() => [...progress.attempts].slice(0, 12).reverse(), [progress.attempts]);

  // SVG accuracy polyline points
  const chartPoints = useMemo(() => {
    if (recentAttempts.length === 0) return '';
    const w = 420;
    const h = 120;
    const pad = 12;
    return recentAttempts
      .map((a, idx) => {
        const x =
          recentAttempts.length === 1
            ? w / 2
            : pad + (idx / (recentAttempts.length - 1)) * (w - pad * 2);
        const y = h - pad - (a.scores.overall / 100) * (h - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [recentAttempts]);

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B1120]">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-500" /> My Progress & Mastery
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All metrics reflect your real local SQL executions, completed curriculum lessons, and
            graded exercises.
          </p>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Plan Tasks Solved</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {completedTasks}/{TOTAL_LEARNING_TASKS}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {masteredDays}/{TOTAL_LEARNING_DAYS} days mastered
            </div>
          </div>

          <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Challenges Solved</span>
              <Trophy className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {completedChallenges}/{PRACTICE_CHALLENGES.length}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Exercise Accuracy</span>
              <Target className="w-4 h-4 text-sky-500" />
            </div>
            <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {progress.attempts.length > 0 ? `${avgAccuracy}%` : '—'}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Projects Done</span>
              <BarChart3 className="w-4 h-4 text-violet-500" />
            </div>
            <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {completedProjects}/{ANALYST_PROJECTS.length}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Interview Score</span>
              <Flame className="w-4 h-4 text-orange-500" />
            </div>
            <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {interviewAvg !== null ? `${interviewAvg}%` : '—'}
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 6-Week Mastery Chart */}
          <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              6-Week Plan Task Mastery
            </h2>
            <div className="space-y-3">
              {SIX_WEEK_PLAN.map((week) => {
                const weekTasks = week.days.flatMap((d) => d.tasks);
                const done = weekTasks.filter((t) =>
                  (progress.completedCodingTaskIds || []).includes(t.id)
                ).length;
                const masteredInWeek = week.days.filter((d) =>
                  (progress.masteredDayIds || []).includes(d.id)
                ).length;
                const pct =
                  weekTasks.length === 0 ? 0 : Math.round((done / weekTasks.length) * 100);
                return (
                  <div key={week.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <button
                        type="button"
                        onClick={() => openLearningDay(week.days[0].id)}
                        className="text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 truncate text-left"
                      >
                        Week {week.weekNumber}: {week.title}
                      </button>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {done}/{weekTasks.length} tasks · {masteredInWeek}/5 days ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Accuracy Over Attempts SVG Chart & Weak Concepts */}
          <div className="space-y-6">
            <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Challenge Score Trend
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {progress.attempts.length} total attempts
                </span>
              </div>

              {recentAttempts.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submit at least one Practice Challenge to chart your accuracy trend.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNav('challenges')}
                    className="px-3 py-1.5 rounded bg-sky-600 text-white text-xs font-medium"
                  >
                    Go to Practice Challenges
                  </button>
                </div>
              ) : (
                <svg viewBox="0 0 420 120" className="w-full h-32 overflow-visible">
                  <line x1="12" y1="12" x2="408" y2="12" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                  <line x1="12" y1="60" x2="408" y2="60" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                  <line x1="12" y1="108" x2="408" y2="108" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                  {recentAttempts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#0ea5e9"
                      strokeWidth="2.5"
                      points={chartPoints}
                    />
                  )}
                  {recentAttempts.map((a, idx) => {
                    const x =
                      recentAttempts.length === 1
                        ? 210
                        : 12 + (idx / (recentAttempts.length - 1)) * 396;
                    const y = 108 - (a.scores.overall / 100) * 96;
                    return (
                      <circle
                        key={a.id}
                        cx={x}
                        cy={y}
                        r="4"
                        fill={a.passed ? '#10b981' : '#f59e0b'}
                      />
                    );
                  })}
                </svg>
              )}
            </div>

            <div className="p-5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                Focus & Weak SQL Concepts
              </h2>
              {weakConcepts.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No recurring weak areas detected yet. As you attempt challenges, missed concepts
                  appear here and inform your AI Mentor.
                </p>
              ) : (
                <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {weakConcepts.map((wc) => {
                    const stats = topicPerformance.find((t) => t.concept === wc);
                    const planTask =
                      ALL_LEARNING_TASKS.find(
                        (t) =>
                          t.concepts.includes(wc) &&
                          !(progress.completedCodingTaskIds || []).includes(t.id)
                      ) || ALL_LEARNING_TASKS.find((t) => t.concepts.includes(wc));
                    const target =
                      PRACTICE_CHALLENGES.find(
                        (c) =>
                          c.concepts.includes(wc) && !progress.completedChallengeIds.includes(c.id)
                      ) || PRACTICE_CHALLENGES.find((c) => c.concepts.includes(wc));
                    return (
                      <div
                        key={wc}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-medium">{wc}</span>
                          {stats && (
                            <span className="ml-2 text-[11px] font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                              {stats.accuracyPct}% ({stats.passed}/{stats.attempts})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {planTask && (
                            <button
                              type="button"
                              onClick={() => openLearningDay(planTask.dayId, planTask.id)}
                              className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                            >
                              Plan Drill
                            </button>
                          )}
                          {target && (
                            <button
                              type="button"
                              onClick={() => openChallenge(target.id)}
                              className="text-amber-600 dark:text-amber-400 hover:underline font-medium"
                            >
                              Challenge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveNav('mentor')}
                            className="text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Ask Mentor
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Challenge Attempts Ledger */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Recent Exercise Attempts
            </h2>
          </div>
          {progress.attempts.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No exercise submissions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2">Challenge</th>
                    <th className="px-4 py-2">Database</th>
                    <th className="px-4 py-2">Result</th>
                    <th className="px-4 py-2 text-right">Overall</th>
                    <th className="px-4 py-2 text-right">Correctness</th>
                    <th className="px-4 py-2 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {progress.attempts.slice(0, 15).map((att) => {
                    const ch = PRACTICE_CHALLENGES.find((c) => c.id === att.challengeId);
                    const planTask = LEARNING_TASK_BY_ID[att.challengeId];
                    const title = ch?.title || planTask?.title || att.challengeId;
                    return (
                      <tr key={att.id}>
                        <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-200">
                          {title}
                        </td>
                        <td className="px-4 py-2 font-mono text-slate-500">{att.databaseName}</td>
                        <td className="px-4 py-2">
                          <span
                            className={
                              att.passed
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : 'text-amber-600 dark:text-amber-400 font-medium'
                            }
                          >
                            {att.passed ? 'Passed' : 'Needs Review'}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {att.scores.overall}%
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {att.scores.resultCorrectness}%
                        </td>
                        <td className="px-4 py-2 text-right text-slate-500 tabular-nums">
                          {new Date(att.attemptedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
