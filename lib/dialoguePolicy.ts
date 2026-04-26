import type { Decision, ExtractedSignals } from "@/lib/parser";
import type { SalesProfile } from "@/lib/profiles";
import type { Message } from "@/lib/qualify";
import type { NextAction, QualificationState } from "@/lib/conversationState";

interface DialogueContext {
  userMessage: string;
  decision: Decision;
  extracted: ExtractedSignals;
  stateBefore: QualificationState;
  stateAfter: QualificationState;
  profile: SalesProfile;
  history: Message[];
}

export interface DialogueTurn {
  reply: string;
  nextAction: NextAction;
}

function turn(reply: string, nextAction: NextAction): DialogueTurn {
  return { reply, nextAction };
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => text.includes(phrase));
}

function hasAsked(state: QualificationState, action: NextAction): boolean {
  return state.askedQuestions.includes(action) || state.lastQuestion === action;
}

function isGreetingOnly(message: string): boolean {
  const text = normalize(message).replace(/[!,.?]/g, " ").replace(/\s+/g, " ").trim();

  return /^(здравствуйте|здравствуй|добрый день|доброе утро|добрый вечер|привет|hello|hi|hey)$/.test(
    text
  );
}

function hasBudgetUnavailable(text: string): boolean {
  return includesAny(text, [
    "бюджет пока нет",
    "бюджета пока нет",
    "бюджет пока не",
    "бюджеты не выделили",
    "бюджет не выделили",
    "бюджет не утверждался",
    "бюджет не утвержден",
    "денег нет",
    "нет бюджета",
  ]);
}

function hasTimelineUnknown(text: string): boolean {
  return includesAny(text, [
    "не знаю времени",
    "срок не знаем",
    "сроки не знаем",
    "не знаем когда",
    "когда запускаться не знаем",
    "возможно позже",
    "позже вернемся",
  ]);
}

function isPriceQuestion(text: string): boolean {
  return includesAny(text, ["сколько стоит", "цена", "стоимость", "прайс", "тариф"]);
}

function isResearchOnly(text: string): boolean {
  return includesAny(text, [
    "просто смотрю",
    "просто сравниваю",
    "сравниваю",
    "изучаю",
    "изучаем",
    "интересуюсь",
    "пока смотрю",
  ]);
}

function buildGreetingReply(profile: SalesProfile): DialogueTurn {
  if (profile.id === "repair") {
    return turn(
      "Добрый день. Расскажите, какой ремонт планируете: объект, площадь и город.",
      "ASK_PROJECT_SCOPE"
    );
  }

  if (profile.id === "clinic") {
    return turn("Добрый день. Какая консультация или услуга вас интересует?", "ASK_SERVICE_TYPE");
  }

  if (profile.id === "legal") {
    return turn("Добрый день. Опишите юридический вопрос и какие документы уже есть.", "ASK_LEGAL_DETAILS");
  }

  return turn("Добрый день. Расскажите, какую задачу в продажах хотите решить.", "ASK_GOAL");
}

function buildSaasReply(context: DialogueContext, text: string): DialogueTurn {
  const { decision, extracted, stateAfter } = context;
  const intent = stateAfter.userIntent;

  if (intent === "FRUSTRATED") {
    return turn(
      "Вы правы, бюджет уже не утвержден. Тогда бюджет пока не трогаем: сколько менеджеров в отделе и что именно хотите контролировать?",
      "HANDLE_REPEATED_CONTEXT"
    );
  }

  if (intent === "ASKING_ADVICE") {
    return turn(
      "Если выбираете с нуля, начните с самого дорогого сбоя в продажах: потерянные заявки, слабый контроль менеджеров или качество лидов. Что из этого сейчас болит сильнее?",
      "ASK_PAIN"
    );
  }

  if (stateAfter.pain === "manager_control" && !hasAsked(stateAfter, "ASK_MANAGER_CONTROL_DETAIL")) {
    return turn(
      "Тогда уточню: что именно хотите контролировать - скорость ответа, выполнение скриптов, качество диалогов или результат по сделкам?",
      "ASK_MANAGER_CONTROL_DETAIL"
    );
  }

  if ((intent === "LOW_INTENT_RESEARCH" || isResearchOnly(text)) && extracted.need !== true) {
    return turn(
      "Можно начать без выбора инструмента. Что сейчас интереснее проверить: лидогенерацию, обработку заявок или контроль работы менеджеров?",
      "ASK_GOAL"
    );
  }

  if (
    (hasBudgetUnavailable(text) || stateAfter.budget === false || stateAfter.objections.includes("budget_not_approved")) &&
    (stateAfter.need === true || Boolean(stateAfter.pain))
  ) {
    if (stateAfter.volume || hasAsked(stateAfter, "ASK_VOLUME")) {
      if (hasAsked(stateAfter, "ASK_CURRENT_PROCESS")) {
        return turn(
          "Тогда следующий шаг - критерий пользы. Что для вас будет хорошим результатом: быстрее отвечать на заявки, видеть качество диалогов или понимать вклад каждого менеджера?",
          "ASK_AUTHORITY"
        );
      }

      return turn(
        "Бюджет пока не трогаем. Давайте поймем пользу: как сейчас контролируете обработку заявок - CRM, отчеты, записи звонков или вручную?",
        "ASK_CURRENT_PROCESS"
      );
    }

    return turn(
      "Бюджет пока не трогаем. Чтобы понять ценность, скажите: сколько менеджеров в отделе и где сейчас сложнее всего контролировать работу?",
      "ASK_VOLUME"
    );
  }

  if (hasTimelineUnknown(text) && stateAfter.need === true) {
    return turn(
      "Со сроками можно определиться позже. Сначала важно понять масштаб: сколько заявок или диалогов проходит через отдел продаж в месяц?",
      "ASK_VOLUME"
    );
  }

  if (decision.status === "QUALIFIED") {
    return turn(
      "По вводным это похоже на рабочий кейс. Сколько лидов в месяц обрабатывает команда и кто принимает решение по внедрению?",
      "ASK_AUTHORITY"
    );
  }

  if (stateAfter.need === true && !hasAsked(stateAfter, "ASK_VOLUME")) {
    return turn(
      "Задача понятна. Чтобы оценить масштаб, сколько менеджеров и входящих заявок сейчас в отделе продаж?",
      "ASK_VOLUME"
    );
  }

  if (stateAfter.volume && !hasAsked(stateAfter, "ASK_CURRENT_PROCESS")) {
    return turn(
      "Масштаб понятен. Как сейчас контролируете обработку заявок: CRM, отчеты руководителю, прослушка звонков или вручную?",
      "ASK_CURRENT_PROCESS"
    );
  }

  return turn(
    "Расскажите, где сейчас больше всего проседает продажа: скорость ответа, качество обработки лидов или контроль менеджеров?",
    "ASK_PAIN"
  );
}

