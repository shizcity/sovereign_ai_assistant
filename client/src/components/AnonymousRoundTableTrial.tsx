import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, RefreshCw, Send, ShieldCheck } from "lucide-react";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trackEvent, trackSignupStarted } from "@/lib/analytics";
import { reportFrontendError } from "@/lib/monitoring";

type TrialSentinel = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  specialty: string;
};

type TrialAnswer = TrialSentinel & {
  text: string;
  status: "queued" | "streaming" | "complete" | "error";
};

type TrialEvent = {
  event: string;
  data?: Record<string, unknown>;
};

const TRIAL_STORAGE_KEY = "glow_anonymous_round_table_used";
const PENDING_QUESTION_KEY = "glow_pending_trial_question";

function readTrialUsed() {
  // The server-side signed cookie and persistent IP reservation are authoritative.
  // Do not block a request based on resettable localStorage; let the server return 429.
  return false;
}

function markTrialUsed() {
  try {
    window.localStorage.setItem(TRIAL_STORAGE_KEY, "true");
  } catch {
    // The server-side cap remains authoritative when storage is unavailable.
  }
}

function savePendingQuestion(question: string) {
  try {
    window.localStorage.setItem(PENDING_QUESTION_KEY, question);
  } catch {
    // Best effort only; sign-up still works when storage is blocked.
  }
}

