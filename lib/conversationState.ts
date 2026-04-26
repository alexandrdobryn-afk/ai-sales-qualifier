import type { ExtractedSignals } from "@/lib/parser";
import type { SalesProfile } from "@/lib/profiles";

export type UserIntent =
  | "GREETING"
  | "ASKING_ADVICE"
  | "ANSWERING_QUESTION"
  | "PRICE_QUESTION"
  | "LOW_INTENT_RESEARCH"
  | "BUDGET_NOT_APPROVED"
  | "FRUSTRATED"
  | "READY_TO_BUY"
  | "OTHER";

export type NextAction =
  | "OPEN_DISCOVERY"
  | "ASK_GOAL"
  | "ASK_PAIN"
  | "ASK_MANAGER_CONTROL_DETAIL"
  | "ASK_VOLUME"
  | "ASK_CURRENT_PROCESS"
  | "ASK_AUTHORITY"
  | "ASK_BUDGET"
  | "ASK_TIMELINE"
  | "ASK_SERVICE_TYPE"
  | "ASK_URGENCY"
  | "ASK_PROJECT_SCOPE"
  | "ASK_LEGAL_DETAILS"
  | "HANDLE_PRICE_SHOPPING"
  | "HANDLE_REPEATED_CONTEXT"
  | "QUALIFIED_HANDOFF";

export interface QualificationState extends ExtractedSignals {
  pain: string | null;
  goal: string | null;
  currentProcess: string | null;
  role: string | null;
  authority: boolean | null;
  volume: string | null;
  urgency: string | null;
  objections: string[];
  askedQuestions: NextAction[];
  lastQuestion: NextAction | null;
  userIntent: UserIntent | null;
}

export const EMPTY_QUALIFICATION_STATE: QualificationState = {
  need: null,
  budget: null,
  timeline: null,
  pain: null,
  goal: null,
  currentProcess: null,
  role: null,
  authority: null,
  volume: null,
  urgency: null,
  objections: [],
  askedQuestions: [],
  lastQuestion: null,
  userIntent: null,
};

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => text.includes(phrase));
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function normalizeList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeAskedQuestions(value: unknown): NextAction[] {
  return Array.isArray(value)
    ? value.filter((item): item is NextAction => typeof item === "string")
    : [];
}

export function normalizeQualificationState(
  state?: Partial<QualificationState>
): QualificationState {
  return {
    need: typeof state?.need === "boolean" ? state.need : null,
    budget: typeof state?.budget === "boolean" ? state.budget : null,
    timeline: typeof state?.timeline === "boolean" ? state.timeline : null,
    pain: typeof state?.pain === "string" ? state.pain : null,
    goal: typeof state?.goal === "string" ? state.goal : null,
    currentProcess: typeof state?.currentProcess === "string" ? state.currentProcess : null,
    role: typeof state?.role === "string" ? state.role : null,
    authority: typeof state?.authority === "boolean" ? state.authority : null,
    volume: typeof state?.volume === "string" ? state.volume : null,
    urgency: typeof state?.urgency === "string" ? state.urgency : null,
    objections: normalizeList(state?.objections),
    askedQuestions: normalizeAskedQuestions(state?.askedQuestions),
    lastQuestion:
      typeof state?.lastQuestion === "string" ? (state.lastQuestion as NextAction) : null,
    userIntent: typeof state?.userIntent === "string" ? (state.userIntent as UserIntent) : null,
  };
}

export function mergeExtractedSignals(
  current: QualificationState,
  extracted: ExtractedSignals
): QualificationState {
  return {
    ...current,
    need: extracted.need !== null ? extracted.need : current.need,
    budget: extracted.budget !== null ? extracted.budget : current.budget,
    timeline: extracted.timeline !== null ? extracted.timeline : current.timeline,
  };
}

export function classifyUserIntent(message: string): UserIntent {
  const text = normalizeText(message);
  const compactText = text.replace(/[^\p{L}\p{N}]+/gu, "");

  if (/^(здравствуйте|здравствуй|добрый день|доброе утро|добрый вечер|привет|hello|hi|hey)[!,. ]*$/.test(text)) {
    return "GREETING";
  }

  if (/я.*уже.*говорил/.test(text) || /я.*уже.*сказал/.test(text) || includesAny(text, ["я уже вам", "я же говорил"])) {
    return "FRUSTRATED";
  }

  if (
    includesAny(text, [
      "бюджета пока нет",
      "бюджет пока нет",
      "бюджет не выдел",
      "бюджеты не выдел",
      "бюджет не утверж",
      "денег нет",
      "нет бюджета",
    ])
  ) {
    return "BUDGET_NOT_APPROVED";
  }

  if (includesAny(text, ["сколько стоит", "стоимость", "цена", "прайс", "тариф"])) {
    return "PRICE_QUESTION";
  }

  if (
    includesAny(text, ["что посовет", "что лучше", "как лучше", "какие варианты", "что выбрать", "с чего начать"]) ||
    compactText.includes("посовет")
  ) {
    return "ASKING_ADVICE";
  }

  if (includesAny(text, ["просто смотрю", "просто сравниваю", "сравниваю", "изучаю", "изучаем", "интересуюсь"])) {
    return "LOW_INTENT_RESEARCH";
  }

  if (includesAny(text, ["срочно", "готов", "нужно внедрить", "хочу записаться", "готов оплатить", "бюджет есть"])) {
    return "READY_TO_BUY";
  }

  return "ANSWERING_QUESTION";
}