function buildClinicReply(context: DialogueContext, text: string): DialogueTurn {
  const { decision, extracted, stateAfter } = context;

  if (isPriceQuestion(text) && isResearchOnly(text)) {
    return turn(
      "Стоимость зависит от специалиста и формата приема. Какую консультацию сравниваете: стоматолог, терапевт, диагностика или другой специалист?",
      "HANDLE_PRICE_SHOPPING"
    );
  }

  if (isPriceQuestion(text)) {
    return turn("Чтобы сориентировать по цене, нужно понять услугу. К какому специалисту хотите попасть?", "ASK_SERVICE_TYPE");
  }

  if (includesAny(text, ["маркетинг", "реклама", "продвижение"])) {
    return turn(
      "Это больше похоже на запрос по маркетингу для клиники. Если нужна медицинская запись, напишите услугу или специалиста.",
      "ASK_SERVICE_TYPE"
    );
  }

  if (decision.status === "QUALIFIED") {
    return turn("Можно перейти к записи. Удобнее попасть на прием в будний день или на выходных?", "QUALIFIED_HANDOFF");
  }

  if (extracted.need === true || stateAfter.pain === "medical_service") {
    return turn(
      "По проблеме понятно. Насколько срочно хотите попасть на прием: сегодня, на этой неделе или можно позже?",
      "ASK_URGENCY"
    );
  }

  return turn("Какая консультация или услуга вас интересует?", "ASK_SERVICE_TYPE");
}

function buildRepairReply(context: DialogueContext, text: string): DialogueTurn {
  const { decision, stateAfter } = context;

  if (isPriceQuestion(text) || isResearchOnly(text)) {
    return turn(
      "Цена ремонта сильно зависит от вводных. Подскажите площадь, город и тип ремонта: косметический или капитальный?",
      "ASK_PROJECT_SCOPE"
    );
  }

  if (hasBudgetUnavailable(text) || stateAfter.budget === false) {
    return turn(
      "Бюджет можно оценить позже. Сначала уточним объем: какая площадь, город и какие работы нужны?",
      "ASK_PROJECT_SCOPE"
    );
  }

  if (decision.status === "QUALIFIED") {
    return turn(
      "По вводным можно готовить расчет. Объект сейчас пустой или в нем живут во время ремонта?",
      "QUALIFIED_HANDOFF"
    );
  }

  return turn("Подскажите площадь, город, тип ремонта и когда хотите начинать работы.", "ASK_PROJECT_SCOPE");
}

function buildLegalReply(context: DialogueContext, text: string): DialogueTurn {
  const { decision, extracted, stateAfter } = context;

  if (isResearchOnly(text) || includesAny(text, ["для статьи", "законами"])) {
    return turn(
      "Если это исследование, консультация юриста может не понадобиться. Если есть реальная ситуация, опишите спор и регион.",
      "ASK_LEGAL_DETAILS"
    );
  }

  if (decision.status === "QUALIFIED") {
    return turn(
      "По вводным консультация уместна. В каком регионе вопрос и какой результат хотите получить?",
      "QUALIFIED_HANDOFF"
    );
  }

  if (extracted.need === true || stateAfter.pain === "legal_case") {
    return turn(
      "Суть вопроса понятна. Какие документы уже есть и насколько срочно нужно подключить юриста?",
      "ASK_LEGAL_DETAILS"
    );
  }

  return turn("Опишите юридическую ситуацию, регион и какие документы есть на руках.", "ASK_LEGAL_DETAILS");
}

export function buildDialogueTurn(context: DialogueContext): DialogueTurn {
  const text = normalize(context.userMessage);

  if (isGreetingOnly(context.userMessage)) {
    return buildGreetingReply(context.profile);
  }

  if (context.profile.id === "clinic") return buildClinicReply(context, text);
  if (context.profile.id === "repair") return buildRepairReply(context, text);
  if (context.profile.id === "legal") return buildLegalReply(context, text);

  return buildSaasReply(context, text);
}

export function buildDialogueReply(context: DialogueContext): string {
  return buildDialogueTurn(context).reply;
}
