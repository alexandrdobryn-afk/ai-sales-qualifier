import type { Metadata } from "next";
import LearningDashboard from "@/components/LearningDashboard";

export const metadata: Metadata = {
  title: "Behavior Learning Console",
  description: "Human-approved behavior improvements for AI Sales Qualifier",
};

export default function LearningPage() {
  return (
    <main className="eval-main">
      <LearningDashboard />
    </main>
  );
}
