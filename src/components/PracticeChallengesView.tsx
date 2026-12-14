import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  Eye,
  History,
  Lightbulb,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { PRACTICE_CHALLENGES, type PracticeChallenge } from '../data/challenges';
import { SQL_CURRICULUM } from '../data/curriculum';
import { sqliteEngine } from '../db/sqliteEngine';
import type { QueryExecutionResult } from '../db/types';
import { useApp } from '../state/AppContext';
import {
  evaluateChallengeQuery,
  getChallengeExpectedPreview,
  type EvaluationResult,
} from '../utils/sqlEvaluator';
import { MonacoSqlEditor } from './SqlStudio/MonacoSqlEditor';

export function PracticeChallengesView() {
  const {
    ready,
    progress,
    recordChallengeAttempt,
    inspections,
    settings,
    sendToMentorForReview,
    selectedChallengeId,
    setSelectedChallengeId,
    recommendedChallenge,
    openChallenge,
  } = useApp();

  const [filterDiff, setFilterDiff] = useState<string>('All');
  const [filterModule, setFilterModule] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Pending' | 'Solved'>('All');
  const [sqlByChallenge, setSqlByChallenge] = useState<Record<string, string>>({});
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [showSolution, setShowSolution] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [outputTab, setOutputTab] = useState<'actual' | 'expected'>('actual');
  const [execResult, setExecResult] = useState<QueryExecutionResult | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  const challenge: PracticeChallenge = useMemo(
    () => PRACTICE_CHALLENGES.find((c) => c.id === selectedChallengeId) || PRACTICE_CHALLENGES[0],
    [selectedChallengeId]
  );

  // Reset per-challenge transient feedback when selectedChallengeId changes externally (e.g. from Dashboard)
  useEffect(() => {
    setHintLevel(0);
    setShowSolution(false);
    setShowExplanation(false);
    setExecResult(null);
    setEvaluation(null);
    setOutputTab('actual');
  }, [challenge.id]);

  const filteredChallenges = useMemo(
    () =>
      PRACTICE_CHALLENGES.filter((c) => {
        if (filterDiff !== 'All' && c.difficulty !== filterDiff) return false;
        if (filterModule !== 'All' && c.moduleId !== filterModule) return false;
        const solved = progress.completedChallengeIds.includes(c.id);
        if (filterStatus === 'Pending' && solved) return false;
        if (filterStatus === 'Solved' && !solved) return false;
        return true;
      }),
    [filterDiff, filterModule, filterStatus, progress.completedChallengeIds]
  );

  const expectedPreview = useMemo(() => {
    if (!ready) return null;
    return getChallengeExpectedPreview(challenge.database, challenge.solutionSql);
  }, [ready, challenge.database, challenge.solutionSql]);

  const challengeAttempts = useMemo(
    () => progress.attempts.filter((a) => a.challengeId === challenge.id),
    [progress.attempts, challenge.id]
  );

  const bestScoreForChallenge = useMemo(() => {
    if (challengeAttempts.length === 0) return null;
    return Math.max(...challengeAttempts.map((a) => a.scores.overall));
  }, [challengeAttempts]);

  const currentSql = sqlByChallenge[challenge.id] ?? challenge.starterSql;

  const handleSelectChallenge = (ch: PracticeChallenge) => {
    setSelectedChallengeId(ch.id);
  };

  const handleRunOnly = (sqlOverride?: string) => {
    const sqlToRun = sqlOverride ?? currentSql;
    const res = sqliteEngine.executeQuery(challenge.database, sqlToRun);
    setExecResult(res);
    setOutputTab('actual');
  };

  const handleEvaluate = async () => {
    const res = sqliteEngine.executeQuery(challenge.database, currentSql);
    setExecResult(res);
    setOutputTab('actual');

    const evalRes = evaluateChallengeQuery({
      databaseName: challenge.database,
      userSql: currentSql,
      solutionSql: challenge.solutionSql,
      concepts: challenge.concepts,
      requireOrder: challenge.requireOrder,
    });
    setEvaluation(evalRes);
    if (evalRes.passed) {
      setShowExplanation(true);
    }

    await recordChallengeAttempt({
      id: `att_${Date.now()}`,
      challengeId: challenge.id,
      databaseName: challenge.database,
      sql: currentSql,
      passed: evalRes.passed,
      scores: evalRes.scores,
      feedback: evalRes.feedback,
      attemptedAt: new Date().toISOString(),
    });
  };

  const previewResult =
    execResult?.statementResults[execResult.statementResults.length - 1] ?? null;

  const nextSuggestion = useMemo(() => {
    if (recommendedChallenge.challenge.id !== challenge.id) {
      return recommendedChallenge.challenge;
    }
    const idx = PRACTICE_CHALLENGES.findIndex((c) => c.id === challenge.id);
    return PRACTICE_CHALLENGES[(idx + 1) % PRACTICE_CHALLENGES.length];
  }, [challenge.id, recommendedChallenge.challenge]);

  return (
    <div className="h-full flex overflow-hidden bg-slate-50 dark:bg-[#0B1120]">
      {/* Left Challenges List */}
      <aside className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" /> Practice Challenges
            </h1>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {progress.completedChallengeIds.length}/{PRACTICE_CHALLENGES.length}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded bg-slate-100 dark:bg-slate-900">
            {['All', 'Beginner', 'Intermediate', 'Advanced', 'Interview'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilterDiff(lvl)}
                className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors ${
                  filterDiff === lvl
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {lvl === 'Intermediate' ? 'Interm.' : lvl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by curriculum module"
              value={filterModule}
              onChange={(e) => setFilterModule(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Curriculum Modules</option>
              {SQL_CURRICULUM.map((m) => (
                <option key={m.id} value={m.id}>
                  Mod {m.number}: {m.title}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by completion status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'All' | 'Pending' | 'Solved')}
              className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200"
            >
              <option value="All">All</option>
              <option value="Pending">Pending</option>
              <option value="Solved">Solved</option>
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChallenges.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <p>No challenges match the active filters.</p>
              <button
                type="button"
                onClick={() => {
                  setFilterDiff('All');
                  setFilterModule('All');
                  setFilterStatus('All');
                }}
                className="text-sky-600 dark:text-sky-400 hover:underline"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredChallenges.map((c) => {
              const solved = progress.completedChallengeIds.includes(c.id);
              const active = c.id === challenge.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectChallenge(c)}
                  className={`w-full p-2.5 rounded-md text-left transition-colors ${
                    active
                      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {solved ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium leading-snug">{c.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Mod {c.moduleNumber} · {c.difficulty} · {c.database}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Challenge Workbench */}
      <main className="flex-1 min-w-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Problem, Hints & Assessment Pane */}
        <div className="lg:w-[42%] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-6 space-y-5 bg-white dark:bg-[#0F172A]">
          <div className="space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Module {challenge.moduleNumber}: {challenge.moduleTitle} · {challenge.difficulty} ·{' '}
              <span className="font-mono text-sky-600 dark:text-sky-400">{challenge.database}</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {challenge.title}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Tables: <span className="font-mono">{challenge.relevantTables.join(', ')}</span> ·
              Concepts: {challenge.concepts.join(' · ')}
            </div>
          </div>

          <div className="space-y-1.5 text-xs leading-relaxed">
            <div className="font-semibold text-slate-800 dark:text-slate-200">Business Problem</div>
            <p className="text-slate-600 dark:text-slate-300">{challenge.businessContext}</p>
          </div>

          <div className="space-y-2 text-xs leading-relaxed">
            <div className="font-semibold text-slate-800 dark:text-slate-200">Task Description</div>
            <p className="text-slate-700 dark:text-slate-200">{challenge.problemStatement}</p>
            <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Expected Output{expectedPreview ? ` (${expectedPreview.rowCount} rows)` : ''}
              </div>
              <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                {challenge.expectedOutputDescription}
              </div>
            </div>
          </div>

          {/* 3-Tier Progressive Hints */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Progressive Hints
              </span>
              <div className="flex items-center gap-1.5">
                {hintLevel < 3 && (
                  <button
                    type="button"
                    onClick={() => setHintLevel((h) => Math.min(3, h + 1))}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Reveal Hint {hintLevel + 1}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowExplanation((s) => !s)}
                  className="px-2.5 py-1 rounded text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1"
                >
                  <BookOpen className="w-3.5 h-3.5" /> {showExplanation ? 'Hide Explanation' : 'Explanation'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSolution((s) => !s)}
                  className="px-2.5 py-1 rounded text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> {showSolution ? 'Hide Solution' : 'Solution'}
                </button>
              </div>
            </div>

            {hintLevel > 0 && (
              <div className="space-y-2">
                {challenge.hints.slice(0, hintLevel).map((h, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-200"
                  >
                    <span className="font-semibold">
                      Hint {i + 1} (
                      {i === 0 ? 'Conceptual' : i === 1 ? 'Approach' : 'Partial Structure'}):
                    </span>{' '}
                    <span className={i === 2 ? 'font-mono text-[11px]' : ''}>{h}</span>
                  </div>
                ))}
              </div>
            )}

            {showExplanation && (
              <div className="p-3 rounded bg-sky-500/8 border border-sky-500/20 text-xs text-slate-700 dark:text-slate-200 space-y-1 leading-relaxed">
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  Concept & Solution Breakdown
                </div>
                <p>{challenge.explanation}</p>
              </div>
            )}

            {showSolution && (
              <pre className="p-3 rounded bg-slate-950 text-emerald-300 font-mono text-xs overflow-x-auto border border-slate-800">
                {challenge.solutionSql}
              </pre>
            )}
          </div>

          {/* Evaluation Rubric Breakdown */}
          {evaluation && (
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 space-y-3">
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold ${
                    evaluation.passed
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {evaluation.passed ? 'Challenge Passed' : 'Needs Refinement'}
                </span>
                <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {evaluation.scores.overall}%
                </span>
              </div>

              {evaluation.alternativeApproachAccepted && (
                <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-start gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{evaluation.alternativeApproachAccepted}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div>
                  Result Correctness:{' '}
                  <span className="font-mono font-semibold">{evaluation.scores.resultCorrectness}%</span>
                </div>
                <div>
                  SQL Concepts:{' '}
                  <span className="font-mono font-semibold">{evaluation.scores.conceptApplication}%</span>
                </div>
                <div>
                  Query Structure:{' '}
                  <span className="font-mono font-semibold">{evaluation.scores.queryStructure}%</span>
                </div>
                <div>
                  Readability:{' '}
                  <span className="font-mono font-semibold">{evaluation.scores.readability}%</span>
                </div>
              </div>

              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                {evaluation.feedback.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>

              {evaluation.passed && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Next: {nextSuggestion.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => openChallenge(nextSuggestion.id)}
                    className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1 shrink-0"
                  >
                    Next Exercise <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Previous Attempts on Active Challenge */}
          {challengeAttempts.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-400" /> Performance on This Challenge
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {challengeAttempts.length} {challengeAttempts.length === 1 ? 'attempt' : 'attempts'} ·
                  Best {bestScoreForChallenge}%
                </span>
              </div>
              <div className="space-y-1">
                {challengeAttempts.slice(0, 4).map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() =>
                      setSqlByChallenge((prev) => ({ ...prev, [challenge.id]: att.sql }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between text-[11px] text-left"
                  >
                    <span
                      className={
                        att.passed
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-amber-600 dark:text-amber-400 font-medium'
                      }
                    >
                      {att.passed ? 'Passed' : 'Attempted'} · {att.scores.overall}%
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(att.attemptedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · Load SQL
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Editor & Output Pane */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              SQLite 3 · <span className="font-mono text-slate-700 dark:text-slate-200">{challenge.database}</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSqlByChallenge((prev) => ({ ...prev, [challenge.id]: challenge.starterSql }))
                }
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={() => handleRunOnly()}
                className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" /> Test Run
              </button>
              <button
                type="button"
                onClick={() => void handleEvaluate()}
                className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Submit & Grade
              </button>
              <button
                type="button"
                onClick={() =>
                  sendToMentorForReview(
                    currentSql,
                    challenge.database,
                    `Challenge: ${challenge.title}. ${challenge.problemStatement}`
                  )
                }
                className="px-2.5 py-1.5 rounded bg-sky-600/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs font-medium flex items-center gap-1"
              >
                <Bot className="w-3.5 h-3.5" /> Ask Mentor
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[220px]">
            <MonacoSqlEditor
              value={currentSql}
              onChange={(val) =>
                setSqlByChallenge((prev) => ({ ...prev, [challenge.id]: val }))
              }
              onRun={(s) => handleRunOnly(s)}
              inspection={inspections[challenge.database]}
              theme={settings.theme}
              fontSize={settings.editorFontSize}
              tabSize={settings.editorTabSize}
              autocompleteEnabled={settings.autocompleteEnabled}
            />
          </div>

          {/* Live Execution Output & Expected Sample Tabs */}
          <div className="h-60 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setOutputTab('actual')}
                  className={`font-medium pb-0.5 ${
                    outputTab === 'actual'
                      ? 'text-sky-600 dark:text-sky-400 border-b border-sky-500'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Your Query Output
                  {previewResult ? ` (${previewResult.rowCount} rows)` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('expected')}
                  className={`font-medium pb-0.5 ${
                    outputTab === 'expected'
                      ? 'text-sky-600 dark:text-sky-400 border-b border-sky-500'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Expected Sample
                  {expectedPreview ? ` (First 3 of ${expectedPreview.rowCount} rows)` : ''}
                </button>
              </div>
              {execResult && outputTab === 'actual' && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {execResult.durationMs} ms
                </span>
              )}
            </div>

            <div className="flex-1 overflow-auto">
              {outputTab === 'expected' ? (
                expectedPreview ? (
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-[#131D33] border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        {expectedPreview.columns.map((col, idx) => (
                          <th
                            key={idx}
                            className="px-3 py-1.5 font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800"
                          >
                            {col}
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
                              className={`px-3 py-1.5 border-r border-slate-100 dark:border-slate-800 ${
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
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    Preparing expected sample preview...
                  </div>
                )
              ) : !execResult ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  Click Test Run or Submit & Grade to execute against {challenge.database}.
                </div>
              ) : !execResult.success ? (
                <div className="p-4 text-xs text-rose-600 dark:text-rose-400 font-mono">
                  {execResult.errorMessage}
                </div>
              ) : previewResult ? (
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-[#131D33] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      {previewResult.columns.map((col, idx) => (
                        <th
                          key={idx}
                          className="px-3 py-1.5 font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewResult.rows.slice(0, 50).map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-1.5 border-r border-slate-100 dark:border-slate-800 ${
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
                <div className="p-4 text-xs text-slate-500">Query completed with 0 rows.</div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
