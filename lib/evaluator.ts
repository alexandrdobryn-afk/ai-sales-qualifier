import type { Decision, DecisionStatus, ExtractedSignals } from "@/lib/parser";
import type { NextAction, UserIntent } from "@/lib/conversationState";
import { qualifyLead } from "@/lib/qualify";
import { scoreResult } from "@/lib/scoring";
import type { ErrorType } from "@/lib/scoring";
import { testCases } from "@/lib/testCases";
import type { TestCase } from "@/lib/testCases";
import { storeRuleSuggestions } from "@/lib/customRules";
import type { CustomRule } from "@/lib/customRules";
import { generateRuleSuggestion } from "@/lib/learning";
import type { SalesProfileId } from "@/lib/profiles";

export const PROMPT_VERSION = "v1";

export interface EvaluationResult {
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

export interface EvaluationSummary {
  promptVersion: string;
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  averageLatencyMs: number;
  results: EvaluationResult[];
  failedCases: EvaluationResult[];
  suggestions: CustomRule[];
}

export interface RunEvaluationOptions {
  ids?: string[];
  profileId?: SalesProfileId | "all";
  customRules?: CustomRule[];
}

function selectCases(ids?: string[], profileId: SalesProfileId | "all" = "all"): TestCase[] {
  const profileCases =
    profileId === "all" ? testCases : testCases.filter((testCase) => testCase.profileId === profileId);

  if (!ids || ids.length === 0) return profileCases;
  const selected = new Set(ids);
  return profileCases.filter((testCase) => selected.has(testCase.id));
}

export async function runEvaluation(
  options: RunEvaluationOptions = {}
): Promise<EvaluationSummary> {
  const selectedCases = selectCases(options.ids, options.profileId);
  const results: EvaluationResult[] = [];

  for (const testCase of selectedCases) {
    const startedAt = Date.now();
    const result = await qualifyLead({
      message: testCase.input,
      profileId: testCase.profileId,
      customRules: options.customRules,
    });
    const latencyMs = Date.now() - startedAt;
    const actualStatus = result.decisionAfterOverride.status;
    const score = scoreResult(testCase.expectedStatus, actualStatus);
    const nextActionPassed = testCase.expectedNextAction === result.nextAction;
    const passed = score.passed && nextActionPassed;

    const evaluationResult: EvaluationResult = {
      id: testCase.id,
      profileId: testCase.profileId,
      input: testCase.input,
      description: testCase.description,
      expectedStatus: testCase.expectedStatus,
      actualStatus,
      expectedNextAction: testCase.expectedNextAction,
      actualNextAction: result.nextAction,
      userIntent: result.userIntent,
      passed,
      errorType: score.errorType ?? (nextActionPassed ? undefined : "WRONG_NEXT_ACTION"),
      reply: result.reply,
      extracted: result.extracted,
      decisionBeforeOverride: result.decisionBeforeOverride,
      decisionAfterOverride: result.decisionAfterOverride,
      reason: result.decisionAfterOverride.reason,
      latencyMs,
    };

    console.log(
      JSON.stringify({
        testCaseId: testCase.id,
        input: testCase.input,
        expectedStatus: testCase.expectedStatus,
        actualStatus,
        expectedNextAction: testCase.expectedNextAction,
        actualNextAction: result.nextAction,
        userIntent: result.userIntent,
        passed,
        extracted: result.extracted,
        decisionBeforeOverride: result.decisionBeforeOverride,
        decisionAfterOverride: result.decisionAfterOverride,
        latencyMs,
        timestamp: new Date().toISOString(),
      })
    );

    results.push(evaluationResult);
  }

  const passed = results.filter((result) => result.passed).length;
  const failed = results.length - passed;
  const failedCases = results.filter((result) => !result.passed);
  const suggestions = failedCases.map(generateRuleSuggestion);
  storeRuleSuggestions(suggestions);
  const averageLatencyMs = results.length
    ? Math.round(results.reduce((sum, result) => sum + result.latencyMs, 0) / results.length)
    : 0;

  return {
    promptVersion: PROMPT_VERSION,
    total: results.length,
    passed,
    failed,
    accuracy: results.length ? Math.round((passed / results.length) * 100) : 0,
    averageLatencyMs,
    results,
    failedCases,
    suggestions,
  };
}