function detectPain(text: string, profile: SalesProfile): string | null {
  if (profile.id === "saas") {
    if (includesAny(text, ["контроль менеджеров", "контролировать менеджеров", "менеджеров"])) {
      return "manager_control";
    }
    if (includesAny(text, ["качество лидов", "плохие лиды", "некачественные лиды"])) {
      return "lead_quality";
    }
    if (includesAny(text, ["скорость обработки", "долго отвечают", "пропускаем заявки", "теряем заявки"])) {
      return "response_speed";
    }
  }

  if (profile.id === "clinic" && includesAny(text, ["болит", "боль", "консультация", "стоматолог", "терапевт"])) {
    return "medical_service";
  }

  if (profile.id === "repair" && includesAny(text, ["ремонт", "квартира", "кухня", "дом"])) {
    return "repair_project";
  }

  if (profile.id === "legal" && includesAny(text, ["спор", "договор", "юрист", "консультация", "документы"])) {
    return "legal_case";
  }

  return null;
}

function detectGoal(text: string, profile: SalesProfile): string | null {
  if (profile.id === "saas") {
    if (includesAny(text, ["автоматиз", "ai", "ии", "инструмент"])) return "evaluate_ai_sales_tools";
    if (includesAny(text, ["улучшить продажи", "рост продаж"])) return "improve_sales";
  }
  if (profile.id === "clinic" && includesAny(text, ["записаться", "попасть на прием"])) return "book_appointment";
  if (profile.id === "repair" && includesAny(text, ["начать", "сделать ремонт", "посчитать"])) return "estimate_project";
  if (profile.id === "legal" && includesAny(text, ["консультация", "помощь", "подключить юриста"])) return "get_consultation";
  return null;
}

function detectVolume(text: string): string | null {
  const match = text.match(/(\d+)\s*(менеджер|менеджеров|заявок|заявки|лидов|лида|диалогов|диалога)/i);
  return match ? match[0] : null;
}

function detectUrgency(text: string): string | null {
  if (includesAny(text, ["срочно", "сегодня", "завтра", "на этой неделе", "следующей неделе"])) {
    return "soon";
  }
  if (includesAny(text, ["через месяц", "следующем месяце", "в этом квартале"])) {
    return "planned";
  }
  if (includesAny(text, ["не знаю", "позже", "когда не знаем", "не понимаем срок"])) {
    return "unknown";
  }
  return null;
}

function detectObjections(text: string): string[] {
  const objections: string[] = [];

  if (classifyUserIntent(text) === "BUDGET_NOT_APPROVED") objections.push("budget_not_approved");
  if (includesAny(text, ["не знаем когда", "срок не знаем", "сроки не знаем", "позже", "возможно позже"])) {
    objections.push("timeline_unknown");
  }
  if (includesAny(text, ["просто смотрю", "просто сравниваю", "изучаю", "интересуюсь"])) {
    objections.push("research_only");
  }

  return objections;
}

export function updateDiscoveryState(
  message: string,
  state: QualificationState,
  profile: SalesProfile
): QualificationState {
  const text = normalizeText(message);
  const pain = detectPain(text, profile);
  const goal = detectGoal(text, profile);
  const volume = detectVolume(message);
  const urgency = detectUrgency(text);
  const userIntent = classifyUserIntent(message);
  const objections = unique([...state.objections, ...detectObjections(text)]);

  return {
    ...state,
    pain: pain ?? state.pain,
    goal: goal ?? state.goal,
    volume: volume ?? state.volume,
    urgency: urgency ?? state.urgency,
    objections,
    userIntent,
  };
}

export function rememberNextAction(
  state: QualificationState,
  nextAction: NextAction
): QualificationState {
  return {
    ...state,
    lastQuestion: nextAction,
    askedQuestions: unique([...state.askedQuestions, nextAction]) as NextAction[],
  };
}
