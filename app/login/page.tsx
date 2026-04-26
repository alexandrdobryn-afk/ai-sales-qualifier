import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="login-main">
      <section className="login-panel" aria-label="Demo access">
        <p className="eyebrow">PRIVATE DEMO</p>
        <h1>AI Sales Qualifier</h1>
        <p>
          This demo is password protected to prevent public Gemini API usage.
        </p>
        <Suspense fallback={<div className="empty-results">Loading access form...</div>}>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}
