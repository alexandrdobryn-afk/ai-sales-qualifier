import { NextRequest, NextResponse } from "next/server";
import {
  approveProvidedRule,
  approveRule,
  getApprovedRules,
  getRuleSuggestions,
  rejectRule,
} from "@/lib/customRules";
import type { CustomRule } from "@/lib/customRules";

interface LearningActionBody {
  action?: "approve" | "reject";
  id?: string;
  rule?: CustomRule;
}

export async function GET() {
  return NextResponse.json({
    suggestions: getRuleSuggestions(),
    approvedRules: getApprovedRules(),
  });
}

export async function POST(req: NextRequest) {
  let body: LearningActionBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.id || !body.action) {
    return NextResponse.json({ error: "action and id are required" }, { status: 400 });
  }

  if (body.action === "approve") {
    const approved = approveRule(body.id) ?? (body.rule ? approveProvidedRule(body.rule) : null);
    if (!approved) {
      return NextResponse.json({ error: "Suggestion not found" }, { status: 404 });
    }
  }

  if (body.action === "reject") {
    rejectRule(body.id);
  }

  return NextResponse.json({
    suggestions: getRuleSuggestions(),
    approvedRules: getApprovedRules(),
  });
}