export function AnonymousRoundTableTrial({ compact = false }: { compact?: boolean }) {
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<TrialAnswer[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [isUsed, setIsUsed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsUsed(readTrialUsed());
  }, []);

  const canSubmit = question.trim().length >= 5 && !isRunning && !isUsed;
  const finished = hasRun && !isRunning && answers.length > 0 && answers.every((answer) => answer.status === "complete" || answer.status === "error");
  const limitReached = error?.includes("reached today's availability") ?? false;

  const updateAnswer = (id: number, patch: Partial<TrialAnswer>) => {
    setAnswers((current) => current.map((answer) => (answer.id === id ? { ...answer, ...patch } : answer)));
  };

  const runTrial = async () => {
    if (!canSubmit) return;

    const submittedQuestion = question.trim();
    setIsRunning(true);
    setHasRun(true);
    setError(null);
    markTrialUsed();
    trackEvent("trial_round_table_started");
    setIsUsed(true);
    setAnswers([]);

    try {
      const response = await fetch("/api/anonymous-trial", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ question: submittedQuestion }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          trackEvent("trial_limit_hit");
          setError("This free round table has reached today's availability. Create a free account to keep going.");
        } else {
          setError("The Sentinels are unavailable right now. Please try again in a moment.");
        }
        setIsRunning(false);
        return;
      }

      if (!response.body) throw new Error("No stream");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleEvent = (event: TrialEvent) => {
        const data = event.data ?? {};
        if (event.event === "sentinels") {
          const sentinels = Array.isArray(data.sentinels) ? data.sentinels as TrialSentinel[] : [];
          setAnswers(sentinels.map((sentinel) => ({ ...sentinel, text: "", status: "queued" })));
        } else if (event.event === "sentinel_start") {
          updateAnswer(Number(data.id), { status: "streaming" });
        } else if (event.event === "token") {
          const id = Number(data.id);
          const token = typeof data.token === "string" ? data.token : "";
          setAnswers((current) => current.map((answer) => answer.id === id ? { ...answer, status: "streaming", text: answer.text + token } : answer));
        } else if (event.event === "sentinel_done") {
          updateAnswer(Number(data.id), { status: "complete" });
        } else if (event.event === "sentinel_error") {
          updateAnswer(Number(data.id), { status: "error", text: "This Sentinel could not finish this answer. Please try again with your free account." });
        } else if (event.event === "complete") {
          trackEvent("trial_round_table_completed");
        } else if (event.event === "error") {
          setError("The Sentinels hit a temporary snag. Please try again in a moment.");
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const dataLine = chunk.split("\n").find((line) => line.startsWith("data: "));
          if (!dataLine) continue;
          try { handleEvent(JSON.parse(dataLine.slice(6)) as TrialEvent); } catch { /* Ignore malformed transport chunks. */ }
        }
        if (done) break;
      }
    } catch (trialError) {
      reportFrontendError(trialError, { source: "anonymous-trial" });
      setError("The Sentinels are unavailable right now. Please try again in a moment.");
    } finally {
      setIsRunning(false);
    }
  };

  const continueToAccount = () => {
    savePendingQuestion(question.trim());
    trackSignupStarted("anonymous_trial");
    window.location.href = getLoginUrl();
  };

  return (
    <div id={compact ? "try-round-table" : undefined} className={`w-full rounded-2xl border border-cyan-400/20 bg-slate-950/70 shadow-2xl shadow-cyan-950/20 backdrop-blur-xl ${compact ? "p-5 sm:p-6" : "p-6 sm:p-8"}`}>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/80 font-semibold">Try Glow now</p>
          <h2 className={`${compact ? "text-xl" : "text-2xl"} font-bold text-white mt-1`}>Ask a question and watch three Sentinels answer.</h2>
        </div>
        <ShieldCheck className="w-5 h-5 text-cyan-300 shrink-0 mt-1" aria-hidden="true" />
      </div>
      <p className="text-sm text-slate-400 mb-4">One free round table, no account needed.</p>

      {isUsed && !hasRun ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-slate-300">Your free round table is ready to continue in Glow.</p>
          <Button onClick={continueToAccount} className="mt-4 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold">
            Create your free account <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <Textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value.slice(0, 1000))}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  runTrial();
                }
              }}
              disabled={isRunning || hasRun}
              placeholder="What are you deciding, building, or trying to understand?"
              className="min-h-12 resize-none bg-white/[0.06] border-white/15 text-white placeholder:text-slate-500"
              aria-label="Ask the Sentinels a question"
            />
            {!hasRun && (
              <Button onClick={runTrial} disabled={!canSubmit} className="sm:self-end sm:min-h-12 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold">
                {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span className="ml-2">Ask the council</span>
              </Button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">Press Ctrl/⌘ + Enter to run · No credit card required</p>
        </>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4">
          <p className="text-sm text-rose-200">{error}</p>
          <Button onClick={continueToAccount} variant="outline" className="mt-3 border-white/15 text-white hover:bg-white/10">
            {limitReached ? "Create your free account" : "Continue with a free account"} <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </div>
      )}

      {answers.length > 0 && (
        <div className="grid gap-3 mt-5 md:grid-cols-3">
          {answers.map((answer) => (
            <article key={answer.id} className="rounded-xl border p-4 min-w-0" style={{ borderColor: `${answer.color}55`, background: `${answer.color}0d` }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0" style={{ border: `1px solid ${answer.color}88`, background: `${answer.color}22` }} aria-label={`${answer.name} avatar`}>
                  {answer.emoji}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">{answer.name}</h3>
                  <p className="text-[11px] text-slate-400 truncate">{answer.specialty}</p>
                </div>
                {answer.status === "streaming" && <Loader2 className="w-3.5 h-3.5 ml-auto animate-spin text-cyan-300" />}
                {answer.status === "complete" && <CheckCircle2 className="w-3.5 h-3.5 ml-auto text-emerald-300" />}
              </div>
              <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap min-h-20">
                {answer.text || (answer.status === "queued" ? "Queued to answer…" : "Thinking…")}
              </div>
            </article>
          ))}
        </div>
      )}

      {finished && (
        <div className="mt-5 rounded-xl border border-cyan-400/25 bg-cyan-400/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-white">Keep this conversation — create your free account</p>
            <p className="text-sm text-slate-400 mt-1">Your question will be waiting in Glow after sign-up.</p>
          </div>
          <Button onClick={continueToAccount} className="shrink-0 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold">
            Keep going <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </div>
      )}

      {hasRun && !isRunning && error && !limitReached && (
        <Button onClick={() => { setHasRun(false); setError(null); setAnswers([]); setIsUsed(false); }} variant="ghost" className="mt-3 text-slate-400 hover:text-white">
          <RefreshCw className="mr-2 w-4 h-4" /> Try again
        </Button>
      )}
    </div>
  );
}

export { PENDING_QUESTION_KEY };
