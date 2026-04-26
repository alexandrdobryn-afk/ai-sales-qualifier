import { NextRequest, NextResponse } from "next/server";
import { runEvaluation } from "@/lib/evaluator";
import type { CustomRule } from "@/lib/customRules";
import type { SalesProfileId } from "@/lib/profiles";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

interface EvalRequestBody {
  ids?: string[];
  profileId?: SalesProfileId | "all";
  customRules?: CustomRule[];
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, {
    keyPrefix: "eval",
    limit: 3,
    windowMs: 60 * 60 * 1000,
  });

  if (rateLimit.limited) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  let body: EvalRequestBody = {};

  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const summary = await runEvaluation({
      ids: body.ids,
      profileId: body.profileId,
      customRules: body.customRules,
    });
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[api/eval] Evaluation failed:", err);
    const detail = err instanceof Error ? err.message : "Unknown error";

    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "production"
            ? "Evaluation failed. Check GEMINI_API_KEY and server logs."
            : `Evaluation failed: ${detail}`,
      },
      { status: 500 }
    );
  }
}
