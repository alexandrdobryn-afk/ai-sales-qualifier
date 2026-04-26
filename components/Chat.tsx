"use client";

import { useEffect, useRef, useState } from "react";
import { EMPTY_QUALIFICATION_STATE } from "@/lib/conversationState";
import type { NextAction, QualificationState, UserIntent } from "@/lib/conversationState";
import type { CustomRule } from "@/lib/customRules";
import { DEFAULT_PROFILE_ID, salesProfiles } from "@/lib/profiles";
import type { SalesProfileId } from "@/lib/profiles";

type FinalDecisionStatus = "QUALIFIED" | "NOT_QUALIFIED" | "UNCLEAR";
type DecisionStatus = FinalDecisionStatus | null;

interface Decision {
  status: DecisionStatus;
  reason: string;
  missing_fields: string[];
}

interface AssistantMeta {
  input: string;
  reply: string;
  actualStatus: FinalDecisionStatus;
  extracted: QualificationState;
  profileId: SalesProfileId;
  decisionBeforeOverride: Decision;
  decisionAfterOverride: Decision;
  nextAction?: NextAction;
  userIntent?: UserIntent | null;
}

interface FeedbackState {
  status: "idle" | "sending" | "reported" | "error";
  expectedStatus?: FinalDecisionStatus;
  suggestionId?: string;
  message?: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  meta?: AssistantMeta;
  feedback?: FeedbackState;
}

interface LearningLocalState {
  suggestions?: CustomRule[];
  approvedRules?: CustomRule[];
}

const STATUS_COLORS: Record<string, string> = {
  QUALIFIED: "#22c55e",
  NOT_QUALIFIED: "#ef4444",
  UNCLEAR: "#f59e0b",
};

const STATUS_LABELS: Record<string, string> = {
  QUALIFIED: "PASS QUALIFIED",
  NOT_QUALIFIED: "STOP NOT QUALIFIED",
  UNCLEAR: "? UNCLEAR",
};

const CHAT_STORAGE_KEY = "ai-sales-qualifier:chat-state:v1";
const LEARNING_STORAGE_KEY = "ai-sales-qualifier:learning-state:v1";

interface PersistedChatState {
  messages: Message[];
  decision: Decision | null;
  profileId: SalesProfileId;
  qualificationState: QualificationState;
}

function readLearningState(): LearningLocalState {
  try {
    const saved = window.localStorage.getItem(LEARNING_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as LearningLocalState) : {};
  } catch {
    window.localStorage.removeItem(LEARNING_STORAGE_KEY);
    return {};
  }
}

function readApprovedRules(): CustomRule[] {
  return readLearningState().approvedRules ?? [];
}

