interface EvaluationSummary {
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  results: Array<{
    id: string;
    description: string;
    expectedStatus: string;
    actualStatus: string;
    passed: boolean;
  }>;
}

async function run() {
  const baseUrl = process.env.EVAL_BASE_URL ?? "http://localhost:3000";
  const response = await fetch(`${baseUrl}/api/eval`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }

  const summary = (await response.json()) as EvaluationSummary;

  for (const result of summary.results) {
    console.log(
      `${result.passed ? "PASS" : "FAIL"} ${result.id} ${result.description} expected=${result.expectedStatus} actual=${result.actualStatus}`
    );
  }

  console.log(`\nAccuracy: ${summary.passed}/${summary.total} (${summary.accuracy}%)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
