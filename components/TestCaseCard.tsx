"use client";

import type { Decision, DecisionStatus, ExtractedSignals } from "@/lib/parser";
import type { NextAction, UserIntent } from "@/lib/conversationState";
import type { ErrorType } from "@/lib/scoring";
import type { SalesProfileId } from "@/lib/profiles";

export interface TestCaseResult {
  id: string;
  profileId: SalesProfileId;
  input: string;
  description: string;
  expectedStatus: DecisionStatus;
  actualStatus: DecisionStatus;
  expectedNextAction: NextAction;
  actualNextAction: NextAction;
  userIntent: UserIntent | null;
  passed: boolean;
  errorType?: ErrorType;
  reply: string;
  extracted: ExtractedSignals;
  decisionBeforeOverride: Decision;
  decisionAfterOverride: Decision;
  reason: string;
  latencyMs: number;
}

interface TestCaseCardProps {
  result: TestCaseResult;
}

function statusClass(status: DecisionStatus): string {
  if (status === "QUALIFIED") return "status-pass";
  if (status === "NOT_QUALIFIED") return "status-fail";
  return "status-unclear";
}

function JsonBlock({ value }: { value: unknown }) {
  return <pre className="json-block">{JSON.stringify(value, null, 2)}</pre>;
}

export default function TestCaseCard({ result }: TestCaseCardProps) {
  return (
    <article className={`test-card ${result.passed ? "passed" : "failed"}`}>
      <div className="test-card-top">
        <div>
          <div className="test-id">{result.id}</div>
          <div className="test-profile">{result.profileId}</div>
          <h2>{result.description}</h2>
        </div>
        <span className={`result-pill ${result.passed ? "passed" : "failed"}`}>
          {result.passed ? "PASSED" : "FAILED"}
        </span>
      </div>

      <div className="test-input">{result.input}</div>

      <div className="status-row">
        <div>
          <span>Expected</span>
          <strong className={statusClass(result.expectedStatus)}>{result.expectedStatus}</strong>
        </div>
        <div>
          <span>Actual</span>
          <strong className={statusClass(result.actualStatus)}>{result.actualStatus}</strong>
        </div>
        <div>
          <span>Latency</span>
          <strong>{result.latencyMs}ms</strong>
        </div>
      </div>

      <div className="status-row">
        <div>
          <span>Expected next action</span>
          <strong>{result.expectedNextAction}</strong>
        </div>
        <div>
          <span>Actual next action</span>
          <strong>{result.actualNextAction}</strong>
        </div>
        <div>
          <span>User intent</span>
          <strong>{result.userIntent ?? "UNKNOWN"}</strong>
        </div>
      </div>

      {!result.passed && result.errorType && (
        <div className="error-type">Error type: {result.errorType}</div>
      )}

      <div className="detail-grid">
        <section>
          <h3>Reply</h3>
          <p>{result.reply}</p>
        </section>
        <section>
          <h3>Reason</h3>
          <p>{result.reason}</p>
        </section>
        <section>
          <h3>Extracted data</h3>
          <JsonBlock value={result.extracted} />
        </section>
        <section>
          <h3>Decision before override</h3>
          <JsonBlock value={result.decisionBeforeOverride} />
        </section>
        <section>
          <h3>Decision after override</h3>
          <JsonBlock value={result.decisionAfterOverride} />
        </section>
      </div>
    </article>
  );
}
