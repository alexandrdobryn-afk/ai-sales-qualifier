import type { ExtractedSignals } from "@/lib/parser";

function includesAny(text: string, patterns: string[]): boolean {
  return patterns.some((pattern) => text.includes(pattern));
}

export function fallbackExtractSignals(input: string): ExtractedSignals {
  const text = input.toLowerCase();

  const rejectsNeed = includesAny(text, [
    "просто смотр",
    "просто изуч",
    "изучаем ai",
    "исследование",
    "покупать ничего не планируем",
    "не планируем покупать",
  ]);

  const hasNeed = includesAny(text, [
    "нужно",
    "нужна",
    "хотим",
    "проблем",
    "автоматиз",
    "внедр",
    "решение",
    "квалификац",
    "лидов",
    "продаж",
  ]);

  const hasBudget = /\$\s?\d+|\d+\s?k\b|бюджет\s+есть|есть\s+бюджет|готовы\s+платить|готовы\s+инвестировать/.test(text);

  const rejectsBudget = includesAny(text, [
    "бюджета пока нет",
    "бюджет пока не",
    "бюджет не выдел",
    "нет бюджета",
    "денег на проект нет",
    "денег нет",
  ]);

  const hasTimeline = includesAny(text, [
    "срочно",
    "asap",
    "следующей неделе",
    "следующем месяце",
    "в этом квартале",
    "до конца",
    "запустить",
    "запускаем",
  ]);

  const rejectsTimeline = includesAny(text, [
    "срок запуска пока не понимаем",
    "срок пока не",
    "срока нет",
    "не знаем срок",
  ]);

  return {
    need: rejectsNeed ? false : hasNeed ? true : null,
    budget: rejectsBudget ? false : hasBudget ? true : null,
    timeline: rejectsTimeline ? null : hasTimeline ? true : null,
  };
}
