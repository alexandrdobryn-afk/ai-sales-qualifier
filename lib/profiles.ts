export type SalesProfileId = "saas" | "repair" | "clinic" | "legal";

export interface SalesProfile {
  id: SalesProfileId;
  label: string;
  shortLabel: string;
  description: string;
  requiredFields: string[];
  disqualifiers: string[];
  reply: {
    qualified: string;
    notQualified: string;
    allMissing: string;
    missingNeed: string;
    missingBudget: string;
    missingTimeline: string;
    missingBudgetTimeline: string;
    fallback: string;
  };
}

export const DEFAULT_PROFILE_ID: SalesProfileId = "saas";

export const salesProfiles: SalesProfile[] = [
  {
    id: "saas",
    label: "SaaS / B2B service",
    shortLabel: "SaaS",
    description: "B2B software or service lead qualification.",
    requiredFields: ["business problem", "budget readiness", "launch timeline"],
    disqualifiers: ["only researching", "no concrete problem", "no purchase intent"],
    reply: {
      qualified:
        "Кейс выглядит подходящим. Сколько входящих лидов в месяц сейчас обрабатываете?",
      notQualified:
        "Если пока сравниваете варианты, начнем с задачи: что хотите улучшить в продажах - качество лидов, скорость обработки или контроль менеджеров?",
      allMissing:
        "Расскажите, какую задачу в продажах хотите решить и когда планируете вернуться к выбору решения.",
      missingNeed:
        "Чтобы не сравнивать инструменты вслепую, начнем с задачи: что сейчас мешает продажам или обработке лидов?",
      missingBudget:
        "Задача и срок понятны. Какой бюджет или диапазон вы готовы рассматривать для внедрения?",
      missingTimeline:
        "Задача и бюджет понятны. Когда хотели бы запустить решение?",
      missingBudgetTimeline:
        "Задача понятна. Какой бюджет рассматриваете и когда хотели бы запускаться?",
      fallback:
        "Расскажите чуть подробнее о задаче в продажах, бюджете и желаемом сроке запуска.",
    },
  },
  {
    id: "repair",
    label: "Repair company",
    shortLabel: "Repair",
    description: "Apartment or house renovation lead qualification.",
    requiredFields: ["object type", "area", "city", "repair type", "start date", "budget"],
    disqualifiers: ["wrong service", "only price shopping", "no project"],
    reply: {
      qualified:
        "Заявка выглядит предметной. Уточните состояние объекта: новостройка, вторичка или уже начатый ремонт?",
      notQualified:
        "Если пока прицениваетесь, начнем с базовых вводных: площадь, город и какой ремонт рассматриваете.",
      allMissing:
        "Чтобы сориентировать по ремонту, подскажите площадь, город и тип ремонта: косметический или капитальный.",
      missingNeed:
        "Уточните, какой объект нужно ремонтировать и какой формат работ рассматриваете.",
      missingBudget:
        "По объекту и срокам понятно. Какой бюджет хотите держать для ремонта?",
      missingTimeline:
        "По объекту и бюджету понятно. Когда планируете начинать работы?",
      missingBudgetTimeline:
        "По ремонту задача понятна. Осталось понять ориентир по бюджету и когда хотите стартовать.",
      fallback:
        "Подскажите площадь, город, тип ремонта и желаемый срок начала работ.",
    },
  },
  {
    id: "clinic",
    label: "Clinic",
    shortLabel: "Clinic",
    description: "Medical clinic appointment or service lead qualification.",
    requiredFields: ["service or symptom", "urgency", "location", "appointment readiness"],
    disqualifiers: ["medical emergency", "not looking for appointment", "wrong service"],
    reply: {
      qualified:
        "Запрос выглядит предметным. К какому специалисту или на какую услугу хотите записаться?",
      notQualified:
        "Похоже, это не запрос на запись в клинику. Если нужен прием, напишите, к какому специалисту хотите попасть.",
      allMissing:
        "Подскажите, какая услуга нужна, насколько срочно и в каком районе удобно прийти.",
      missingNeed:
        "Уточните, какая услуга или проблема вас интересует.",
      missingBudget:
        "По услуге понятно. Уточните, нужен первичный прием, диагностика или лечение?",
      missingTimeline:
        "По услуге понятно. Насколько срочно хотите попасть на прием?",
      missingBudgetTimeline:
        "Услуга понятна. Уточните срочность и формат: консультация, диагностика или лечение.",
      fallback:
        "Напишите, какая услуга нужна, насколько срочно и где удобнее прийти.",
    },
  },
  {
    id: "legal",
    label: "Legal services",
    shortLabel: "Legal",
    description: "Legal consultation lead qualification.",
    requiredFields: ["case type", "urgency", "documents", "region", "consultation readiness"],
    disqualifiers: ["general curiosity", "academic research", "wrong jurisdiction"],
    reply: {
      qualified:
        "Запрос выглядит предметным. Коротко опишите ситуацию и какие документы уже есть на руках.",
      notQualified:
        "Похоже, это пока не запрос на юридическую консультацию. Если есть конкретная ситуация, опишите ее в двух-трех предложениях.",
      allMissing:
        "Опишите юридический вопрос, регион и есть ли документы по делу.",
      missingNeed:
        "Сначала нужно понять сам вопрос: спор, договор, трудовая ситуация, недвижимость или другое.",
      missingBudget:
        "По делу есть вводные. Готовы рассматривать платную консультацию, если юрист подтвердит перспективу?",
      missingTimeline:
        "По делу есть вводные. Насколько срочно нужно подключить юриста?",
      missingBudgetTimeline:
        "Юридический вопрос понятен. Уточните срочность и готовность к консультации.",
      fallback:
        "Опишите суть вопроса, регион и какие документы уже есть.",
    },
  },
];

export function getSalesProfile(profileId?: string): SalesProfile {
  return salesProfiles.find((profile) => profile.id === profileId) ?? salesProfiles[0];
}
