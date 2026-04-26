"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MetricsPanel from "@/components/MetricsPanel";
import TestCaseCard from "@/components/TestCaseCard";
import type { TestCaseResult } from "@/components/TestCaseCard";
import type { CustomRule } from "@/lib/customRules";
import { salesProfiles } from "@/lib/profiles";
import type { SalesProfileId } from "@/lib/profiles";

interface EvaluationSummary {
  promptVersion: string;
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  averageLatencyMs: number;
  results: TestCaseResult[];
  failedCases?: TestCaseResult[];
  suggestions?: CustomRule[];
}

const EMPTY_SUMMARY: EvaluationSummary = {
  promptVersion: "v1",
  total: 0,
  passed: 0,
  failed: 0,
  accuracy: 0,
  averageLatencyMs: 0,
  results: [],
  failedCases: [],
  suggestions: [],
};

const EVAL_STORAGE_KEY = "ai-sales-qualifier:eval-state:v1";
const LEARNING_STORAGE_KEY = "ai-sales-qualifier:learning-state:v1";

interface PersistedEvalState {
  summary: EvaluationSummary;
  profileId: SalesProfileId | "all";
}

function persistLearningSuggestions(suggestions: CustomRule[] = []) {
  if (suggestions.length === 0) return;

  try {
    const saved = window.localStorage.getItem(LEARNING_STORAGE_KEY);
    const current = saved
      ? (JSON.parse(saved) as { suggestions?: CustomRule[]; approvedRules?: CustomRule[] })
      : {};
    const approvedRules = current.approvedRules ?? [];
    const approvedIds = new Set(approvedRules.map((rule) => rule.id));
    const merged = new Map((current.suggestions ?? []).map((rule) => [rule.id, rule] as const));

    for (const suggestion of suggestions) {
      if (!approvedIds.has(suggestion.id)) merged.set(suggestion.id, suggestion);
    }

    window.localStorage.setItem(
      LEARNING_STORAGE_KEY,
      JSON.stringify({
        suggestions: Array.from(merged.values()),
        approvedRules,
      })
    );
  } catch {
    window.localStorage.removeItem(LEARNING_STORAGE_KEY);
  }
}

function readApprovedRules(): CustomRule[] {
  try {
    const saved = window.localStorage.getItem(LEARNING_STORAGE_KEY);
    if (!saved) return [];
    const current = JSON.parse(saved) as { approvedRules?: CustomRule[] };
    return current.approvedRules ?? [];
  } catch {
    window.localStorage.removeItem(LEARNING_STORAGE_KEY);
    return [];
  }
}

export default function EvalDashboard() {
  const [summary, setSummary] = useState<EvaluationSummary>(EMPTY_SUMMARY);
  const [running, setRunning] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState("");
  const [profileId, setProfileId] = useState<SalesProfileId | "all">("all");

  const failedIds = useMemo(
    () => summary.results.filter((result) => !result.passed).map((result) => result.id),
    [summary.results]
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(EVAL_STORAGE_KEY);
      if (!saved) {
        setHydrated(true);
        return;
      }

      const parsed = JSON.parse(saved) as Partial<PersistedEvalState>;
      if (parsed.summary) setSummary(parsed.summary);
      if (parsed.profileId) setProfileId(parsed.profileId);
    } catch {
      window.localStorage.removeItem(EVAL_STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const state: PersistedEvalState = { summary, profileId };
    window.localStorage.setItem(EVAL_STORAGE_KEY, JSON.stringify(state));
  }, [summary, profileId, hydrated]);

  async function runTests(ids?: string[]) {
    setRunning(true);
    setError("");

    try {
      const response = await fetch("/api/eval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, profileId, customRules: readApprovedRules() }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Evaluation failed");
      }

      setSummary(data);
      persistLearningSuggestions(data.suggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setRunning(false);
    }
  }

  function resetResults() {
    setSummary(EMPTY_SUMMARY);
    setError("");
    window.localStorage.removeItem(EVAL_STORAGE_KEY);
  }

  return (
    <div className="eval-page">
      <header className="eval-header">
        <div>
          <p className="eyebrow">CONTROL &gt; GENERATION</p>
          <h1>AI Sales Qualifier - Behavior Testing Dashboard</h1>
          <p>This dashboard tests decision behavior, not chatbot style.</p>
        </div>
        <div className="eval-actions">
          <select
            className="toolbar-select"
            value={profileId}
            onChange={(event) => {
              setProfileId(event.target.value as SalesProfileId | "all");
              resetResults();
            }}
            disabled={running}
          >
            <option value="all">All profiles</option>
            {salesProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.label}
              </option>
            ))}
          </select>
          <button onClick={() => runTests()} disabled={running}>
            {running ? "Running..." : "Run all tests"}
          </button>
          <button onClick={() => runTests(failedIds)} disabled={running || failedIds.length === 0}>
            Run failed only
          </button>
          <button onClick={resetResults} disabled={running || summary.results.length === 0}>
            Reset results
          </button>
        </div>
      </header>

      <MetricsPanel
        total={summary.total}
        passed={summary.passed}
        failed={summary.failed}
        accuracy={summary.accuracy}
        promptVersion={summary.promptVersion}
        averageLatencyMs={summary.averageLatencyMs}
      />

      {error && <div className="eval-error">{error}</div>}

      {summary.suggestions && summary.suggestions.length > 0 && (
        <div className="learning-callout">
          <span>{summary.suggestions.length} behavior improvement suggestion(s) generated.</span>
          <Link href="/learning">Open learning console</Link>
        </div>
      )}

      <section className="results-list" aria-label="Evaluation results">
        {summary.results.length === 0 ? (
          <div className="empty-results">
            Run the suite to inspect expected vs actual decision behavior.
          </div>
        ) : (
          summary.results.map((result) => <TestCaseCard key={result.id} result={result} />)
        )}
      </section>
    </div>
  );
}
