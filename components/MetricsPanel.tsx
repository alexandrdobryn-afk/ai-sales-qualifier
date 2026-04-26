"use client";

interface MetricsPanelProps {
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  promptVersion: string;
  averageLatencyMs: number;
}

export default function MetricsPanel({
  total,
  passed,
  failed,
  accuracy,
  promptVersion,
  averageLatencyMs,
}: MetricsPanelProps) {
  const metrics = [
    { label: "Total cases", value: total },
    { label: "Passed", value: passed, tone: "pass" },
    { label: "Failed", value: failed, tone: "fail" },
    { label: "Accuracy", value: `${accuracy}%` },
    { label: "Prompt version", value: promptVersion },
    { label: "Avg latency", value: `${averageLatencyMs}ms` },
  ];

  return (
    <section className="metrics-grid" aria-label="Evaluation metrics">
      {metrics.map((metric) => (
        <div key={metric.label} className="metric-item">
          <span className="metric-label">{metric.label}</span>
          <strong className={metric.tone ? `metric-value ${metric.tone}` : "metric-value"}>
            {metric.value}
          </strong>
        </div>
      ))}
    </section>
  );
}
