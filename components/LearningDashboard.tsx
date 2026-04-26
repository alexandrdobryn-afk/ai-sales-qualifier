"use client";

import { useEffect, useState } from "react";
import type { CustomRule } from "@/lib/customRules";

interface LearningState {
  suggestions: CustomRule[];
  approvedRules: CustomRule[];
}

const EMPTY_STATE: LearningState = {
  suggestions: [],
  approvedRules: [],
};

const LEARNING_STORAGE_KEY = "ai-sales-qualifier:learning-state:v1";

function mergeLearningState(apiState: LearningState, localState: LearningState): LearningState {
  const suggestions = new Map([
    ...localState.suggestions.map((rule) => [rule.id, rule] as const),
    ...apiState.suggestions.map((rule) => [rule.id, rule] as const),
  ]);
  const approvedRules = new Map([
    ...localState.approvedRules.map((rule) => [rule.id, rule] as const),
    ...apiState.approvedRules.map((rule) => [rule.id, rule] as const),
  ]);

  return {
    suggestions: Array.from(suggestions.values()).filter((rule) => !approvedRules.has(rule.id)),
    approvedRules: Array.from(approvedRules.values()),
  };
}

export default function LearningDashboard() {
  const [state, setState] = useState<LearningState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function readLocalState(): LearningState {
    try {
      const saved = window.localStorage.getItem(LEARNING_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as LearningState) : EMPTY_STATE;
    } catch {
      window.localStorage.removeItem(LEARNING_STORAGE_KEY);
      return EMPTY_STATE;
    }
  }

  function persistState(nextState: LearningState) {
    setState(nextState);
    window.localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(nextState));
  }

  async function loadRules() {
    setLoading(true);
    setError("");
    const localState = readLocalState();
    setState(localState);

    try {
      const response = await fetch("/api/learning");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load learning data");
      persistState(mergeLearningState(data, localState));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load learning data");
    } finally {
      setLoading(false);
    }
  }

  async function updateRule(action: "approve" | "reject", rule: CustomRule) {
    setError("");

    try {
      const response = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id: rule.id, rule }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update rule");
      persistState(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update rule");
    }
  }

  useEffect(() => {
    loadRules();
  }, []);

  return (
    <div className="learning-page">
      <header className="eval-header">
        <div>
          <p className="eyebrow">CONTROL &gt; LEARNING</p>
          <h1>Behavior Learning Console</h1>
          <p>
            System suggests behavior improvements based on failed tests and chat feedback. You
            control which rules are applied.
          </p>
        </div>
        <div className="eval-actions">
          <button onClick={loadRules} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </header>

      {error && <div className="eval-error">{error}</div>}

      <section className="learning-section">
        <div className="section-title-row">
          <h2>Suggested Rules</h2>
          <span>{state.suggestions.length}</span>
        </div>

        {state.suggestions.length === 0 ? (
          <div className="empty-results">
            Run /eval or mark a chat answer as wrong. Suggestions will appear here.
          </div>
        ) : (
          <div className="rule-list">
            {state.suggestions.map((rule) => (
              <article key={rule.id} className="rule-card">
                <div>
                  <div className="test-id">{rule.id}</div>
                  <h3>{rule.condition}</h3>
                </div>
                <div className="rule-meta">
                  <span>Action: {rule.action}</span>
                  <span>Confidence: {Math.round(rule.confidence * 100)}%</span>
                  <span>Source: {rule.source}</span>
                  {rule.fromTestCase && <span>From: {rule.fromTestCase}</span>}
                </div>
                <div className="rule-actions">
                  <button onClick={() => updateRule("approve", rule)}>Approve</button>
                  <button onClick={() => updateRule("reject", rule)}>Reject</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="learning-section">
        <div className="section-title-row">
          <h2>Approved Rules</h2>
          <span>{state.approvedRules.length}</span>
        </div>

        {state.approvedRules.length === 0 ? (
          <div className="empty-results">
            Approved rules will appear here and will be used by the decision pipeline.
          </div>
        ) : (
          <div className="rule-list">
            {state.approvedRules.map((rule) => (
              <article key={rule.id} className="rule-card approved">
                <div>
                  <div className="test-id">{rule.id}</div>
                  <h3>{rule.condition}</h3>
                </div>
                <div className="rule-meta">
                  <span>Action: {rule.action}</span>
                  <span>Confidence: {Math.round(rule.confidence * 100)}%</span>
                  <span>Approved: yes</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
