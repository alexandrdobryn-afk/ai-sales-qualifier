import { getGeminiModel } from "@/lib/gemini";
import type { CustomRule } from "@/lib/customRules";
import {
  EMPTY_QUALIFICATION_STATE,
  mergeExtractedSignals,
  normalizeQualificationState,
  rememberNextAction,
  updateDiscoveryState,
} from "@/lib/conversationState";
import type { NextAction, QualificationState, UserIntent } from "@/lib/conversationState";
import { applyCustomRules, enforceRules, validateDecision } from "@/lib/decision";
import { buildDialogueTurn } from "@/lib/dialoguePolicy";
import { fallbackExtractSignals } from "@/lib/fallbackExtraction";
import type { Decision, ExtractedSignals, LLMOutput } from "@/lib/parser";
import { safeParseLLM } from "@/lib/parser";
import { DEFAULT_PROFILE_ID, getSalesProfile } from "@/lib/profiles";
import type { SalesProfile, SalesProfileId } from "@/lib/profiles";
import { SYSTEM_PROMPT } from "@/lib/systemPrompt";

export type { QualificationState } from "@/lib/conversationState";

const MAX_RETRIES = 2;
const MAX_REPLY_SENTENCES = 2;

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface QualifyLeadInput {
  message: string;
  history?: Message[];
  state?: Partial<QualificationState>;
  profileId?: SalesProfileId;
  customRules?: CustomRule[];
}

export interface QualifyLeadResult {
  reply: string;
  extracted: ExtractedSignals;
  decision: Decision;
  decisionBeforeOverride: Decision;
  decisionAfterOverride: Decision;
  state: QualificationState;
  profileId: SalesProfileId;
  nextAction: NextAction;
  userIntent: UserIntent | null;
}

export const EMPTY_STATE: QualificationState = EMPTY_QUALIFICATION_STATE;

function formatSignal(value: boolean | null): string {
  if (value === true) return "true";
  if (value === false) return "false";
  return "unknown";
}

export const normalizeState = normalizeQualificationState;

function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => text.includes(phrase));
}

function applyProfileSignalRules(
  message: string,
  profile: SalesProfile,
  extracted: ExtractedSignals
): ExtractedSignals {
  const text = message.toLowerCase();

  if (profile.id === "clinic") {
    if (
      includesAny(text, ["просто сравниваю клиники", "сравниваю клиники", "пока просто сравниваю"]) ||
      includesAny(text, ["маркетинг", "маркетингу", "реклама для клиники", "продвижение клиники"])
    ) {
      return { ...extracted, need: false };
    }
  }

  if (profile.id === "legal") {
    const hasLegalConsultation = includesAny(text, ["консультация юриста", "нужен юрист", "юридическая консультация"]);
    const hasUrgency = includesAny(text, ["сроч", "сегодня", "завтра"]);
    const hasDocuments = includesAny(text, ["документы есть", "договор", "документы"]);
    const readyToPay = includesAny(text, ["готов оплатить", "готовы оплатить", "оплатить консультацию"]);

    if (hasLegalConsultation && hasUrgency && (hasDocuments || readyToPay)) {
      return {
        need: true,
        budget: true,
        timeline: true,
      };
    }
  }

  if (profile.id === "repair") {
    if (includesAny(text, ["просто узнаю цены", "через год", "просто интересуюсь"])) {
      return { ...extracted, need: false };
    }
  }

  return extracted;
}

function limitReply(reply: string): string {
  const sentences = reply.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  if (!sentences || sentences.length <= MAX_REPLY_SENTENCES) return reply.trim();
  return sentences.slice(0, MAX_REPLY_SENTENCES).join("").trim();
}