function persistLearningSuggestion(suggestion?: CustomRule | null) {
  if (!suggestion) return;

  const current = readLearningState();
  const approvedRules = current.approvedRules ?? [];
  const approvedIds = new Set(approvedRules.map((rule) => rule.id));
  const suggestions = new Map((current.suggestions ?? []).map((rule) => [rule.id, rule] as const));

  if (!approvedIds.has(suggestion.id)) {
    suggestions.set(suggestion.id, suggestion);
  }

  window.localStorage.setItem(
    LEARNING_STORAGE_KEY,
    JSON.stringify({
      suggestions: Array.from(suggestions.values()),
      approvedRules,
    })
  );
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [feedbackOpenIndex, setFeedbackOpenIndex] = useState<number | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [profileId, setProfileId] = useState<SalesProfileId>(DEFAULT_PROFILE_ID);
  const [qualificationState, setQualificationState] =
    useState<QualificationState>(EMPTY_QUALIFICATION_STATE);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHAT_STORAGE_KEY);
      if (!saved) {
        setHydrated(true);
        return;
      }

      const parsed = JSON.parse(saved) as Partial<PersistedChatState>;
      if (Array.isArray(parsed.messages)) setMessages(parsed.messages);
      if (parsed.decision) setDecision(parsed.decision);
      if (parsed.profileId) setProfileId(parsed.profileId);
      if (parsed.qualificationState) setQualificationState(parsed.qualificationState);
    } catch {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const state: PersistedChatState = {
      messages,
      decision,
      profileId,
      qualificationState,
    };
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(state));
  }, [messages, decision, profileId, qualificationState, hydrated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function updateMessage(index: number, updater: (message: Message) => Message) {
    setMessages((current) =>
      current.map((message, currentIndex) =>
        currentIndex === index ? updater(message) : message
      )
    );
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    const userMessage: Message = { role: "user", content: text };
    const newHistory = [...messages, userMessage];

    setMessages(newHistory);
    setInput("");
    setFeedbackOpenIndex(null);
    setLoading(true);

    try {
      const res = await fetch("/api/qualify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages,
          state: qualificationState,
          profileId,
          customRules: readApprovedRules(),
        }),
      });

      const data = await res.json();

      const assistantMessage: Message = {
        role: "assistant",
        content: data.reply,
        meta: {
          input: text,
          reply: data.reply,
          actualStatus: data.decision.status,
          extracted: data.extracted,
          profileId: data.profileId,
          decisionBeforeOverride: data.decisionBeforeOverride,
          decisionAfterOverride: data.decisionAfterOverride,
          nextAction: data.nextAction,
          userIntent: data.userIntent,
        },
        feedback: { status: "idle" },
      };

      setMessages([...newHistory, assistantMessage]);
      setDecision(data.decision);
      if (data.state) setQualificationState(data.state);
    } catch {
      setMessages([
        ...newHistory,
        { role: "assistant", content: "Error connecting to qualification system." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function reportFeedback(index: number, expectedStatus: FinalDecisionStatus) {
    const message = messages[index];
    if (!message?.meta || message.feedback?.status === "sending") return;

    updateMessage(index, (current) => ({
      ...current,
      feedback: { status: "sending", expectedStatus },
    }));

    try {
      const response = await fetch("/api/learning/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: message.meta.input,
          reply: message.meta.reply,
          expectedStatus,
          actualStatus: message.meta.actualStatus,
          extracted: message.meta.extracted,
          profileId: message.meta.profileId,
          nextAction: message.meta.nextAction,
          userIntent: message.meta.userIntent,
          decisionBeforeOverride: message.meta.decisionBeforeOverride,
          decisionAfterOverride: message.meta.decisionAfterOverride,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not send feedback");

      persistLearningSuggestion(data.suggestion);
      updateMessage(index, (current) => ({
        ...current,
        feedback: {
          status: "reported",
          expectedStatus,
          suggestionId: data.suggestion?.id,
          message: data.suggestion
            ? "Suggestion sent to Learning."
            : data.message ?? "Feedback saved.",
        },
      }));
      setFeedbackOpenIndex(null);
    } catch (err) {
      updateMessage(index, (current) => ({
        ...current,
        feedback: {
          status: "error",
          expectedStatus,
          message: err instanceof Error ? err.message : "Could not send feedback",
        },
      }));
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function resetChat() {
    setMessages([]);
    setDecision(null);
    setQualificationState(EMPTY_QUALIFICATION_STATE);
    setInput("");
    setFeedbackOpenIndex(null);
    window.localStorage.removeItem(CHAT_STORAGE_KEY);
  }

  const statusColor = decision?.status ? STATUS_COLORS[decision.status] : "#6b7280";

  return (
    <div className="chat-root">
      <header className="chat-header">
        <div className="header-title">
          <span className="dot" />
          AI Sales Qualifier
        </div>
        <button className="reset-btn" onClick={resetChat}>
          Reset
        </button>
      </header>

      <div className="profile-bar">
        <label htmlFor="profile-select">Business profile</label>
        <select
          id="profile-select"
          value={profileId}
          onChange={(event) => {
            setProfileId(event.target.value as SalesProfileId);
            resetChat();
          }}
        >
          {salesProfiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.label}
            </option>
          ))}
        </select>
      </div>

      <div className="decision-panel" style={{ borderColor: statusColor }}>
        <div className="decision-label">Decision</div>
        <div className="decision-status" style={{ color: statusColor }}>
          {decision?.status ? STATUS_LABELS[decision.status] : "- awaiting input -"}
        </div>
        {decision?.reason && <div className="decision-reason">{decision.reason}</div>}
        {decision?.missing_fields && decision.missing_fields.length > 0 && (
          <div className="missing-fields">
            Missing:{" "}
            {decision.missing_fields.map((field) => (
              <span key={field} className="field-tag">
                {field}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="messages">
        {messages.length === 0 && (
          <div className="empty-state">Start by describing what you&apos;re looking for</div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <span className="message-role">
              {message.role === "user" ? "You" : "Qualifier"}
            </span>
            <p>{message.content}</p>

            {message.role === "assistant" && message.meta && (
              <div className="feedback-box">
                {message.feedback?.status === "reported" ? (
                  <span className="feedback-note">
                    {message.feedback.message}
                    {message.feedback.suggestionId ? ` ${message.feedback.suggestionId}` : ""}
                  </span>
                ) : (
                  <>
                    <button
                      className="feedback-toggle"
                      onClick={() =>
                        setFeedbackOpenIndex(feedbackOpenIndex === index ? null : index)
                      }
                      disabled={message.feedback?.status === "sending"}
                    >
                      {message.feedback?.status === "sending" ? "Sending..." : "Mark wrong"}
                    </button>
                    {feedbackOpenIndex === index && (
                      <div className="feedback-actions">
                        <span>Correct status:</span>
                        <button onClick={() => reportFeedback(index, "QUALIFIED")}>
                          QUALIFIED
                        </button>
                        <button onClick={() => reportFeedback(index, "NOT_QUALIFIED")}>
                          NOT_QUALIFIED
                        </button>
                        <button onClick={() => reportFeedback(index, "UNCLEAR")}>UNCLEAR</button>
                      </div>
                    )}
                    {message.feedback?.status === "error" && (
                      <span className="feedback-error">{message.feedback.message}</span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="message assistant loading">
            <span className="message-role">Qualifier</span>
            <p>
              <span className="dots">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </p>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="input-area">
        <input
          type="text"
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your situation..."
          disabled={loading}
        />
        <button className="send-btn" onClick={sendMessage} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}
