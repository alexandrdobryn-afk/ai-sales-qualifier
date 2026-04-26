import type { Metadata } from "next";
import EvalDashboard from "@/components/EvalDashboard";

export const metadata: Metadata = {
  title: "Behavior Testing Dashboard",
  description: "Decision behavior evaluation for AI Sales Qualifier",
};

export default function EvalPage() {
  return (
    <main className="eval-main">
      <EvalDashboard />
    </main>
  );
}
