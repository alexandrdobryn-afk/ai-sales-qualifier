export type DecisionStatus = "QUALIFIED" | "NOT_QUALIFIED" | "UNCLEAR";

export type SignalValue = boolean | null;

export interface ExtractedSignals {
  need: SignalValue;
  budget: SignalValue;
  timeline: SignalValue;
}

export interface Decision {
  status: DecisionStatus;
  reason: string;
  missing_fields: string[];
}

export interface LLMOutput {
  reply: string;
  extracted: ExtractedSignals;
  decision: Decision;
}

const FALLBACK_OUTPUT: LLMOutput = {
  reply: "Could you tell me more about what you're looking to solve?",
  extracted: {
    need: null,
    budget: null,
    timeline: null,
  },
  decision: {
    status: "UNCLEAR",
    reason: "Could not parse model response",
    missing_fields: ["need", "budget", "timeline"],
  },
};

/**
 * Extracts JSON object candidates while respecting strings and nested braces.
 */
function extractJsonCandidates(text: string): string[] {
  const candidates: string[] = [];
  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === "\"") {
        inString = false;
      }
      continue;
    }

    if (char === "\"") {
      inString = true;
    } else if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        candidates.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }

  return candidates;
}

function stripMarkdownFences(raw: string): string {
  return raw
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
}

function normalizeSignal(value: unknown): SignalValue {
  return typeof value === "boolean" ? value : null;
}

function normalizeParsedOutput(parsed: unknown): LLMOutput {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Parsed response is not an object");
  }

  const candidate = parsed as Partial<LLMOutput>;

  if (typeof candidate.reply !== "string") throw new Error("Missing reply field");
  if (!candidate.decision || typeof candidate.decision !== "object") {
    throw new Error("Missing decision object");
  }

  const extracted = candidate.extracted && typeof candidate.extracted === "object"
    ? candidate.extracted
    : {};

  return {
    reply: candidate.reply,
    extracted: {
      need: normalizeSignal((extracted as Partial<LLMOutput["extracted"]>).need),
      budget: normalizeSignal((extracted as Partial<LLMOutput["extracted"]>).budget),
      timeline: normalizeSignal((extracted as Partial<LLMOutput["extracted"]>).timeline),
    },
    decision: candidate.decision as Decision,
  };
}

/**
 * Attempts to extract and parse the first valid JSON object from raw LLM output.
 * Handles markdown code fences, surrounding text, nested objects, and parse errors.
 */
export function safeParseLLM(raw: string): LLMOutput {
  try {
    const cleaned = stripMarkdownFences(raw);
    const candidates = extractJsonCandidates(cleaned);
    if (candidates.length === 0) throw new Error("No JSON object found in response");

    for (const candidate of candidates) {
      try {
        return normalizeParsedOutput(JSON.parse(candidate));
      } catch {
        // Try the next object candidate.
      }
    }

    throw new Error("No valid JSON object found in response");
  } catch (err) {
    console.warn("[parser] safeParseLLM failed:", err);
    return FALLBACK_OUTPUT;
  }
}
