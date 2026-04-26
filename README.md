# AI Sales Qualifier - MVP

Synthetic employee for lead qualification. This is not a generic chatbot; it is a behavior-controlled decision system built around `CONTROL > GENERATION`.

## Architecture

```txt
User input
  -> LLM extraction
  -> structured signals: need / budget / timeline
  -> decision layer in code
  -> optional LLM reply text
  -> final result
```

The LLM proposes extracted data and a decision, but the final decision is enforced by code in `lib/decision.ts`.

## Stack

- Next.js App Router
- TypeScript
- Gemini API
- Structured JSON output
- Parser + validation
- Retry logic
- Extraction layer
- Decision override
- Industry profiles: SaaS, repair, clinic, legal services
- Behavior testing dashboard
- Human-approved behavior learning console
- Basic API rate limiting for public demos

## File Structure

```txt
/app
  /api/qualify/route.ts   API endpoint for the main qualifier
  /api/eval/route.ts      API endpoint for behavior evaluation
  /api/learning/route.ts  API endpoint for approving/rejecting suggested rules
  /chat/page.tsx          Main qualifier route
  /eval/page.tsx          Behavior Testing Dashboard
  /learning/page.tsx      Behavior Learning Console
  /page.tsx               Main chat page
  /globals.css            Shared styles
/components
  Chat.tsx
  EvalDashboard.tsx
  MetricsPanel.tsx
  TestCaseCard.tsx
/lib
  qualify.ts              Shared qualification pipeline
  conversationState.ts    Discovery state, user intent, next action tracking
  dialoguePolicy.ts       Chooses the next conversational move
  profiles.ts             Business profiles and profile-specific reply behavior
  evaluator.ts            Runs behavior tests
  learning.ts             Analyzes failed cases and suggests simple rules
  customRules.ts          In-memory approved/suggested behavior rules
  scoring.ts              Scores expected vs actual statuses
  testCases.ts            Evaluation cases
  gemini.ts
  systemPrompt.ts
  parser.ts
  decision.ts
  rateLimit.ts            In-memory per-IP API rate limiting
/logic
  decision.md
  test-cases.md
```

## How to Run

```bash
npm install
cp .env.local.example .env.local
# Add GEMINI_API_KEY and DEMO_PASSWORD to .env.local
npm run dev
```

Open:

- Main qualifier: `http://localhost:3000`
- Chat route: `http://localhost:3000/chat`
- Behavior dashboard: `http://localhost:3000/eval`
- Learning console: `http://localhost:3000/learning`

## Behavior Testing Dashboard

`/eval` is a dashboard for testing decision behavior, not chatbot wording.

It lets a reviewer choose a business profile, run a suite of lead qualification scenarios, and inspect:

- total test cases
- passed / failed
- accuracy
- prompt version
- average latency
- expected status vs actual status
- extracted signals
- expected next action vs actual next action
- detected user intent
- decision before override
- decision after override
- failure type

Current profiles:

- SaaS / B2B service
- Repair company
- Clinic
- Legal services

The dashboard answers the practical question: does the AI employee make the right decision under controlled scenarios?

### Why Behavior Is Tested Separately

Text quality is subjective. Qualification behavior is not.

The system is expected to return one of:

- `QUALIFIED`
- `NOT_QUALIFIED`
- `UNCLEAR`

Because this project is a decision system, a pleasant reply is less important than whether the pipeline correctly handles business rules.

### Running Tests

From the browser:

1. Open `/eval`.
2. Click `Run all tests`.
3. Review accuracy and failed cases.
4. Use `Run failed only` after a run to re-test failures.

The dashboard calls `/api/eval`, which runs the same `qualifyLead()` pipeline used by `/api/qualify`.

## Behavior Learning Console

`/learning` shows suggested behavior improvements generated from failed eval cases.

Flow:

```txt
test -> failure -> analysis -> suggestion -> human approval -> custom rule
```

Rules are not applied automatically. A human must approve a suggestion before it is used.

Approved rules are simple condition/action rules:

```txt
if input contains low-intent phrase -> NOT_QUALIFIED
```

In local/dev mode these rules are kept in memory. For production persistence, move `customRules.ts` storage to a database or durable store.

## Decision Rules Summary

| Extracted signals | Decision |
| --- | --- |
| `need === false` | `NOT_QUALIFIED` |
| `need && budget && timeline` | `QUALIFIED` |
| missing or unknown data | `UNCLEAR` |

The LLM is not the source of truth. If the model decision conflicts with these rules, the code overrides it.

## Scripts

```bash
npm run dev
npm run build
npm run eval
```

`npm run eval` is a CLI evaluator that expects the local app to be running. The browser dashboard is the recommended demo path for reviewers.

## Public Demo Protection

The demo is protected by a password gate and basic per-IP rate limiting.

Set the password locally in `.env.local` and in Vercel environment variables:

```txt
DEMO_PASSWORD=your_demo_password_here
```

After login, the app stores an HTTP-only cookie and unlocks:

- `/chat`
- `/eval`
- `/learning`
- protected API routes

The API also includes basic per-IP rate limiting:

- `/api/qualify`: 20 requests per hour
- `/api/eval`: 3 runs per hour
- `/api/learning/feedback`: 30 requests per hour

This protects the Gemini API key from casual spam during a small demo.

Important: the current limiter is in-memory. On Vercel serverless deployments it is useful as a first guard, but not a perfect production limit across all instances. For a public link with real traffic, replace it with durable rate limiting such as Vercel KV, Upstash Redis, Supabase, or another shared store.

## Deploying to Vercel

1. Push the project to GitHub.
2. Import the GitHub repository in Vercel.
3. Add environment variables in Vercel Project Settings:

```txt
GEMINI_API_KEY=...
DEMO_PASSWORD=...
```

4. Deploy.

Never commit `.env.local`; it is intentionally ignored by git.
