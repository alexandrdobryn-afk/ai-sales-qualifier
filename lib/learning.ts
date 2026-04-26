import type { EvaluationResult } from "@/lib/evaluator";
import type { CustomRule } from "@/lib/customRules";

export interface FailureAnalysis {
  errorType: string;
  cause: string;
  suggestionHint: string;
}

function findPhrases(input: string): string[] {
  const lower = input.toLowerCase();
  const candidates = [
    "просто смотрю",
    "интересуюсь",
    "изучаем",
    "исследование",
    "не планируем",
    "бюджета пока нет",
    "нет бюджета",
    "денег на проект нет",
    "срочно",
    "следующей неделе",
    "следующем месяце",
    "в этом квартале",
  ];

  return candidates.filter((phrase) => lower.includes(phrase));
}

export function analyzeFailure(result: EvaluationResult): FailureAnalysis {
  if (result.expectedStatus === "NOT_QUALIFIED" && result.actualStatus === "UNCLEAR") {
    return {
      errorType: "LOW_INTENT_NOT_REJECTED",
      cause: "The system did not apply a strong enough low-intent rule.",
      suggestionHint: "Add a simple phrase rule that marks low-intent exploratory inputs as NOT_QUALIFIED.",
    };
  }

  if (result.expectedStatus === "QUALIFIED" && result.actualStatus === "NOT_QUALIFIED") {
    return {
      errorType: "OVER_REJECTION",
      cause: "The system rejected a lead even though qualification signals were expected.",
      suggestionHint: "Add a narrow rule for implementation-intent phrases with budget and timeline.",
    };
  }

  if (result.expectedStatus === "QUALIFIED" && result.actualStatus === "UNCLEAR") {
    return {
      errorType: "MISSED_QUALIFICATION",
      cause: "The system missed one or more qualification signals.",
      suggestionHint: "Add a phrase rule that recognizes confirmed need, budget, or timeline wording.",
    };
  }

  if (result.expectedStatus === "NOT_QUALIFIED" && result.actualStatus === "QUALIFIED") {
    return {
      errorType: "FALSE_POSITIVE_QUALIFIED",
      cause: "The system over-qualified a lead that should have been rejected.",
      suggestionHint: "Add a rejection rule for non-buyer or research-only language.",
    };
  }

  return {
    errorType: result.errorType ?? "UNKNOWN_BEHAVIOR_ERROR",
    cause: "The actual decision did not match the expected decision.",
    suggestionHint: "Add a narrow condition based on the failed input pattern.",
  };
}

export function generateRuleSuggestion(result: EvaluationResult): CustomRule {
  const analysis = analyzeFailure(result);
  const phrases = findPhrases(result.input);
  const fallbackPhrase = result.input.split(/[,.!?]/)[0]?.trim();
  const rulePhrases = phrases.length > 0 ? phrases : fallbackPhrase ? [fallbackPhrase] : [];

  return {
    id: `rule_auto_${result.id}`,
    condition:
      rulePhrases.length > 0
        ? `input contains: ${rulePhrases.join(" | ")}`
        : analysis.suggestionHint,
    action: result.expectedStatus,
    confidence: result.errorType === "UNKNOWN_ERROR" ? 0.55 : 0.7,
    source: "auto-generated",
    approved: false,
    fromTestCase: result.id,
    phrases: rulePhrases,
  };
}
