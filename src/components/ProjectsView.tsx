import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, FolderKanban, Play, Send, Terminal } from 'lucide-react';
import { ANALYST_PROJECTS, type AnalystProject } from '../data/projects';
import { sqliteEngine } from '../db/sqliteEngine';
import type { QueryExecutionResult } from '../db/types';
import { useApp } from '../state/AppContext';
import { evaluateChallengeQuery, type EvaluationResult } from '../utils/sqlEvaluator';
import { MonacoSqlEditor } from './SqlStudio/MonacoSqlEditor';

export function ProjectsView() {
  const {
    progress,
    markProjectStepCompleted,
    ensureAutoSalesDb,
    inspections,
    settings,
    openSqlInStudio,
  } = useApp();

  const [selectedProjId, setSelectedProjId] = useState<string>(ANALYST_PROJECTS[0].id);
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [sqlByStep, setSqlByStep] = useState<Record<string, string>>({});
  const [execResult, setExecResult] = useState<QueryExecutionResult | null>(null);
  const [stepEval, setStepEval] = useState<EvaluationResult | null>(null);

  const project: AnalystProject =
    ANALYST_PROJECTS.find((p) => p.id === selectedProjId) || ANALYST_PROJECTS[0];
  const assignment = project.assignments[selectedStepIdx] || project.assignments[0];

  useEffect(() => {
    if (project.database === 'AutoSalesDB') {
      void ensureAutoSalesDb();
    }
  }, [ensureAutoSalesDb, project.database]);

  const currentSql = sqlByStep[assignment.id] ?? assignment.starterSql;

  const handleRun = async (verify: boolean) => {
    if (project.database === 'AutoSalesDB') {
      await ensureAutoSalesDb();
    }
    const res = sqliteEngine.executeQuery(project.database, currentSql);
    setExecResult(res);
    if (verify) {
      const ev = evaluateChallengeQuery({
        databaseName: project.database,
        userSql: currentSql,
        solutionSql: assignment.verificationSql,
        concepts: assignment.requiredConcepts,
        requireOrder: assignment.requireOrder,
      });
      setStepEval(ev);
      if (ev.passed) {
        await markProjectStepCompleted(project.id, assignment.id, project.assignments.length);
      }
    } else {
      setStepEval(null);
    }
  };

  const completedSteps = progress.completedProjectSteps[project.id] || [];
  const isProjectDone = completedSteps.length >= project.assignments.length;
  const previewRes = execResult?.statementResults[execResult.statementResults.length - 1] ?? null;

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 dark:bg-[#0B1120]">
      {/* Projects Catalog Sidebar */}
      <aside className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-y-auto p-4 space-y-4">
        <div>
          <h1 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-sky-500" /> Analyst Projects
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            6 multi-step business case studies executed against live local datasets.
          </p>
        </div>

        <div className="space-y-2">
          {ANALYST_PROJECTS.map((p) => {
            const doneCount = (progress.completedProjectSteps[p.id] || []).length;
            const total = p.assignments.length;
            const active = p.id === project.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedProjId(p.id);
                  setSelectedStepIdx(0);
                  setExecResult(null);
                  setStepEval(null);
                }}
                className={`w-full p-3 rounded-lg border text-left transition-colors ${
                  active
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {p.title}
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {doneCount}/{total}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {p.database} · {p.difficulty} · {p.estimatedTime}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Project Workspace */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Scenario & Step Selector */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-4 shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {project.domain} · Dataset:{' '}
                <span className="font-mono text-sky-600 dark:text-sky-400">{project.database}</span> ·{' '}
                {project.requiredConcepts.join(' · ')}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                {project.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {project.scenario}
              </p>
            </div>

            {isProjectDone && (
              <div className="px-3 py-1.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Project Completed
              </div>
            )}
          </div>

          {/* Assignment Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {project.assignments.map((a, idx) => {
              const stepDone = completedSteps.includes(a.id);
              const isSelected = idx === selectedStepIdx;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedStepIdx(idx);
                    setExecResult(null);
                    setStepEval(null);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                    isSelected
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {stepDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 opacity-60" />
                  )}
                  Step {a.stepNumber}: {a.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Assignment Editor + Verification */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="lg:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-5 overflow-y-auto space-y-4 bg-white dark:bg-[#0F172A]">
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Assignment {assignment.stepNumber} Brief
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                {assignment.businessQuestion}
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Deliverable: {assignment.deliverableSummary}
            </div>
            <div className="text-[11px] text-slate-400">
              Concepts: {assignment.requiredConcepts.join(' · ')}
            </div>

            {stepEval && (
              <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span
                    className={
                      stepEval.passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {stepEval.passed ? 'Assignment Verified' : 'Review Needed'}
                  </span>
                  <span className="font-mono tabular-nums">{stepEval.scores.overall}%</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                  {stepEval.feedback.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              {project.finalAssessmentNote}
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {project.database} · SQLite 3
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSqlInStudio(currentSql, project.database, `${assignment.title}.sql`)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1"
                >
                  <Terminal className="w-3.5 h-3.5" /> Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => void handleRun(false)}
                  className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5" /> Run
                </button>
                <button
                  type="button"
                  onClick={() => void handleRun(true)}
                  className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" /> Verify Deliverable
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[200px]">
              <MonacoSqlEditor
                value={currentSql}
                onChange={(val) =>
                  setSqlByStep((prev) => ({ ...prev, [assignment.id]: val }))
                }
                onRun={() => void handleRun(false)}
                inspection={inspections[project.database]}
                theme={settings.theme}
                fontSize={settings.editorFontSize}
                tabSize={settings.editorTabSize}
                autocompleteEnabled={settings.autocompleteEnabled}
              />
            </div>

            <div className="h-52 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-auto">
              {!execResult ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  Run your query to preview dataset output or click Verify Deliverable.
                </div>
              ) : !execResult.success ? (
                <div className="p-4 text-xs font-mono text-rose-600 dark:text-rose-400">
                  {execResult.errorMessage}
                </div>
              ) : previewRes ? (
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-[#131D33] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      {previewRes.columns.map((c, idx) => (
                        <th key={idx} className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-200">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRes.rows.slice(0, 40).map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className={`px-3 py-1.5 ${
                              typeof cell === 'number' ? 'font-mono text-right tabular-nums' : ''
                            } ${cell === null ? 'italic text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}
                          >
                            {cell === null ? 'NULL' : String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-4 text-xs text-slate-500">0 rows returned.</div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
