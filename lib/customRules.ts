import type { DecisionStatus } from "@/lib/parser";

export interface CustomRule {
  id: string;
  condition: string;
  action: DecisionStatus;
  confidence: number;
  source: "auto-generated" | "manual";
  approved: boolean;
  fromTestCase?: string;
  phrases?: string[];
}

export let customRules: CustomRule[] = [];
export let ruleSuggestions: CustomRule[] = [];

export function getApprovedRules(): CustomRule[] {
  return customRules.filter((rule) => rule.approved);
}

export function getRuleSuggestions(): CustomRule[] {
  return ruleSuggestions;
}

export function storeRuleSuggestions(suggestions: CustomRule[]) {
  const existing = new Map(ruleSuggestions.map((rule) => [rule.id, rule]));

  for (const suggestion of suggestions) {
    if (!customRules.some((rule) => rule.id === suggestion.id)) {
      existing.set(suggestion.id, suggestion);
    }
  }

  ruleSuggestions = Array.from(existing.values());
}

export function approveRule(id: string): CustomRule | null {
  const suggestion = ruleSuggestions.find((rule) => rule.id === id);
  if (!suggestion) return null;

  const approvedRule = { ...suggestion, approved: true };
  customRules = [
    ...customRules.filter((rule) => rule.id !== id),
    approvedRule,
  ];
  ruleSuggestions = ruleSuggestions.filter((rule) => rule.id !== id);

  return approvedRule;
}

export function approveProvidedRule(rule: CustomRule): CustomRule {
  const approvedRule = { ...rule, approved: true };
  customRules = [
    ...customRules.filter((existingRule) => existingRule.id !== rule.id),
    approvedRule,
  ];
  ruleSuggestions = ruleSuggestions.filter((existingRule) => existingRule.id !== rule.id);

  return approvedRule;
}

export function rejectRule(id: string): boolean {
  const before = ruleSuggestions.length;
  ruleSuggestions = ruleSuggestions.filter((rule) => rule.id !== id);
  return ruleSuggestions.length !== before;
}
