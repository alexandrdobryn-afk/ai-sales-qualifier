import type { Decision, DecisionStatus, ExtractedSignals } from "./parser";
import type { CustomRule } from "@/lib/customRules";
import { getApprovedRules } from "@/lib/customRules";

const VALID_STATUSES: DecisionStatus[] = ["QUALIFIED", "NOT_QUALIFIED", "UNCLEAR"];
const SIGNAL_FIELDS: Array<keyof ExtractedSignals> = ["need", "budget", "timeline"];

/**
 * Validates and sanitizes the decision object from LLM output.
 * Prevents bad data from propagating to the client.
 */
export function validateDecision(raw: Partial<Decision>): Decision {
  const status: DecisionStatus = VALID_STATUSES.includes(raw.status as DecisionStatus)
    ? (raw.status as DecisionStatus)
    : "UNCLEAR";

  const reason =
    typeof raw.reason === "string" && raw.reason.trim().length > 0
      ? raw.reason.trim()
      : "Insufficient information to make a determination";

  const missing_fields = Array.isArray(raw.missing_fields)
    ? raw.missing_fields.filter((f) => SIGNAL_FIELDS.includes(f as keyof ExtractedSignals))
    : [];

  return { status, reason, missing_fields };
}

function getMissingFields(extracted: ExtractedSignals): string[] {
  return SIGNAL_FIELDS.filter((field) => extracted[field] !== true);
}

function buildRuleDecision(extracted: ExtractedSignals): Decision {
  if (extracted.need === false) {
    return {
      status: "NOT_QUALIFIED",
      reason: "No clear business need was confirmed.",
      missing_fields: [],
    };
  }

  if (extracted.need === true && extracted.budget === true && extracted.timeline === true) {
    return {
      status: "QUALIFIED",
      reason: "Need, budget, and timeline are confirmed.",
      missing_fields: [],
    };
  }

  return {
    status: "UNCLEAR",
    reason: "Required qualification signals are still missing.",
    missing_fields: getMissingFields(extracted),
  };
}

/**
 * Enforces deterministic qualification rules after the model proposes a decision.
 * LLM output is advisory; code is the source of truth.
 */
export function enforceRules(
  extracted: ExtractedSignals,
  decision: Partial<Decision>
): Decision {
  const modelDecision = validateDecision(decision);
  const ruleDecision = buildRuleDecision(extracted);

  if (modelDecision.status !== ruleDecision.status) {
    return ruleDecision;
  }

  return {
    ...modelDecision,
    missing_fields: ruleDecision.missing_fields,
  };
}

export function applyCustomRules(
  input: string,
  extracted: ExtractedSignals,
  decision: Decision,
  providedRules: CustomRule[] = []
): Decision {
  const lowerInput = input.toLowerCase();
  const rules = [
    ...getApprovedRules(),
    ...providedRules.filter((rule) => rule.approved),
  ];
  const matchingRule = rules.find((rule) => {
    if (!rule.phrases || rule.phrases.length === 0) return false;
    return rule.phrases.some((phrase) => lowerInput.includes(phrase.toLowerCase()));
  });

  if (!matchingRule) {
    return decision;
  }

  if (matchingRule.action === "NOT_QUALIFIED") {
    return {
      status: "NOT_QUALIFIED",
      reason: `Applied approved custom rule: ${matchingRule.id}.`,
      missing_fields: [],
    };
  }

  if (matchingRule.action === "UNCLEAR") {
    return {
      status: "UNCLEAR",
      reason: `Applied approved custom rule: ${matchingRule.id}.`,
      missing_fields: getMissingFields(extracted),
    };
  }

  if (
    matchingRule.action === "QUALIFIED" &&
    extracted.need === true &&
    extracted.budget === true &&
    extracted.timeline === true
  ) {
    return {
      status: "QUALIFIED",
      reason: `Applied approved custom rule: ${matchingRule.id}.`,
      missing_fields: [],
    };
  }

  return decision;
}