function sanitizeReply(reply: string): string {
  return reply
    .replace(/^(great|thanks|thank you|understood|got it|okay|ok|we understand)[!,.]?\s+/i, "")
    .replace(/^(отлично|спасибо|понятно|понимаю|хорошо|мы понимаем|мы видим)[!,.]?\s+/i, "")
    .replace(/мы готовы (начать|помочь|предложить)[^.!?]*[.!?]?/gi, "")
    .replace(/мы можем помочь[^.!?]*[.!?]?/gi, "")
    .replace(/we (can help|are ready)[^.!?]*[.!?]?/gi, "")
    .replace(/дайте знать[^.!?]*[.!?]?/gi, "")
    .replace(/сообщите[^.!?]*[.!?]?/gi, "")
    .replace(/\b(пожалуйста|please)[\s,.!?]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function finalizeReply(reply: string): string {
  return limitReply(sanitizeReply(reply));
}

function formatMissingFields(fields: string[], russian: boolean): string {
  const labels: Record<string, string> = russian
    ? { need: "потребность", budget: "бюджет", timeline: "срок" }
    : { need: "need", budget: "budget", timeline: "timeline" };

  return fields.map((field) => labels[field] ?? field).join(russian ? ", " : ", ");
}

function buildControlledReason(decision: Decision): string {
  if (decision.status === "QUALIFIED") {
    return "Need, budget, and timeline are confirmed.";
  }

  if (decision.status === "NOT_QUALIFIED") {
    return "No confirmed business need.";
  }

  if (decision.missing_fields.length === 0) {
    return "Additional qualification details are required.";
  }

  return `Missing qualification fields: ${formatMissingFields(decision.missing_fields, false)}.`;
}

function buildPrompt(
  history: Message[],
  userMessage: string,
  state: QualificationState,
  profile: SalesProfile
): string {
  const historyText = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  return [
    SYSTEM_PROMPT,
    "",
    "Business profile:",
    `- profile: ${profile.label}`,
    `- description: ${profile.description}`,
    `- required fields: ${profile.requiredFields.join(", ")}`,
    `- disqualifiers: ${profile.disqualifiers.join(", ")}`,
    "",
    "Known information:",
    `- need: ${formatSignal(state.need)}`,
    `- budget: ${formatSignal(state.budget)}`,
    `- timeline: ${formatSignal(state.timeline)}`,
    `- pain: ${state.pain ?? "unknown"}`,
    `- goal: ${state.goal ?? "unknown"}`,
    `- volume: ${state.volume ?? "unknown"}`,
    `- urgency: ${state.urgency ?? "unknown"}`,
    `- objections: ${state.objections.length ? state.objections.join(", ") : "none"}`,
    `- last question/action: ${state.lastQuestion ?? "none"}`,
    `- user intent: ${state.userIntent ?? "unknown"}`,
    "",
    historyText ? `Conversation so far:\n${historyText}` : "This is the start of the conversation.",
    "",
    `User: ${userMessage}`,
    "",
    "Respond with valid JSON only:",
  ].join("\n");
}

async function callGeminiWithRetry(
  prompt: string,
  attempt = 0,
  previousRaw = ""
): Promise<LLMOutput> {
  const retryNote =
    attempt > 0
      ? [
          "",
          "Your previous response was invalid JSON.",
          "Fix it.",
          "Return ONLY valid JSON, with no explanation.",
          "",
          "Previous invalid output:",
          previousRaw,
        ].join("\n")
      : "";

  const result = await getGeminiModel().generateContent(prompt + retryNote);
  const rawText = result.response.text();

  console.log(`[gemini] attempt=${attempt} raw_length=${rawText.length}`);

  const parsed = safeParseLLM(rawText);
  const isFallback = parsed.decision.reason === "Could not parse model response";

  if (isFallback && attempt < MAX_RETRIES) {
    console.warn(`[retry] Attempt ${attempt + 1} - bad JSON from model`);
    return callGeminiWithRetry(prompt, attempt + 1, rawText);
  }

  return parsed;
}

export async function qualifyLead({
  message,
  history = [],
  state,
  profileId = DEFAULT_PROFILE_ID,
  customRules = [],
}: QualifyLeadInput): Promise<QualifyLeadResult> {
  const profile = getSalesProfile(profileId);
  const normalizedState = normalizeState(state ?? EMPTY_STATE);
  const prompt = buildPrompt(history, message, normalizedState, profile);
  const parsed = await callGeminiWithRetry(prompt);
  const parseFailed = parsed.decision.reason === "Could not parse model response";
  const extracted = applyProfileSignalRules(
    message,
    profile,
    parseFailed ? fallbackExtractSignals(message) : parsed.extracted
  );
  const stateAfterExtraction = mergeExtractedSignals(normalizedState, extracted);
  const stateAfterDiscovery = updateDiscoveryState(message, stateAfterExtraction, profile);
  const decisionBeforeOverride = validateDecision(parsed.decision);
  const decisionForRules = parseFailed
    ? {
        status: "UNCLEAR" as const,
        reason: "Fallback extraction used after invalid model JSON.",
        missing_fields: [],
      }
    : decisionBeforeOverride;
  const enforcedDecision = applyCustomRules(
    message,
    stateAfterDiscovery,
    enforceRules(stateAfterDiscovery, decisionForRules),
    customRules
  );
  const decisionAfterOverride = {
    ...enforcedDecision,
    reason: buildControlledReason(enforcedDecision),
  };

  const dialogueTurn = buildDialogueTurn({
    userMessage: message,
    decision: decisionAfterOverride,
    extracted,
    stateBefore: normalizedState,
    stateAfter: stateAfterDiscovery,
    profile,
    history,
  });
  const finalState = rememberNextAction(stateAfterDiscovery, dialogueTurn.nextAction);

  return {
    reply: finalizeReply(dialogueTurn.reply),
    extracted,
    decision: decisionAfterOverride,
    decisionBeforeOverride,
    decisionAfterOverride,
    state: finalState,
    profileId: profile.id,
    nextAction: dialogueTurn.nextAction,
    userIntent: finalState.userIntent,
  };
}
