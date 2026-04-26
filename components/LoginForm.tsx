"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Could not sign in.");
      }

      router.replace(searchParams.get("next") || "/chat");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submitLogin}>
      <label htmlFor="demo-password">Demo password</label>
      <input
        id="demo-password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Enter password"
        autoComplete="current-password"
        disabled={loading}
      />
      {error && <div className="login-error">{error}</div>}
      <button type="submit" disabled={loading || !password.trim()}>
        {loading ? "Checking..." : "Enter demo"}
      </button>
    </form>
  );
}
