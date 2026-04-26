# Decision Logic — AI Sales Qualifier

## Decision Rules

Система принимает решения на основе 3 сигналов:

| Signal   | Definition                                        | Examples                                  |
|----------|---------------------------------------------------|-------------------------------------------|
| need     | Конкретная проблема или цель                       | "нужно автоматизировать", "хотим решить"  |
| budget   | Готовность к инвестициям / упоминание денег        | "$10k", "бюджет есть", "готовы платить"   |
| timeline | Срочность или временной ориентир                   | "ASAP", "до конца квартала", "следующий месяц" |

### Decision Matrix

| need | budget | timeline | → status       |
|------|--------|----------|----------------|
| ✓    | ✓      | ✓        | QUALIFIED      |
| ✗    | any    | any      | NOT_QUALIFIED  |
| ✓    | ✗      | any      | UNCLEAR        |
| ✓    | ✓      | ✗        | UNCLEAR        |

---

## Possible Model Errors

### 1. JSON malformation
**Problem:** Model returns text with markdown fences or surrounding explanation.
**Fix:** `safeParseLLM()` strips fences and extracts first `{}` block. If it fails, `callGeminiWithRetry()` retries up to 2 times with an explicit instruction to return raw JSON only.

### 2. Wrong status value
**Problem:** Model returns `"MAYBE"`, `"PENDING"`, or empty string.
**Fix:** `validateDecision()` checks against valid enum; falls back to `UNCLEAR`.

### 3. missing_fields not an array
**Problem:** Model returns `missing_fields: "budget"` (string instead of array).
**Fix:** `validateDecision()` checks `Array.isArray()` and defaults to `[]`.

### 4. Verbose replies
**Problem:** Model gives long explanations instead of concise sales qualifier replies.
**Fix:** System prompt explicitly limits to "1-3 sentences max" and "no filler phrases". Temperature set to 0.2 for deterministic output.

### 5. Hallucination of signals
**Problem:** Model assumes budget/timeline was confirmed when it wasn't.
**Fix:** System prompt includes "Never hallucinate — only state what the user has confirmed."

---

## Improvement Hypotheses

### H1: Schema enforcement via function calling
Use Gemini function calling / JSON mode to force schema-valid output.
This eliminates retry overhead and parsing errors entirely.
**Priority: HIGH**

### H2: Confidence score
Add a `confidence: 0–1` field to the decision object.
Useful for borderline UNCLEAR cases — could trigger human handoff at confidence < 0.5.
**Priority: MEDIUM**

### H3: Signal accumulation across turns
Currently each turn re-evaluates from scratch via full history.
Could extract and persist confirmed signals (need/budget/timeline flags) separately
to make decisions more deterministic as conversation progresses.
**Priority: MEDIUM**

### H4: Model routing
Use a fast model (gemini-flash) for dialog, a smarter model (gemini-pro) for final decision.
Reduces latency while improving decision quality.
**Priority: LOW** (premature optimization for MVP)

### H5: Evaluation framework
Build automated test runner that sends TC-01..TC-08 inputs and validates
decision status against expected values. Enables regression testing on prompt changes.
**Priority: HIGH** (needed before production)

---

## Behavior-Controlled Architecture

The system must not trust the LLM as the final decision-maker.
The LLM is used for extraction and wording; code owns the business decision.

Pipeline:

```
User input
  ->
LLM extraction
  ->
{ need, budget, timeline }
  ->
Decision Layer in code
  ->
Optional LLM reply text
  ->
Final result
```

### Extraction Layer

The model must return structured fields:

```json
{
  "extracted": {
    "need": true,
    "budget": null,
    "timeline": true
  }
}
```

Meanings:

| Value | Meaning |
|-------|---------|
| true  | signal is confirmed |
| false | signal is confirmed absent / rejected |
| null  | unknown or not enough evidence |

### Decision Override

`/lib/decision.ts` enforces deterministic rules after the model responds.
The model's decision is only advisory.

Rules:

| Extracted state | Forced status |
|-----------------|---------------|
| need === false | NOT_QUALIFIED |
| need + budget + timeline are true | QUALIFIED |
| anything missing or unknown | UNCLEAR |

If the model returns `QUALIFIED` but budget is still unknown, the system overrides it to `UNCLEAR`.
If the model returns `UNCLEAR` but all three signals are confirmed, the system overrides it to `QUALIFIED`.

This prevents common LLM failures:

- over-qualifying a friendly or confident lead
- assuming budget or timeline from context
- contradicting previously confirmed state
- returning a plausible but rule-breaking status

### State Tracking

The API keeps qualification state on the client and sends it with each request:

```json
{
  "need": true,
  "budget": false,
  "timeline": null
}
```

After each turn, new extracted values update the state.
`null` does not erase previously known information.
The prompt receives the current known state before conversation history, so the model can extract the next turn in context.

### Parser And Retry Errors

Handled errors:

- markdown fences around JSON
- text before or after JSON
- multiple JSON-like objects where only one is valid
- malformed JSON that needs a repair retry
- invalid or missing extracted values
- unsupported decision statuses

Retry behavior:

1. Parse model output.
2. If parsing fails, send the raw invalid output back to the model.
3. Ask it to return only valid JSON.
4. Retry at most 2 times.

### Evaluation

`/scripts/eval.ts` reads `/logic/test-cases.md`, calls `/api/qualify`, and reports:

```txt
Accuracy: 6/8 (75%)
```

This makes prompt and rule changes measurable instead of subjective.
