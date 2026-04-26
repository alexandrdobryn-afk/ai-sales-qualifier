import { NextRequest, NextResponse } from "next/server";
import { EMPTY_STATE, qualifyLead } from "@/lib/qualify";
import type { Message, QualificationState } from "@/lib/qualify";
import type { CustomRule } from "@/lib/customRules";
import type { SalesProfileId } from "@/lib/profiles";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

interface RequestBody {
  message: string;
  history?: Message[];
  state?: QualificationState;
  profileId?: SalesProfileId;
  customRules?: CustomRule[];
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, {
    keyPrefix: "qualify",
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });

  if (rateLimit.limited) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  let body: RequestBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { message, history = [], state = EMPTY_STATE, profileId, customRules = [] } = body;

  if (!message || typeof message !== "string") {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  try {
    const result = await qualifyLead({ message, history, state, profileId, customRules });

    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        input: message,
        extracted: result.extracted,
        history_length: history.length,
        decision_before_override: result.decisionBeforeOverride,
        decision_after_override: result.decisionAfterOverride,
        state: result.state,
        userIntent: result.userIntent,
        nextAction: result.nextAction,
        profileId: result.profileId,
      })
    );

    return NextResponse.json({
      reply: result.reply,
      extracted: result.extracted,
      decision: result.decisionAfterOverride,
      decisionBeforeOverride: result.decisionBeforeOverride,
      decisionAfterOverride: result.decisionAfterOverride,
      state: result.state,
      userIntent: result.userIntent,
      nextAction: result.nextAction,
      profileId: result.profileId,
    });
  } catch (err) {
    console.error("[api/qualify] Gemini call failed:", err);
    return NextResponse.json(
      {
        reply: "Something went wrong. Please try again.",
        extracted: EMPTY_STATE,
        decision: {
          status: "UNCLEAR",
          reason: "Internal error",
          missing_fields: [],
        },
        state,
      },
      { status: 500 }
    );
  }
}
