import { NextRequest, NextResponse } from "next/server";
import { getApprovedRules, getRuleSuggestions, storeRuleSuggestions } from "@/lib/customRules";
import { generateRuleSuggestion } from "@/lib/learning";
import type { EvaluationResult } from "@/lib/evaluator";
import type { NextAction, UserIntent } from "@/lib/conversationState";
import type { Decision, DecisionStatus, ExtractedSignals } from "@/lib/parser";
import { scoreResult } from "@/lib/scoring";
import { DEFAULT_PROFILE_ID } from "@/lib/profiles";
import type { SalesProfileId } from "@/lib/profiles";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

interface FeedbackBody {
  input?: string;
  reply?: string;
  expectedStatus?: DecisionStatus;
  actualStatus?: DecisionStatus;
  extracted?: ExtractedSignals;
  profileId?: SalesProfileId;
  nextAction?: NextAction;
  userIntent?: UserIntent | null;
  decisionBeforeOverride?: Decision;
  decisionAfterOverride?: Decision;
}

const VALID_STATUSES: DecisionStatus[] = ["QUALIFIED", "NOT_QUALIFIED", "UNCLEAR"];

function isDecisionStatus(value: unknown): value is DecisionStatus {
  return typeof value === "string" && VALID_STATUSES.includes(value as DecisionStatus);
}

function normalizeExtracted(extracted?: Partial<ExtractedSignals>): ExtractedSignals {
  return {
    need: typeof extracted?.need === "boolean" ? extracted.need : null,
    budget: typeof extracted?.budget === "boolean" ? extracted.budget : null,
    timeline: typeof extracted?.timeline === "boolean" ? extracted.timeline : null,
  };
}

function fallbackDecision(status: DecisionStatus, reason: string): Decision {
  return {
    status,
    reason,
    missing_fields: [],
  };
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, {
    keyPrefix: "learning-feedback",
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  if (rateLimit.limited) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  let body: FeedbackBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.input || typeof body.input !== "string") {
    return NextResponse.json({ error: "input is required" }, { status: 400 });
  }

  if (!isDecisionStatus(body.expectedStatus) || !isDecisionStatus(body.actualStatus)) {
    return NextResponse.json(
      { error: "expectedStatus and actualStatus are required" },
      { status: 400 }
    );
  }

  const score = scoreResult(body.expectedStatus, body.actualStatus);

  if (score.passed) {
    return NextResponse.json({
      suggestion: null,
      message: "Actual status already matches selected status.",
      suggestions: getRuleSuggestions(),
      approvedRules: getApprovedRules(),
    });
  }

  const id = `chat_feedback_${Date.now()}`;
  const result: EvaluationResult = {
    id,
    profileId: body.profileId ?? DEFAULT_PROFILE_ID,
    input: body.input,
    description: "Human feedback from chat.",
    expectedStatus: body.expectedStatus,
    actualStatus: body.actualStatus,
    expectedNextAction: body.nextAction ?? "OPEN_DISCOVERY",
    actualNextAction: body.nextAction ?? "OPEN_DISCOVERY",
    userIntent: body.userIntent ?? null,
    passed: false,
    errorType: score.errorType,
    reply: body.reply ?? "",
    extracted: normalizeExtracted(body.extracted),
    decisionBeforeOverride:
      body.decisionBeforeOverride ??
      fallbackDecision(body.actualStatus, "Decision reported from chat feedback."),
    decisionAfterOverride:
      body.decisionAfterOverride ??
      fallbackDecision(body.actualStatus, "Decision reported from chat feedback."),
    reason: "Human marked chat behavior as incorrect.",
    latencyMs: 0,
  };

  const suggestion = generateRuleSuggestion(result);
  storeRuleSuggestions([suggestion]);

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      source: "chat_feedback",
      input: body.input,
      expectedStatus: body.expectedStatus,
      actualStatus: body.actualStatus,
      suggestionId: suggestion.id,
      profileId: result.profileId,
    })
  );

  return NextResponse.json({
    suggestion,
    suggestions: getRuleSuggestions(),
    approvedRules: getApprovedRules(),
  });
}
