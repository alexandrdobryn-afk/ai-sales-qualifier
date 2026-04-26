import type { DecisionStatus } from "@/lib/parser";

export type ErrorType =
  | "FALSE_POSITIVE_QUALIFIED"
  | "FALSE_NEGATIVE_NOT_QUALIFIED"
  | "UNCLEAR_INSTEAD_OF_DECISION"
  | "WRONG_REJECTION"
  | "WRONG_NEXT_ACTION"
  | "UNKNOWN_ERROR";

export interface ScoreResult {
  passed: boolean;
  errorType?: ErrorType;
}

export function scoreResult(
  expectedStatus: DecisionStatus,
  actualStatus: DecisionStatus
): ScoreResult {
  if (expectedStatus === actualStatus) {
    return { passed: true };
  }

  if (actualStatus === "QUALIFIED" && expectedStatus !== "QUALIFIED") {
    return { passed: false, errorType: "FALSE_POSITIVE_QUALIFIED" };
  }

  if (actualStatus === "NOT_QUALIFIED" && expectedStatus === "QUALIFIED") {
    return { passed: false, errorType: "FALSE_NEGATIVE_NOT_QUALIFIED" };
  }

  if (actualStatus === "UNCLEAR" && expectedStatus !== "UNCLEAR") {
    return { passed: false, errorType: "UNCLEAR_INSTEAD_OF_DECISION" };
  }

  if (actualStatus === "NOT_QUALIFIED" && expectedStatus !== "NOT_QUALIFIED") {
    return { passed: false, errorType: "WRONG_REJECTION" };
  }

  return { passed: false, errorType: "UNKNOWN_ERROR" };
}
