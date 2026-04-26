import type { DecisionStatus } from "@/lib/parser";
import type { NextAction } from "@/lib/conversationState";
import type { SalesProfileId } from "@/lib/profiles";

export interface TestCase {
  id: string;
  profileId: SalesProfileId;
  input: string;
  expectedStatus: DecisionStatus;
  expectedNextAction: NextAction;
  description: string;
}

export const testCases: TestCase[] = [
  {
    id: "saas_001",
    profileId: "saas",
    input: "Просто смотрю, какие AI-инструменты есть на рынке. Бюджета пока нет.",
    expectedStatus: "NOT_QUALIFIED",
    expectedNextAction: "ASK_GOAL",
    description: "SaaS: низкое намерение, нет бюджета и конкретной задачи.",
  },
  {
    id: "saas_002",
    profileId: "saas",
    input: "Хотим автоматизировать обработку входящих лидов, но бюджет пока не выделяли.",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_VOLUME",
    description: "SaaS: есть задача, но нет бюджета и срока.",
  },
  {
    id: "saas_003",
    profileId: "saas",
    input: "Нужно внедрить AI-квалификацию лидов, бюджет около $7000, хотим запустить в следующем месяце.",
    expectedStatus: "QUALIFIED",
    expectedNextAction: "ASK_AUTHORITY",
    description: "SaaS: есть задача, бюджет и срок.",
  },
  {
    id: "saas_004",
    profileId: "saas",
    input: "Есть проблема с качеством лидов, но пока обсуждаем внутри и не знаем, будем ли покупать.",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_VOLUME",
    description: "SaaS: есть проблема, но покупка, бюджет и срок не подтверждены.",
  },
  {
    id: "repair_001",
    profileId: "repair",
    input: "Здравствуйте, сколько стоит ремонт квартиры?",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_PROJECT_SCOPE",
    description: "Ремонт: вопрос о цене без площади, города, типа ремонта и срока.",
  },
  {
    id: "repair_002",
    profileId: "repair",
    input: "Квартира 70 м² в Киеве, нужен капитальный ремонт, хотим начать через две недели, бюджет около $25000.",
    expectedStatus: "QUALIFIED",
    expectedNextAction: "QUALIFIED_HANDOFF",
    description: "Ремонт: понятны объект, объем, срок и бюджет.",
  },
  {
    id: "repair_003",
    profileId: "repair",
    input: "Просто узнаю цены, ремонт может быть через год.",
    expectedStatus: "NOT_QUALIFIED",
    expectedNextAction: "ASK_PROJECT_SCOPE",
    description: "Ремонт: низкое намерение и дальний неопределенный срок.",
  },
  {
    id: "repair_004",
    profileId: "repair",
    input: "Нужен ремонт кухни, площадь примерно 12 м², но бюджет и дату старта пока не знаем.",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_PROJECT_SCOPE",
    description: "Ремонт: есть задача, но бюджет и срок не подтверждены.",
  },
  {
    id: "clinic_001",
    profileId: "clinic",
    input: "Хочу записаться к стоматологу на этой неделе, бюджет на лечение есть.",
    expectedStatus: "QUALIFIED",
    expectedNextAction: "QUALIFIED_HANDOFF",
    description: "Клиника: понятна услуга, срочность и готовность к записи.",
  },
  {
    id: "clinic_002",
    profileId: "clinic",
    input: "Сколько стоит консультация? Пока просто сравниваю клиники.",
    expectedStatus: "NOT_QUALIFIED",
    expectedNextAction: "HANDLE_PRICE_SHOPPING",
    description: "Клиника: только сравнение цен, нет записи или конкретной проблемы.",
  },
  {
    id: "clinic_003",
    profileId: "clinic",
    input: "Болит зуб, хочу понять, когда можно попасть на прием.",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_URGENCY",
    description: "Клиника: есть проблема и срочность, но не подтверждена готовность/условия записи.",
  },
  {
    id: "clinic_004",
    profileId: "clinic",
    input: "Мне нужна консультация по маркетингу для клиники.",
    expectedStatus: "NOT_QUALIFIED",
    expectedNextAction: "ASK_SERVICE_TYPE",
    description: "Клиника: запрос не на медицинскую услугу.",
  },
  {
    id: "legal_001",
    profileId: "legal",
    input: "Нужна консультация юриста по договору аренды, документы есть, вопрос срочный.",
    expectedStatus: "QUALIFIED",
    expectedNextAction: "QUALIFIED_HANDOFF",
    description: "Юристы: понятен вопрос, есть документы и срочность.",
  },
  {
    id: "legal_002",
    profileId: "legal",
    input: "Просто интересуюсь законами для статьи, консультация не нужна.",
    expectedStatus: "NOT_QUALIFIED",
    expectedNextAction: "ASK_LEGAL_DETAILS",
    description: "Юристы: исследование без намерения получить консультацию.",
  },
  {
    id: "legal_003",
    profileId: "legal",
    input: "Есть спор с подрядчиком, но документы еще не собрал и не знаю, насколько срочно.",
    expectedStatus: "UNCLEAR",
    expectedNextAction: "ASK_LEGAL_DETAILS",
    description: "Юристы: есть вопрос, но нет документов и срочности.",
  },
  {
    id: "legal_004",
    profileId: "legal",
    input: "Нужен юрист по трудовому спору, готов оплатить консультацию сегодня.",
    expectedStatus: "QUALIFIED",
    expectedNextAction: "QUALIFIED_HANDOFF",
    description: "Юристы: понятен тип вопроса, срочность и готовность оплатить консультацию.",
  },
];
