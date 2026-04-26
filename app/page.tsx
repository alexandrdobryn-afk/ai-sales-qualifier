import type { Metadata } from "next";
import Chat from "@/components/Chat";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Sales Qualifier",
  description: "Synthetic employee - lead qualification system",
};

export default function Page() {
  return (
    <main className="home-main">
      <section className="home-shell" aria-label="AI Sales Qualifier workspace">
        <aside className="control-panel">
          <p className="eyebrow">CONTROL &gt; GENERATION</p>
          <h1>AI Sales Qualifier</h1>
          <p className="control-summary">
            Behavior-controlled lead qualification with extraction, rule override, and evaluation.
          </p>

          <div className="pipeline-list" aria-label="Qualification pipeline">
            <div>
              <span>01</span>
              <strong>Extract</strong>
              <p>need / budget / timeline</p>
            </div>
            <div>
              <span>02</span>
              <strong>Override</strong>
              <p>decision rules in code</p>
            </div>
            <div>
              <span>03</span>
              <strong>Evaluate</strong>
              <p>behavior tests on /eval</p>
            </div>
          </div>
        </aside>

        <Chat />
      </section>
    </main>
  );
}
