import { useState } from "react";
import { Bot, Loader2, RefreshCw, Send, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import type { AssistantResponse, PatrolDetailOut } from "../types/api";
import { InfoTip } from "./Tooltip";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  citations?: string[];
  engineLabel?: string;
  evidenceCount?: number;
}

const SUGGESTIONS = [
  "Why were security alerts triggered?",
  "Did a blue pickup appear more than once?",
  "What happened near the main gate at night?",
  "Summarize any loitering or dwell activity.",
  "What objects were observed in this patrol?",
];

export function AssistantView({
  patrol,
  onSummaryUpdated,
}: {
  patrol: PatrolDetailOut;
  onSummaryUpdated: (summary: string, source: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [refreshingSummary, setRefreshingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const handleAsk = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || asking) return;
    setError(null);
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setQuestion("");
    setAsking(true);
    try {
      const resp: AssistantResponse = await api.askAssistant(patrol.id, trimmed);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: resp.answer,
          citations: resp.citations,
          engineLabel: resp.engine_label,
          evidenceCount: resp.evidence_count,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to query the AI assistant.");
    } finally {
      setAsking(false);
    }
  };

  const handleRegenSummary = async () => {
    setRefreshingSummary(true);
    setError(null);
    try {
      const res = await api.regenerateSummary(patrol.id);
      onSummaryUpdated(res.summary, res.engine_label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not regenerate patrol summary.");
    } finally {
      setRefreshingSummary(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Executive summary card */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-slate-900">Patrol Summary</h3>
            {patrol.summary_source && (
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                {patrol.summary_source}
              </span>
            )}
          </div>
          <button
            disabled={refreshingSummary}
            onClick={handleRegenSummary}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshingSummary ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh Summary
          </button>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
          {patrol.summary || "Click Refresh Summary to generate a concise overview grounded in Supabase records."}
        </p>
      </div>

      {/* Q&A console */}
      <div className="card flex flex-col overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            Ask a Question
            <InfoTip text="Answers strictly from saved Supabase frames, sightings, and alerts — includes exact timestamp citations." />
          </h3>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              disabled={asking}
              onClick={() => handleAsk(s)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 transition hover:border-sky-400 hover:text-sky-700 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="smooth-scroll min-h-[240px] max-h-[420px] space-y-3 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-slate-500">
              <Bot className="h-8 w-8 text-slate-300" />
              <p className="mt-2">Ask a question about vehicles, people, nighttime activity, or alerts.</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3.5 text-sm animate-pop-in ${
                  m.role === "user"
                    ? "ml-auto max-w-[85%] border-sky-200 bg-sky-50 text-slate-900"
                    : "mr-auto max-w-[92%] border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <div className="whitespace-pre-line leading-relaxed">{m.text}</div>
                {m.role === "assistant" && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-600">{m.engineLabel}</span>
                    {typeof m.evidenceCount === "number" && <span>· {m.evidenceCount} records inspected</span>}
                    {m.citations && m.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1 ml-auto">
                        {m.citations.slice(0, 6).map((c) => (
                          <span key={c} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px]">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {asking && (
            <div className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Querying stored records...
            </div>
          )}
        </div>

        {error && (
          <div className="mx-5 mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="flex items-center gap-2 border-t border-slate-200 p-4"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about this patrol (e.g., 'Was there a repeat pickup sighting?')..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
