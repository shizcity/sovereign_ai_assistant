import React, { useState, useRef, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link, useLocation } from "wouter";
import {
  Users,
  ChevronDown,
  ChevronRight,
  Crown,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Brain,
  Clock,
  History,
  Zap,
  GitFork,
  Route,
  TrendingDown,
  Pause,
  Share2,
  Link2,
  Layers,
  ArrowRight,
  MessageSquarePlus,
  ShieldAlert,
  GitBranch,
  RefreshCw,
  Play,
  Download,
  Search,
  X,
  Mic,
  MicOff,
} from "lucide-react";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { LazyStreamdown } from "@/components/LazyStreamdown";
import { trackUpgradeClicked } from "@/lib/analytics";
import { InAppNudgeCard } from "@/components/InAppNudgeCard";
import { showAchievementToasts } from "@/hooks/useAchievementToast";
import OrbitalDiagram from "@/components/OrbitalDiagram";
import ConsensusGauge from "@/components/ConsensusGauge";
import { ROUND_TABLE_PRESETS, type RoundTablePreset } from "@/lib/roundTablePresets";
import { FREE_ROUND_TABLE_LIMIT, FREE_ROUND_TABLE_LIMIT_MESSAGE } from "@shared/roundTableLimits";


// ─── Types ────────────────────────────────────────────────────────────────────

interface SentinelReasoning {
  sentinelId: number;
  sentinelName: string;
  sentinelEmoji: string;
  round: number;
  thinkingChain: string;
  conclusion: string;
  confidence: number;
  concerns: string[];
  dissent: string | null;
  memoriesUsed: string[];
  dissentScore: number;
  isOutlier: boolean;
  // M4
  modelUsed?: string;
  latencyMs?: number;
}

interface ContradictionFlag {
  sentinelA: string;
  sentinelB: string;
  claim: string;
  positionA: string;
  positionB: string;
  severity: "minor" | "moderate" | "major";
}

interface RoundTableResult {
  sessionId: number;
  question: string;
  sentinels: Array<{ id: number; name: string; emoji: string }>;
  reasoningChains: SentinelReasoning[];
  consensusScore: number;
  hasContradiction: boolean;
  contradictionSummary: string | null;
  contradictions: ContradictionFlag[];
  finalAnswer: string;
  finalSentinelName: string;
  finalSentinelEmoji: string;
  routingReason: string;
  deliberationMode?: string;
  interruptionLog?: Array<{ message: string; timestamp: string; afterRound: number }>;
  streamId?: string;
  sessionTags?: string[];
  sessionType?: "standard" | "agent_design";
}

interface StreamEvent {
  event: "connected" | "sentinel_start" | "token" | "sentinel_token" | "sentinel_done" | "sentinel_complete" | "round_complete" | "paused" | "complete" | "error";
  data: Record<string, unknown>;
}

// Live feed entry built from SSE events
interface LiveFeedEntry {
  sentinelId: number;
  sentinelName: string;
  sentinelEmoji: string;
  round: number;
  tokens: string; // accumulating text
  done: boolean;
}

type DeliberationMode = "parallel" | "shared" | "synchronous";

const DELIBERATION_MODES: {
  id: DeliberationMode;
  label: string;
  description: string;
  icon: React.ReactNode;
  creatorOnly: boolean;
}[] = [
  {
    id: "parallel",
    label: "Turn-Based",
    description: "Sentinels reason sequentially, each reading the prior round's conclusions.",
    icon: <Layers className="w-4 h-4" />,
    creatorOnly: false,
  },
  {
    id: "shared",
    label: "Shared Context",
    description: "Sentinels collaboratively build a live scratchpad, reading each other's contributions in real time.",
    icon: <Share2 className="w-4 h-4" />,
    creatorOnly: true,
  },
  {
    id: "synchronous",
    label: "Synchronous",
    description: "All Sentinels reason in parallel each round. Conclusions are revealed simultaneously.",
    icon: <ArrowRight className="w-4 h-4" />,
    creatorOnly: true,
  },
];

// ─── Side Panel ───────────────────────────────────────────────────────────────

function SidePanel({
  title,
  icon,
  count,
  accentColor,
  children,
  defaultOpen = false,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  accentColor: string;
  children?: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ borderColor: `${accentColor}25`, background: `${accentColor}06` }}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/4 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span style={{ color: `${accentColor}cc` }}>{icon}</span>
          <span className="text-sm font-semibold" style={{ color: `${accentColor}cc` }}>
            {title}
          </span>
          <span
            className="text-xs rounded-full px-2 py-0.5 font-mono"
            style={{ background: `${accentColor}18`, color: `${accentColor}aa` }}
          >
            {count}
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-white/25" />
        ) : (
          <ChevronRight className="w-4 h-4 text-white/25" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4">
          {count === 0 ? (
            <div className="flex flex-col items-center gap-2 py-4">
              <CheckCircle2 className="w-5 h-5" style={{ color: `${accentColor}60` }} />
              <p className="text-xs text-white/30 text-center">
                {title === "Dissent Records"
                  ? "All Sentinels are aligned"
                  : title === "Contradiction Report"
                  ? "No contradictions detected"
                  : "No model switches"}
              </p>
            </div>
          ) : (
            children
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sentinel Select Card ─────────────────────────────────────────────────────

function SentinelSelectCard({
  sentinel,
  selected,
  onToggle,
  disabled,
}: {
  sentinel: { id: number; name: string; symbolEmoji: string; archetype: string; primaryColor: string };
  selected: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  return (
    <button
      onClick={onToggle}
      disabled={disabled}
      className={`relative flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 text-left w-full
        ${selected
          ? "border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_12px_rgba(6,182,212,0.15)]"
          : "border-white/10 bg-white/3 hover:border-white/25 hover:bg-white/6"
        }
        ${disabled && !selected ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}
      `}
    >
      <span className="text-2xl shrink-0">{sentinel.symbolEmoji}</span>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm text-white truncate">{sentinel.name}</div>
        <div className="text-xs text-white/45 truncate">{sentinel.archetype}</div>
      </div>
      {selected && (
        <div className="shrink-0 w-5 h-5 rounded-full bg-cyan-500 flex items-center justify-center">
          <CheckCircle2 className="w-3 h-3 text-black" />
        </div>
      )}
    </button>
  );
}

// ─── Reasoning Card ───────────────────────────────────────────────────────────

function ReasoningCard({
  reasoning,
  contradictions,
  isBestFit,
}: {
  reasoning: SentinelReasoning;
  contradictions: ContradictionFlag[];
  isBestFit: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const confidencePct = Math.round(reasoning.confidence * 100);
  const confidenceColor =
    confidencePct >= 80 ? "text-emerald-400" : confidencePct >= 60 ? "text-amber-400" : "text-red-400";
  const myContradictions = contradictions.filter(
    (c) => c.sentinelA === reasoning.sentinelName || c.sentinelB === reasoning.sentinelName
  );
  const dissentPct = Math.round((reasoning.dissentScore ?? 0) * 100);

  const severityColor = (s: ContradictionFlag["severity"]) =>
    s === "major" ? "text-red-400 border-red-500/40 bg-red-500/8" :
    s === "moderate" ? "text-amber-400 border-amber-500/40 bg-amber-500/8" :
    "text-yellow-400/80 border-yellow-500/30 bg-yellow-500/5";

  return (
    <div className={`border rounded-xl overflow-hidden transition-all duration-200 ${
      isBestFit
        ? "border-cyan-500/40 bg-gradient-to-br from-cyan-950/30 to-indigo-950/20 shadow-[0_0_16px_rgba(6,182,212,0.1)]"
        : reasoning.isOutlier
        ? "border-amber-500/25 bg-white/3"
        : "border-white/10 bg-white/3"
    }`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-4 hover:bg-white/4 transition-colors text-left"
      >
        <span className="text-xl shrink-0">{reasoning.sentinelEmoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-white text-sm">{reasoning.sentinelName}</span>
            <Badge variant="outline" className="text-xs border-white/15 text-white/50 py-0">
              Round {reasoning.round}
            </Badge>
            {isBestFit && (
              <Badge className="text-xs bg-cyan-500/20 text-cyan-300 border-cyan-500/40 py-0 gap-1">
                <Route className="w-2.5 h-2.5" /> Best Fit
              </Badge>
            )}
            {reasoning.isOutlier && (
              <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-400 py-0 gap-1">
                <TrendingDown className="w-2.5 h-2.5" /> Outlier
              </Badge>
            )}
            {reasoning.dissent && (
              <Badge variant="outline" className="text-xs border-orange-500/40 text-orange-400 py-0">
                Dissent
              </Badge>
            )}
            {myContradictions.length > 0 && (
              <Badge variant="outline" className="text-xs border-red-500/40 text-red-400 py-0 gap-1">
                <GitFork className="w-2.5 h-2.5" /> {myContradictions.length} conflict
              </Badge>
            )}
          </div>
          {/* Dissent meter */}
          {dissentPct > 0 && (
            <div className="flex items-center gap-2 mt-1.5">
              <div className="flex-1 h-1 bg-white/8 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${dissentPct > 50 ? "bg-orange-500" : "bg-amber-400/60"}`}
                  style={{ width: `${dissentPct}%` }}
                />
              </div>
              <span className="text-[10px] text-white/30 font-mono">{dissentPct}% dissent</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-sm font-mono font-bold ${confidenceColor}`}>{confidencePct}%</span>
          {expanded ? <ChevronDown className="w-4 h-4 text-white/30" /> : <ChevronRight className="w-4 h-4 text-white/30" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-white/6">
          {/* Thinking chain */}
          <div>
            <div className="text-xs text-white/35 uppercase tracking-wider mb-1.5 mt-3">Reasoning Chain</div>
            <div className="text-sm text-white/75 leading-relaxed bg-white/3 rounded-lg p-3">
              <LazyStreamdown>{reasoning.thinkingChain}</LazyStreamdown>
            </div>
          </div>
          {/* Conclusion */}
          <div>
            <div className="text-xs text-white/35 uppercase tracking-wider mb-1.5">Conclusion</div>
            <p className="text-sm text-white/85 leading-relaxed">{reasoning.conclusion}</p>
          </div>
          {/* Concerns */}
          {reasoning.concerns?.length > 0 && (
            <div>
              <div className="text-xs text-white/35 uppercase tracking-wider mb-1.5">Concerns</div>
              <ul className="space-y-1">
                {reasoning.concerns.map((c, i) => (
                  <li key={i} className="text-xs text-amber-300/70 flex items-start gap-1.5">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* Dissent */}
          {reasoning.dissent && (
            <div className="bg-orange-950/30 border border-orange-500/20 rounded-lg p-3">
              <div className="text-xs text-orange-400/70 uppercase tracking-wider mb-1">Dissenting Opinion</div>
              <p className="text-sm text-orange-200/80 leading-relaxed">{reasoning.dissent}</p>
            </div>
          )}
          {/* Contradictions */}
          {myContradictions.map((c, i) => (
            <div key={i} className={`border rounded-lg p-3 text-xs ${severityColor(c.severity)}`}>
              <div className="font-semibold mb-1 flex items-center gap-1.5">
                <GitFork className="w-3 h-3" />
                Conflict with {c.sentinelA === reasoning.sentinelName ? c.sentinelB : c.sentinelA}
                <Badge variant="outline" className={`ml-auto text-[10px] py-0 ${severityColor(c.severity)}`}>
                  {c.severity}
                </Badge>
              </div>
              <p className="text-white/50 mb-1.5">{c.claim}</p>
              <p className="leading-relaxed">{c.sentinelA === reasoning.sentinelName ? c.positionA : c.positionB}</p>
            </div>
          ))}
          {/* Memories used */}
          {reasoning.memoriesUsed?.length > 0 && (
            <div>
              <div className="text-xs text-white/35 uppercase tracking-wider mb-1.5">Memories Referenced</div>
              <div className="flex flex-wrap gap-1.5">
                {reasoning.memoriesUsed.map((m, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300/70">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Results View ─────────────────────────────────────────────────────────────

function FreeRoundTableLimitCard() {
  return (
    <div className="rounded-xl border border-cyan-500/25 bg-gradient-to-br from-indigo-950/50 to-cyan-950/30 p-4">
      <div className="flex items-start gap-3">
        <Crown className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">{FREE_ROUND_TABLE_LIMIT_MESSAGE}</p>
          <p className="text-xs text-white/45 mt-1">Keep convening the council with unlimited Round Tables on Pro.</p>
          <Link href="/settings" onClick={() => trackUpgradeClicked("pro", "round_table_limit")}>
            <Button className="mt-3 bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm">
              Upgrade to Pro
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function ResultsView({
  result,
  onReset,
  showFreeRoundTableLimit = false,
  decisionUuid,
}: {
  result: RoundTableResult;
  onReset: () => void;
  showFreeRoundTableLimit?: boolean;
  decisionUuid?: string | null;
}) {
  const consensusPct = Math.round(result.consensusScore * 100);
  const rounds = Array.from(new Set(result.reasoningChains.map((r) => r.round))).sort();
  const contradictions = result.contradictions ?? [];
  const [exportFormat, setExportFormat] = useState<"markdown" | "json">("markdown");
  const [downloading, setDownloading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const generateShareLink = trpc.roundTable.generateShareLink.useMutation({
    onSuccess: (data) => {
      const url = `${window.location.origin}/session/${data.shareId}`;
      setShareUrl(url);
      navigator.clipboard.writeText(url).then(() => {
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      });
    },
  });

  const exportQuery = trpc.roundTable.exportSession.useQuery(
    { sessionId: result.sessionId, format: exportFormat },
    { enabled: false }
  );

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const data = await exportQuery.refetch();
      if (!data.data) return;
      const blob = new Blob([data.data.content], {
        type: exportFormat === "json" ? "application/json" : "text/markdown",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const [, setLocation] = useLocation();

  const handleBuildWithSentinel = () => {
    // Find the sentinel whose name matches finalSentinelName
    const sentinel = result.sentinels.find(s => s.name === result.finalSentinelName);
    const buildPrompt = `Based on the Round Table debate, I want to build the agent we discussed. The consensus recommendation was:\n\n${result.finalAnswer}\n\nPlease guide me through building this step by step, starting with the setup.`;
    try {
      localStorage.setItem("glow_agent_mode", "true");
      localStorage.setItem("glow_agent_builder_starter", buildPrompt);
      if (sentinel) localStorage.setItem("glow_agent_builder_sentinel", String(sentinel.id));
    } catch {}
    const params = sentinel ? `?sentinel=${sentinel.id}&agentMode=1` : `?agentMode=1`;
    setLocation(`/chat${params}`);
  };

  return (
    <div className="space-y-5">
      {/* Agent Design mode banner */}
      {result.sessionType === "agent_design" && (
        <div className="flex items-center gap-3 p-3 rounded-xl border border-purple-500/30 bg-purple-500/8">
          <div className="w-7 h-7 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-purple-300">Agent Design Session</div>
            <div className="text-xs text-purple-400/60">The Sentinels debated the best architecture for your agent</div>
          </div>
        </div>
      )}

      {/* Question recap */}
      <div className="bg-white/4 border border-white/10 rounded-xl p-4">
        <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Question</div>
        <p className="text-white/85 text-sm leading-relaxed">{result.question}</p>
      </div>

      {decisionUuid && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-cyan-200">Your private Decision Brief is ready</p>
            <p className="text-xs text-cyan-100/55 mt-1">Review the stored recommendation, risks, disagreements, and next action.</p>
          </div>
          <Link href={`/decision/${decisionUuid}`}>
            <Button className="w-full sm:w-auto bg-cyan-500 text-slate-950 hover:bg-cyan-300 font-semibold">
              Open Brief <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      )}

      {/* Interruption log */}
      {result.interruptionLog && result.interruptionLog.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquarePlus className="w-4 h-4 text-amber-400/80" />
            <span className="text-sm font-semibold text-amber-300/80">Human Interruptions</span>
            <span className="text-xs text-amber-400/50 bg-amber-500/10 rounded-full px-2 py-0.5">
              {result.interruptionLog.length}
            </span>
          </div>
          <div className="relative pl-6 space-y-3">
            <div className="absolute left-2 top-0 bottom-0 w-px bg-amber-500/20" />
            {result.interruptionLog.map((entry, i) => (
              <div key={i} className="relative">
                <div className="absolute -left-4 top-1.5 w-3 h-3 rounded-full bg-amber-500/40 border-2 border-amber-400/60" />
                <div className="text-xs text-amber-400/60 font-mono mb-1">After Round {entry.afterRound}</div>
                <div className="bg-amber-500/8 border border-amber-500/15 rounded-lg px-3 py-2">
                  <p className="text-sm text-amber-100/80 leading-relaxed">{entry.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deliberation chains */}
      <div>
        <h3 className="text-sm font-semibold text-white/70 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Brain className="w-4 h-4 text-cyan-400" />
          Deliberation Chains
          <span className="text-white/25 font-normal text-xs">(click to expand)</span>
        </h3>
        <div className="space-y-4">
          {rounds.map((round) => (
            <div key={round}>
              <div className="text-xs text-white/35 uppercase tracking-wider mb-2 pl-1">Round {round}</div>
              <div className="space-y-2">
                {result.reasoningChains
                  .filter((r) => r.round === round)
                  .map((r, i) => (
                    <ReasoningCard
                      key={`${r.sentinelId}-${round}-${i}`}
                      reasoning={r}
                      contradictions={contradictions}
                      isBestFit={r.sentinelName === result.finalSentinelName && round === Math.max(...rounds)}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Final answer */}
      <div className="bg-gradient-to-br from-indigo-950/60 to-cyan-950/40 border border-cyan-500/25 rounded-xl p-5">
        <div className="flex items-start gap-3 mb-3">
          <span className="text-xl shrink-0 mt-0.5">{result.finalSentinelEmoji}</span>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-cyan-400/70 uppercase tracking-wider">Final Answer</div>
            <div className="text-sm font-semibold text-white">Delivered by {result.finalSentinelName}</div>
            {result.routingReason && (
              <div className="flex items-start gap-1.5 mt-1.5 bg-cyan-500/8 border border-cyan-500/15 rounded-lg px-2.5 py-1.5">
                <Route className="w-3 h-3 text-cyan-400/70 shrink-0 mt-0.5" />
                <p className="text-xs text-cyan-300/60 leading-relaxed">{result.routingReason}</p>
              </div>
            )}
          </div>
        </div>
        <div className="text-white/85 text-sm leading-relaxed prose prose-invert prose-sm max-w-none">
          <LazyStreamdown>{result.finalAnswer}</LazyStreamdown>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        {/* Share row */}
        <div className="flex items-center gap-2 p-3 rounded-xl border border-white/8 bg-white/3">
          <Share2 className="w-4 h-4 text-white/40 shrink-0" />
          <span className="text-xs text-white/50 flex-1 truncate">
            {shareUrl ? (
              <span className="font-mono text-cyan-400/80 text-[11px]">{shareUrl}</span>
            ) : (
              "Share read-only link"
            )}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => generateShareLink.mutate({ sessionId: result.sessionId })}
            disabled={generateShareLink.isPending}
            className={`border-white/15 h-7 px-3 text-xs shrink-0 transition-colors ${
              shareCopied
                ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                : "text-white/70 hover:text-white hover:border-white/30"
            }`}
          >
            {generateShareLink.isPending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : shareCopied ? (
              <><CheckCircle2 className="w-3 h-3 mr-1" />Copied!</>
            ) : shareUrl ? (
              <><Link2 className="w-3 h-3 mr-1" />Copy again</>
            ) : (
              <><Share2 className="w-3 h-3 mr-1" />Share</>
            )}
          </Button>
        </div>

        {/* Export row */}
        <div className="flex items-center gap-2 p-3 rounded-xl border border-white/8 bg-white/3">
          <Download className="w-4 h-4 text-white/40 shrink-0" />
          <span className="text-xs text-white/50 flex-1">Export session</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setExportFormat("markdown")}
              className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
                exportFormat === "markdown"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "text-white/35 hover:text-white/60"
              }`}
            >
              .md
            </button>
            <button
              onClick={() => setExportFormat("json")}
              className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
                exportFormat === "json"
                  ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                  : "text-white/35 hover:text-white/60"
              }`}
            >
              .json
            </button>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleDownload}
            disabled={downloading}
            className="border-white/15 text-white/70 hover:text-white hover:border-white/30 h-7 px-3 text-xs"
          >
            {downloading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Download className="w-3 h-3" />
            )}
          </Button>
        </div>

        {/* Agent Design post-debate handoff */}
        {result.sessionType === "agent_design" && (
          <div className="p-4 rounded-xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/40 to-blue-950/30">
            <div className="text-xs font-semibold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Ready to build?
            </div>
            <p className="text-xs text-cyan-400/60 mb-3 leading-relaxed">
              The debate is done. {result.finalSentinelName} will take the consensus and guide you through building your agent step by step.
            </p>
            <Button
              onClick={handleBuildWithSentinel}
              className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-2"
            >
              <span>{result.finalSentinelEmoji}</span>
              Build with {result.finalSentinelName}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}

        {showFreeRoundTableLimit && <FreeRoundTableLimitCard />}

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
          <Button
            onClick={onReset}
            variant="outline"
            className="flex-1 border-white/15 text-white/70 hover:text-white hover:border-white/30"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            New Session
          </Button>
          <Link href="/chat">
            <Button variant="ghost" className="w-full sm:w-auto text-white/50 hover:text-white/80">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Chat
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ─── History Item ─────────────────────────────────────────────────────────────

function HistoryItem({
  session,
  onClick,
}: {
  session: {
    id: number;
    question: string;
    sentinelNames: string;
    consensusScore: string | null;
    status: string;
    createdAt: Date;
  };
  onClick: () => void;
}) {
  const names = JSON.parse(session.sentinelNames || "[]") as string[];
  const score = session.consensusScore ? Math.round(parseFloat(session.consensusScore) * 100) : null;

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-3 rounded-xl border border-white/8 bg-white/3 hover:bg-white/6 hover:border-white/15 transition-all"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-white/75 line-clamp-2 flex-1">{session.question}</p>
        {score !== null && (
          <span className="text-xs font-mono text-cyan-400 shrink-0">{score}%</span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-1.5">
        <span className="text-xs text-white/35">{names.slice(0, 3).join(", ")}</span>
        <span className="text-white/20">·</span>
        <span className="text-xs text-white/30 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {new Date(session.createdAt).toLocaleDateString()}
        </span>
      </div>
    </button>
  );
}

// ─── HistoryItemWithTags ─────────────────────────────────────────────────────

function HistoryItemWithTags({
  session,
  tags,
  isEditingTags,
  tagDraft,
  onTagDraftChange,
  onEditTags,
  onSaveTags,
  onCancelEdit,
  onClick,
}: {
  session: { id: number; question: string; sentinelNames: string; consensusScore: string | null; status: string; createdAt: Date };
  tags: string[];
  isEditingTags: boolean;
  tagDraft: string;
  onTagDraftChange: (v: string) => void;
  onEditTags: () => void;
  onSaveTags: () => void;
  onCancelEdit: () => void;
  onClick: () => void;
}) {
  const names = JSON.parse(session.sentinelNames || "[]") as string[];
  const score = session.consensusScore ? Math.round(parseFloat(session.consensusScore) * 100) : null;

  return (
    <div className="rounded-xl border border-white/8 bg-white/3 hover:border-white/15 transition-all">
      <button onClick={onClick} className="w-full text-left p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm text-white/75 line-clamp-2 flex-1">{session.question}</p>
          {score !== null && (
            <span className="text-xs font-mono text-cyan-400 shrink-0">{score}%</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-xs text-white/35">{names.slice(0, 3).join(", ")}</span>
          <span className="text-white/20">·</span>
          <span className="text-xs text-white/30 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {new Date(session.createdAt).toLocaleDateString()}
          </span>
        </div>
      </button>
      {/* Tags row */}
      <div className="px-3 pb-2.5">
        {isEditingTags ? (
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              value={tagDraft}
              onChange={(e) => onTagDraftChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") onSaveTags(); if (e.key === "Escape") onCancelEdit(); }}
              placeholder="tag1, tag2, tag3"
              className="flex-1 text-[10px] bg-white/8 border border-cyan-500/30 rounded px-2 py-1 text-white/80 placeholder:text-white/25 focus:outline-none focus:border-cyan-500/50"
            />
            <button onClick={onSaveTags} className="text-[10px] text-cyan-400 hover:text-cyan-300 font-medium px-1">Save</button>
            <button onClick={onCancelEdit} className="text-[10px] text-white/30 hover:text-white/60 px-1">✕</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            {tags.map(tag => (
              <span key={tag} className="px-1.5 py-0.5 rounded-full text-[9px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/20">#{tag}</span>
            ))}
            <button
              onClick={(e) => { e.stopPropagation(); onEditTags(); }}
              className="text-[9px] text-white/20 hover:text-white/50 transition-colors ml-0.5"
            >
              {tags.length === 0 ? "+ tag" : "edit"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RoundTable() {
  const { user, loading: authLoading } = useAuth();
  const [question, setQuestion] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [result, setResult] = useState<RoundTableResult | null>(null);
  const [nudge, setNudge] = useState<{ reasonKey: "return_to_round_table" | "sentinel_slot" | "publish" | "annual_switch"; copy: string } | null>(null);
  const [loadingSessionId, setLoadingSessionId] = useState<number | null>(null);
  const [deliberationMode, setDeliberationMode] = useState<DeliberationMode>("parallel");
  const [streamingEvents, setStreamingEvents] = useState<StreamEvent[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveFeedEntry[]>([]);
  const [activeSentinelName, setActiveSentinelName] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [interruptMessage, setInterruptMessage] = useState("");
  const [showInterruptPanel, setShowInterruptPanel] = useState(false);
  const [maxRounds, setMaxRounds] = useState(3);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const activeStreamId = useRef<string | null>(null);
  const [isAgentDesign, setIsAgentDesign] = useState(false);
  const [decisionUuid, setDecisionUuid] = useState<string | null>(null);
  const [sessionIdFromUrl, setSessionIdFromUrl] = useState<number | null>(null);
  const decisionPrefilled = useRef(false);
  const [, setLocation] = useLocation();

  // On mount: check for agentDesign=1 URL param and pre-load question from localStorage
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("agentDesign") === "1") {
      setIsAgentDesign(true);
      try {
        const q = localStorage.getItem("glow_rt_agent_design_question");
        if (q) {
          setQuestion(q);
          localStorage.removeItem("glow_rt_agent_design_question");
        }
      } catch {}
    }
    const session = Number(params.get("session"));
    if (Number.isInteger(session) && session > 0) setSessionIdFromUrl(session);
  }, []);

  const { data: sentinelList } = trpc.sentinels.list.useQuery();
  const { data: linkedDecision } = trpc.decisions.get.useQuery(
    { uuid: decisionUuid ?? "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(decisionUuid), staleTime: 60_000 },
  );
  const { data: linkedSession } = trpc.roundTable.getSession.useQuery(
    { sessionId: sessionIdFromUrl ?? 0 },
    { enabled: Boolean(sessionIdFromUrl), staleTime: 60_000 },
  );
  const { data: history, refetch: refetchHistory } = trpc.roundTable.history.useQuery(undefined, { enabled: Boolean(user) });
  const isCreator = user?.subscriptionTier === "creator";
  const isPro = user?.subscriptionTier === "pro" || user?.subscriptionTier === "creator";
  const freeRoundTableUsage = trpc.roundTable.usage.useQuery(undefined, {
    enabled: Boolean(user) && !isPro,
  });
  const claimNudge = trpc.nudges.getForAction.useMutation({ onSuccess: (card) => setNudge(card) });

  const startMutation = trpc.roundTable.start.useMutation({
    onSuccess: async (data) => {
      setResult(data as RoundTableResult);
      setNudge(null);
      claimNudge.mutate({ actionType: "round_table_complete", actionId: (data as RoundTableResult).sessionId });
      setActiveSessionId(null);
      setStreamingEvents([]);
      setLiveFeed([]);
      setActiveSentinelName(null);
      setIsPaused(false);
      if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
      activeStreamId.current = null;
      refetchHistory();
      await freeRoundTableUsage.refetch();
      showAchievementToasts((data as any)?.newAchievements);
    },
    onError: async () => {
      await freeRoundTableUsage.refetch();
    },
  });

  const interruptMutation = trpc.roundTable.interrupt.useMutation({
    onSuccess: () => {
      setIsPaused(true);
      setShowInterruptPanel(false);
      setInterruptMessage("");
    },
  });

  const resumeMutation = trpc.roundTable.resume.useMutation({
    onSuccess: () => setIsPaused(false),
  });

  const freeRoundTablesRemaining = isPro ? -1 : (freeRoundTableUsage.data?.remaining ?? FREE_ROUND_TABLE_LIMIT);
  const hasFreeRoundTables = isPro || freeRoundTablesRemaining > 0;

  useEffect(() => {
    const uuid = new URLSearchParams(window.location.search).get("decision");
    if (uuid) setDecisionUuid(uuid);
  }, []);

  useEffect(() => {
    if (!linkedSession) return;
    setResult(linkedSession as RoundTableResult);
    setQuestion(linkedSession.question);
  }, [linkedSession]);

  useEffect(() => {
    if (!decisionUuid || !linkedDecision?.decision || decisionPrefilled.current) return;
    setQuestion(linkedDecision.decision.question);
    decisionPrefilled.current = true;
  }, [decisionUuid, linkedDecision]);

  useEffect(() => {
    if (!decisionUuid || !sentinelList?.length || selectedIds.length > 0) return;
    setSelectedIds(sentinelList.slice(0, 3).map((sentinel: any) => sentinel.id));
  }, [decisionUuid, sentinelList, selectedIds.length]);

  const toggleSentinel = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  // Apply a preset: match Sentinels by slug, set mode, maxRounds, and placeholder question
  const applyPreset = (preset: RoundTablePreset) => {
    if (!sentinelList) return;
    const matched = sentinelList
      .filter((s: any) => preset.sentinelSlugs.includes(s.slug))
      .map((s: any) => s.id);
    setSelectedIds(matched);
    // Map preset mode to DeliberationMode id
    const modeMap: Record<string, string> = {
      "turn-based": "turn-based",
      "shared-context": "shared-context",
      "synchronous": "synchronous",
    };
    setDeliberationMode((modeMap[preset.mode] ?? "turn-based") as DeliberationMode);
    setMaxRounds(preset.maxRounds);
    if (!question.trim()) setQuestion(preset.questionPlaceholder);
    setActivePresetId(preset.id);
    // Scroll to question textarea
    setTimeout(() => document.getElementById("rt-question")?.focus(), 100);
  };

  const canStart = question.trim().length >= 10 && selectedIds.length >= 2 && !startMutation.isPending;

  const handleStart = () => {
    if (!canStart) return;
    setStreamingEvents([]);
    setLiveFeed([]);
    setActiveSentinelName(null);
    // Kick off the session — the server will return streamId in the response
    // We open SSE immediately using a temp UUID that the server also generates;
    // the server saves streamId to the session row before running rounds.
    // We connect via useEffect once startMutation.isPending becomes true and
    // the server has emitted the 'connected' event with the streamId.
    startMutation.mutate({ question: question.trim(), sentinelIds: selectedIds, maxRounds, deliberationMode, isAgentDesign, decisionUuid: decisionUuid ?? undefined });
  };

  const handleInterrupt = () => {
    if (!activeSessionId || !interruptMessage.trim()) return;
    interruptMutation.mutate({ sessionId: activeSessionId, message: interruptMessage.trim() });
  };

  const handleResume = () => {
    if (!activeSessionId) return;
    resumeMutation.mutate({ sessionId: activeSessionId });
  };

  const handleReset = () => {
    setResult(null);
    setQuestion("");
    setSelectedIds([]);
    startMutation.reset();
  };

  // ── SSE: open EventSource as soon as startMutation fires ──
  // The server creates the streamId synchronously before running rounds,
  // so we poll for it by watching the session list or rely on the
  // 'connected' event. We use a simpler approach: the start procedure
  // returns streamId in its result, but that arrives AFTER the session ends.
  // Instead we open the SSE connection right after mutate() fires using a
  // dedicated tRPC query that returns the latest session's streamId.
  // The cleanest approach: open SSE optimistically using the streamId that
  // the server will return, by reading it from the 'connected' SSE event.

  // Open SSE as soon as startMutation is pending
  useEffect(() => {
    if (!startMutation.isPending) return;

    // Close any existing SSE connection
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }

    // We don't know the streamId yet — the server generates it.
    // Poll the latest session streamId via a dedicated endpoint.
    // For now, use a short polling approach: fetch /api/roundtable/latest-stream
    // which returns the streamId of the most recently started session for this user.
    // This is simpler than adding a new tRPC procedure.
    const pollForStreamId = async () => {
      for (let i = 0; i < 20; i++) {
        try {
          const res = await fetch("/api/roundtable/latest-stream", { credentials: "include" });
          if (res.ok) {
            const { streamId } = await res.json();
            if (streamId && streamId !== activeStreamId.current) {
              activeStreamId.current = streamId;
              openSSE(streamId);
              return;
            }
          }
        } catch { /* ignore */ }
        await new Promise(r => setTimeout(r, 300));
      }
    };

    const openSSE = (streamId: string) => {
      const es = new EventSource(`/api/roundtable/stream/${streamId}`);
      sseRef.current = es;

      es.onmessage = (e) => {
        try {
          const parsed: StreamEvent = JSON.parse(e.data);
          const { event, data } = parsed;

          if (event === "sentinel_start") {
            const name = data.sentinelName as string;
            setActiveSentinelName(name);
            setLiveFeed(prev => [
              ...prev,
              {
                sentinelId: data.sentinelId as number,
                sentinelName: name,
                sentinelEmoji: data.sentinelEmoji as string,
                round: data.round as number,
                tokens: "",
                done: false,
              }
            ]);
          } else if (event === "token") {
            const token = data.token as string;
            const sid = data.sentinelId as number;
            const round = data.round as number;
            setLiveFeed(prev => {
              const idx = [...prev].reverse().findIndex(
                e => e.sentinelId === sid && e.round === round && !e.done
              );
              if (idx === -1) return prev;
              const realIdx = prev.length - 1 - idx;
              const updated = [...prev];
              updated[realIdx] = { ...updated[realIdx], tokens: updated[realIdx].tokens + token };
              return updated;
            });
          } else if (event === "sentinel_done") {
            const sid = data.sentinelId as number;
            const round = data.round as number;
            setLiveFeed(prev => {
              const idx = [...prev].reverse().findIndex(
                e => e.sentinelId === sid && e.round === round && !e.done
              );
              if (idx === -1) return prev;
              const realIdx = prev.length - 1 - idx;
              const updated = [...prev];
              updated[realIdx] = { ...updated[realIdx], done: true };
              return updated;
            });
            setActiveSentinelName(null);
          } else if (event === "complete") {
            es.close();
            sseRef.current = null;
          } else if (event === "error") {
            es.close();
            sseRef.current = null;
          }
        } catch { /* ignore malformed */ }
      };

      es.onerror = () => {
        es.close();
        sseRef.current = null;
      };
    };

    pollForStreamId();

    return () => {
      if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    };
  }, [startMutation.isPending]);

  const { data: sessionData } = trpc.roundTable.getSession.useQuery(
    { sessionId: loadingSessionId ?? 0 },
    { enabled: Boolean(user) && loadingSessionId !== null }
  );

  const prevSessionData = useState<typeof sessionData>(undefined);
  if (sessionData && sessionData !== prevSessionData[0]) {
    prevSessionData[1](sessionData);
    setResult(sessionData as RoundTableResult);
    setLoadingSessionId(null);
  }

  // Build orbital nodes from selected sentinels
  const orbitalNodes = useMemo(() => {
    if (!sentinelList) return [];
    return selectedIds
      .map((id) => sentinelList.find((s) => s.id === id))
      .filter(Boolean)
      .map((s) => ({
        id: s!.id,
        name: s!.name,
        emoji: (s as any).symbolEmoji ?? "🤖",
        color: (s as any).primaryColor ?? undefined,
      }));
  }, [selectedIds, sentinelList]);

  // Dissent records from result
  const dissentRecords = useMemo(() => {
    if (!result) return [];
    return result.reasoningChains.filter((r) => r.dissent || r.dissentScore > 0.3);
  }, [result]);

  // Model switch log — unique model+sentinel combos per round
  const modelSwitchLog = useMemo(() => {
    if (!result) return [];
    return result.reasoningChains.map((r) => ({
      sentinelName: r.sentinelName,
      sentinelEmoji: r.sentinelEmoji,
      round: r.round,
      modelUsed: r.modelUsed ?? "gemini-2.5-flash",
      latencyMs: r.latencyMs ?? 0,
    }));
  }, [result]);

  // Mobile tab state
  const [mobileTab, setMobileTab] = useState<"history" | "table" | "panels">("table");
  const [sessionSearch, setSessionSearch] = useState("");
  const [showRtVoice, setShowRtVoice] = useState(false);
  // Session tag filter
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  // Inline tag editing state: sessionId -> current draft tags
  const [editingTagsFor, setEditingTagsFor] = useState<number | null>(null);
  const [tagDraft, setTagDraft] = useState("");
  const [sessionTagsMap, setSessionTagsMap] = useState<Record<number, string[]>>({});

  const updateTagsMutation = trpc.roundTable.updateTags.useMutation({
    onSuccess: (data, vars) => {
      setSessionTagsMap(prev => ({ ...prev, [vars.sessionId]: data.tags }));
      setEditingTagsFor(null);
      setTagDraft("");
      refetchHistory();
    },
  });

  // Collect all unique tags from history for the filter bar
  const allTags = Array.from(new Set(
    (history ?? []).flatMap(s => {
      const raw = (s as any).sessionTags;
      try { return (typeof raw === "string" ? JSON.parse(raw) : raw) as string[]; } catch { return []; }
    })
  )).sort();

  if (authLoading) {
    return <div className="min-h-screen bg-[#0a0b14]" aria-busy="true" aria-label="Loading Round Table" />;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0a0b14] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center"><Users className="w-7 h-7 text-cyan-400" /></div>
          <h1 className="text-2xl font-bold text-white">Sign in to convene the Round Table</h1>
          <p className="text-white/55 text-sm leading-relaxed">Create or sign in to your Glow account to use your free trial session and save your deliberations.</p>
          <div className="flex justify-center gap-3"><a href="/chat"><Button className="bg-cyan-500 text-black hover:bg-cyan-400">Sign in to Glow</Button></a><Link href="/"><Button variant="outline" className="border-white/15 text-white/70">Back to Glow</Button></Link></div>
        </div>
      </div>
    );
  }

  if (!isPro && freeRoundTableUsage.isLoading) {
    return <div className="min-h-screen bg-[#0a0b14]" aria-busy="true" aria-label="Loading Round Table allowance" />;
  }

  // ── Gate: Free users get two Round Tables per calendar month ──
  if (!hasFreeRoundTables && !result) {
    return (
      <div className="min-h-screen bg-[#0a0b14] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center mx-auto">
            <Users className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Round Table</h1>
          <p className="text-white/55 text-sm leading-relaxed">{FREE_ROUND_TABLE_LIMIT_MESSAGE}</p>
          <div className="bg-cyan-500/8 border border-cyan-500/20 rounded-xl p-4 text-left">
            <div className="flex items-center gap-2 text-sm text-white/70">
              <Crown className="w-4 h-4 text-cyan-300 shrink-0" />
              Pro — unlimited Round Tables
            </div>
          </div>
          <Link href="/settings">
            <Button onClick={() => trackUpgradeClicked("pro", "round_table_limit")} className="w-full bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold">
              Upgrade to Unlock
            </Button>
          </Link>
          <Link href="/chat">
            <Button variant="ghost" className="w-full text-white/40 hover:text-white/70">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Chat
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isRunning = startMutation.isPending;
  const liveConsensus = isRunning ? 0 : (result?.consensusScore ?? 0);

  return (
      <div className="min-h-screen bg-[#0a0b14] text-white flex flex-col">
      {/* Free trial banner */}
      {!isPro && freeRoundTablesRemaining > 0 && (
        <div className="bg-gradient-to-r from-indigo-600/20 to-cyan-500/20 border-b border-cyan-500/20 px-4 py-2.5 flex items-center gap-3">
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
          <p className="text-sm text-white/80 flex-1">
            <span className="font-semibold text-cyan-300">Free Round Tables</span> — {freeRoundTablesRemaining} of 2 left this month. Upgrade to Pro for unlimited access.
          </p>
          <Link href="/settings">
            <Button size="sm" className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs h-7 px-3">
              Upgrade
            </Button>
          </Link>
        </div>
      )}
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#0a0b14]/95 backdrop-blur border-b border-white/8 px-4 py-3 flex items-center gap-3">
        <Link href="/chat">
          <Button variant="ghost" size="icon" className="text-white/50 hover:text-white h-8 w-8">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            Agentic Round Table
          </h1>
          <p className="text-xs text-white/40">Multi-Sentinel deliberation · {selectedIds.length > 0 ? `${selectedIds.length} Sentinels Active` : "No session"}</p>
        </div>
        {/* Version badge */}
        <span className="hidden sm:inline text-xs text-white/20 font-mono">M4 · Model Tracking</span>
      </div>

      {/* Mobile tab bar */}
      <div className="flex sm:hidden border-b border-white/8 bg-[#080910]">
        {(["history", "table", "panels"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setMobileTab(tab)}
            className={`flex-1 py-3.5 text-xs font-bold uppercase tracking-widest transition-colors ${
              mobileTab === tab
                ? "text-cyan-400 border-b-2 border-cyan-500 bg-cyan-500/5"
                : "text-white/45 hover:text-white/70"
            }`}
          >
            {tab === "history" ? "📋 History" : tab === "table" ? "⚡ Table" : "🔭 Panels"}
          </button>
        ))}
      </div>

      {/* Three-column layout */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT: Session History ── */}
        <div className={`w-56 shrink-0 border-r border-white/8 flex-col bg-[#080910] hidden sm:flex ${mobileTab === "history" ? "!flex w-full sm:w-56" : ""}`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/6">
            <div className="flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-white/40" />
              <span className="text-xs font-semibold text-white/50 uppercase tracking-wider">Session History</span>
            </div>
            <span className="text-xs font-mono text-white/25">{history?.length ?? 0}</span>
          </div>

          {/* Search bar + tag filter */}
          {history && history.length > 0 && (
            <div className="px-3 py-2 border-b border-white/6 space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-white/25 pointer-events-none" />
                <input
                  type="text"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="Search sessions…"
                  className="w-full bg-white/5 border border-white/8 rounded-md pl-7 pr-7 py-1.5 text-xs text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-500/40 focus:bg-white/8 transition-colors"
                />
                {sessionSearch && (
                  <button
                    onClick={() => setSessionSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/50 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              {/* Tag filter chips */}
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {allTags.map(tag => (
                    <button
                      key={tag}
                      onClick={() => setActiveTagFilter(activeTagFilter === tag ? null : tag)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all ${
                        activeTagFilter === tag
                          ? "bg-cyan-500/25 text-cyan-300 border border-cyan-500/40"
                          : "bg-white/5 text-white/40 border border-white/10 hover:border-white/20 hover:text-white/60"
                      }`}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {!history || history.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8">
                <Clock className="w-6 h-6 text-white/15" />
                <p className="text-xs text-white/25 text-center leading-relaxed">
                  No sessions yet<br />Convene your first table
                </p>
              </div>
            ) : (() => {
              let filtered = history;
              if (sessionSearch.trim()) {
                filtered = filtered.filter(s =>
                  s.question?.toLowerCase().includes(sessionSearch.toLowerCase()) ||
                  s.sentinelNames?.toLowerCase().includes(sessionSearch.toLowerCase())
                );
              }
              if (activeTagFilter) {
                filtered = filtered.filter(s => {
                  const raw = (s as any).sessionTags;
                  const tags: string[] = sessionTagsMap[s.id] ?? (() => { try { return typeof raw === "string" ? JSON.parse(raw) : (raw ?? []); } catch { return []; } })();
                  return tags.includes(activeTagFilter);
                });
              }
              return filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8">
                  <Search className="w-5 h-5 text-white/15" />
                  <p className="text-xs text-white/25 text-center">No sessions match{activeTagFilter ? <> <span className="text-cyan-400">#{activeTagFilter}</span></> : null}</p>
                </div>
              ) : (
                filtered.map((s) => {
                  const raw = (s as any).sessionTags;
                  const tags: string[] = sessionTagsMap[s.id] ?? (() => { try { return typeof raw === "string" ? JSON.parse(raw) : (raw ?? []); } catch { return []; } })();
                  return (
                    <HistoryItemWithTags
                      key={s.id}
                      session={s as any}
                      tags={tags}
                      isEditingTags={editingTagsFor === s.id}
                      tagDraft={editingTagsFor === s.id ? tagDraft : ""}
                      onTagDraftChange={setTagDraft}
                      onEditTags={() => { setEditingTagsFor(s.id); setTagDraft(tags.join(", ")); }}
                      onSaveTags={() => {
                        const newTags = tagDraft.split(",").map(t => t.trim()).filter(Boolean).slice(0, 8);
                        updateTagsMutation.mutate({ sessionId: s.id, tags: newTags });
                      }}
                      onCancelEdit={() => { setEditingTagsFor(null); setTagDraft(""); }}
                      onClick={() => setLoadingSessionId(s.id)}
                    />
                  );
                })
              );
            })()}
          </div>
        </div>

        {/* ── CENTER: Main form / results ── */}
        <div className={`flex-1 overflow-y-auto ${mobileTab !== "table" ? "hidden sm:block" : ""}`}>
          <div className="max-w-2xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">

            {result ? (
              <>
                <ResultsView
                  result={result}
                  onReset={handleReset}
                  showFreeRoundTableLimit={!isPro && freeRoundTableUsage.data?.remaining === 0}
                  decisionUuid={decisionUuid}
                />
                {nudge && (
                  <InAppNudgeCard
                    reasonKey={nudge.reasonKey}
                    copy={nudge.copy}
                    href="/round-table"
                    onDismiss={() => setNudge(null)}
                  />
                )}
              </>
            ) : (
              <>
                {decisionUuid && (
                  <div className="flex items-start gap-3 p-3.5 rounded-xl border border-cyan-500/30 bg-cyan-950/25">
                    <Sparkles className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-cyan-200">Decision workspace</div>
                      <p className="text-xs text-cyan-100/55 leading-relaxed mt-1">
                        This Round Table will be saved to your private Decision. The council will help you compare options before you choose.
                      </p>
                    </div>
                  </div>
                )}
                {/* ── Agent Design mode banner ── */}
                {isAgentDesign && (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl border border-purple-500/30 bg-gradient-to-r from-purple-950/40 to-indigo-950/30">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-purple-300">Agent Design Mode</div>
                      <p className="text-xs text-purple-400/60 leading-relaxed">Your agent challenge is pre-loaded. Select your Sentinels and start the debate — they will recommend the best framework, architecture, and approach.</p>
                    </div>
                    <button onClick={() => setIsAgentDesign(false)} className="text-purple-400/40 hover:text-purple-300 transition-colors shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* ── Presets ── */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <label className="text-sm font-semibold text-white/70">Quick Start</label>
                    <span className="text-xs text-white/30">— pick a preset or configure manually below</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ROUND_TABLE_PRESETS.map((preset) => {
                      const isActive = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          onClick={() => applyPreset(preset)}
                          className={`group relative flex flex-col gap-1.5 p-3.5 rounded-xl border text-left transition-all ${
                            isActive
                              ? "border-cyan-500/60 bg-cyan-500/8 shadow-[0_0_12px_rgba(6,182,212,0.10)]"
                              : "border-white/8 bg-white/3 hover:border-white/20 hover:bg-white/5"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg leading-none">{preset.icon}</span>
                            <span className={`text-sm font-semibold ${
                              isActive ? "text-cyan-300" : "text-white/85"
                            }`}>{preset.label}</span>
                            {isActive && (
                              <Badge className="ml-auto text-[10px] px-1.5 py-0 bg-cyan-500/20 text-cyan-300 border-cyan-500/30">Active</Badge>
                            )}
                          </div>
                          <p className="text-xs text-white/40 leading-snug">{preset.tagline}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {preset.sentinelSlugs.map((slug) => {
                              const s = sentinelList?.find((x: any) => x.slug === slug);
                              return s ? (
                                <span key={slug} className="text-sm" title={s.name}>{s.symbolEmoji}</span>
                              ) : null;
                            })}
                            <span className="text-[10px] text-white/25 ml-auto">{preset.mode} · {preset.maxRounds}R</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Deliberation Mode */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-white/70">Session Mode</label>
                    {!isCreator && (
                      <span className="text-xs text-amber-400/70 flex items-center gap-1">
                        <Crown className="w-3 h-3" /> Studio unlocks 2 more modes
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {DELIBERATION_MODES.map((mode) => {
                      const locked = mode.creatorOnly && !isCreator;
                      const active = deliberationMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          onClick={() => !locked && setDeliberationMode(mode.id)}
                          disabled={locked}
                          className={`relative flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-all
                            ${active
                              ? "border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_10px_rgba(6,182,212,0.12)]"
                              : locked
                              ? "border-white/6 bg-white/2 opacity-40 cursor-not-allowed"
                              : "border-white/10 bg-white/3 hover:border-white/20 hover:bg-white/5 cursor-pointer"
                            }`}
                        >
                          <div className={`flex items-center gap-1.5 text-sm font-medium ${
                            active ? "text-cyan-300" : locked ? "text-white/30" : "text-white/70"
                          }`}>
                            {mode.icon}
                            {mode.label}
                            {locked && <Crown className="w-3 h-3 text-amber-400/60 ml-auto" />}
                          </div>
                          <p className="text-xs text-white/35 leading-snug">{mode.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Question */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-white/70">Question for the Table</label>
                    <button
                      type="button"
                      onClick={() => setShowRtVoice((v) => !v)}
                      disabled={isRunning}
                      title={showRtVoice ? "Hide voice input" : "Speak your question"}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                        showRtVoice
                          ? "bg-red-500/20 text-red-400 border border-red-500/40 hover:bg-red-500/30"
                          : "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20"
                      } disabled:opacity-40`}
                    >
                      {showRtVoice ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {showRtVoice ? "Close mic" : "Speak"}
                    </button>
                  </div>
                  <Textarea
                    id="rt-question"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="What question should the Sentinels reason through together?"
                    className="bg-white/4 border-white/12 text-white placeholder:text-white/25 resize-none min-h-[100px] focus:border-cyan-500/50 focus:ring-cyan-500/20"
                    disabled={isRunning}
                  />
                  {showRtVoice && !isRunning && (
                    <div className="rounded-xl border border-cyan-500/20 bg-white/3 p-3">
                      <p className="text-xs text-cyan-400/70 mb-2 flex items-center gap-1.5">
                        <Mic className="w-3 h-3" />
                        Record your question — it will be inserted into the field above
                      </p>
                      <VoiceRecorder
                        onTranscriptionComplete={(text) => {
                          setQuestion((prev) => prev ? `${prev} ${text}` : text);
                          setShowRtVoice(false);
                        }}
                        disabled={isRunning}
                      />
                    </div>
                  )}
                  <p className="text-xs text-white/30">
                    {question.trim().length < 10 ? `${10 - question.trim().length} more characters needed` : `${question.trim().length} characters`}
                  </p>
                  {!isPro && (
                    <p className="text-xs text-white/25">
                      {freeRoundTablesRemaining} of 2 Round Tables left this month
                    </p>
                  )}
                </div>

                {/* Sentinel selector */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-white/70">Sentinels</label>
                    <span className="text-xs text-white/35">{selectedIds.length}/6 selected (min 2)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sentinelList?.map((s) => (
                      <SentinelSelectCard
                        key={s.id}
                        sentinel={s as any}
                        selected={selectedIds.includes(s.id)}
                        onToggle={() => toggleSentinel(s.id)}
                        disabled={selectedIds.length >= 6 && !selectedIds.includes(s.id)}
                      />
                    ))}
                  </div>
                </div>

                {/* Max rounds */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-white/70">Max Rounds</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => setMaxRounds(n)}
                        className={`w-9 h-9 rounded-lg border text-sm font-mono font-semibold transition-all ${
                          maxRounds === n
                            ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-300"
                            : "border-white/10 bg-white/3 text-white/45 hover:border-white/25"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Human interruptions queue */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-white/70 flex items-center gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-amber-400/70" />
                    Human Interruptions
                  </label>
                  <p className="text-xs text-white/35">
                    Queue thoughts to inject into the session. All Sentinels will integrate your perspective into their reasoning.
                  </p>
                  <Textarea
                    value={interruptMessage}
                    onChange={(e) => setInterruptMessage(e.target.value)}
                    placeholder="Type a thought, constraint, or new angle to inject…"
                    className="bg-white/4 border-white/12 text-white placeholder:text-white/25 resize-none min-h-[70px] focus:border-amber-500/40"
                    disabled={isRunning && !activeSessionId}
                  />
                  {activeSessionId && interruptMessage.trim() && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleInterrupt}
                        disabled={interruptMutation.isPending}
                        className="h-8 text-xs bg-amber-600/80 hover:bg-amber-500 text-white"
                      >
                        {interruptMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Pause className="w-3 h-3 mr-1" />}
                        Pause & Inject
                      </Button>
                      {isPaused && (
                        <Button
                          size="sm"
                          onClick={handleResume}
                          disabled={resumeMutation.isPending}
                          className="h-8 text-xs bg-emerald-600/80 hover:bg-emerald-500 text-white"
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Resume
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* Convene button */}
                <Button
                  onClick={handleStart}
                  disabled={!canStart}
                  className={`w-full h-12 font-semibold text-base transition-all duration-200
                    ${canStart
                      ? "bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white shadow-[0_0_20px_rgba(6,182,212,0.2)]"
                      : "bg-white/8 text-white/30 cursor-not-allowed"
                    }
                  `}
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {isPaused ? "Session paused…" : activeSentinelName ? `${activeSentinelName} is reasoning…` : "Council convening…"}
                    </>
                  ) : (
                    <>
                      <Users className="w-4 h-4 mr-2" />
                      Convene the Table
                    </>
                  )}
                </Button>

                {/* ── Live Deliberation Feed ── */}
                {isRunning && liveFeed.length > 0 && (
                  <div className="space-y-3 mt-2">
                    <div className="flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                      <span className="text-xs font-semibold text-cyan-400/80 uppercase tracking-wider">Live Deliberation</span>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {liveFeed.map((entry, i) => (
                        <div
                          key={`${entry.sentinelId}-${entry.round}-${i}`}
                          className={`rounded-xl border p-3 transition-all duration-300 ${
                            !entry.done
                              ? "border-cyan-500/30 bg-cyan-950/20"
                              : "border-white/8 bg-white/3"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-base">{entry.sentinelEmoji}</span>
                            <span className="text-xs font-semibold text-white/80">{entry.sentinelName}</span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-white/15 text-white/40">R{entry.round}</Badge>
                            {!entry.done && (
                              <Loader2 className="w-3 h-3 text-cyan-400 animate-spin ml-auto" />
                            )}
                            {entry.done && (
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 ml-auto" />
                            )}
                          </div>
                          {entry.tokens && (
                            <p className="text-xs text-white/50 leading-relaxed font-mono whitespace-pre-wrap break-words line-clamp-6">
                              {entry.tokens}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {startMutation.isError && (
                  startMutation.error.message === FREE_ROUND_TABLE_LIMIT_MESSAGE ? (
                    <FreeRoundTableLimitCard />
                  ) : (
                    <div className="bg-red-950/30 border border-red-500/20 rounded-xl p-4 flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <p className="text-sm text-red-300/80">
                        {startMutation.error?.message || "The council encountered an error. Please try again."}
                      </p>
                    </div>
                  )
                )}
              </>
            )}
          </div>
        </div>

        {/* ── RIGHT: Orbital diagram + consensus gauge + side panels ── */}
        <div className={`w-72 shrink-0 border-l border-white/8 flex-col bg-[#080910] overflow-y-auto hidden sm:flex ${mobileTab === "panels" ? "!flex w-full sm:w-72" : ""}`}>

          {/* Orbital diagram */}
          <div className="flex flex-col items-center pt-6 pb-2 px-4 border-b border-white/6">
            {orbitalNodes.length >= 2 ? (
              <div className="w-full flex justify-center">
                <OrbitalDiagram
                  sentinels={orbitalNodes}
                  activeName={isRunning ? activeSentinelName : null}
                  deliveringSentinelName={result?.finalSentinelName ?? null}
                  size={Math.min(220, typeof window !== 'undefined' ? window.innerWidth - 32 : 220)}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-8">
                <div className="w-16 h-16 rounded-full border border-dashed border-white/15 flex items-center justify-center">
                  <Users className="w-6 h-6 text-white/20" />
                </div>
                <p className="text-xs text-white/25 text-center leading-relaxed">
                  Select 2+ Sentinels<br />to see the constellation
                </p>
              </div>
            )}
          </div>

          {/* Consensus gauge */}
          <div className="flex flex-col items-center py-5 border-b border-white/6">
            <ConsensusGauge
              score={liveConsensus}
              isRunning={isRunning}
              size={130}
            />
            {result && (
              <div className="flex items-center gap-3 mt-2 text-xs text-white/35">
                <span className="flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  {result.reasoningChains.length} chains
                </span>
                <span className="flex items-center gap-1">
                  <Brain className="w-3 h-3" />
                  {Array.from(new Set(result.reasoningChains.map(r => r.round))).length} rounds
                </span>
              </div>
            )}
          </div>

          {/* Side panels */}
          <div className="p-4 space-y-3">

            {/* Dissent Records */}
            <SidePanel
              title="Dissent Records"
              icon={<ShieldAlert className="w-4 h-4" />}
              count={dissentRecords.length}
              accentColor="#22d3ee"
              defaultOpen={dissentRecords.length > 0}
            >
              <div className="space-y-2 mt-2">
                {dissentRecords.map((r, i) => (
                  <div key={i} className="border border-cyan-500/15 rounded-lg p-2.5 bg-cyan-500/5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-sm">{r.sentinelEmoji}</span>
                      <span className="text-xs font-semibold text-cyan-300/80">{r.sentinelName}</span>
                      <span className="text-[10px] text-white/30 ml-auto font-mono">
                        {Math.round(r.dissentScore * 100)}%
                      </span>
                    </div>
                    {r.dissent && (
                      <p className="text-xs text-white/55 leading-relaxed line-clamp-3">{r.dissent}</p>
                    )}
                  </div>
                ))}
              </div>
            </SidePanel>

            {/* Contradiction Report */}
            <SidePanel
              title="Contradiction Report"
              icon={<GitBranch className="w-4 h-4" />}
              count={result?.contradictions?.length ?? 0}
              accentColor="#f87171"
              defaultOpen={(result?.contradictions?.length ?? 0) > 0}
            >
              <div className="space-y-2 mt-2">
                {result?.contradictions?.map((c, i) => (
                  <div key={i} className="border border-red-500/20 rounded-lg p-2.5 bg-red-500/5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-xs font-semibold text-red-300/80">
                        {c.sentinelA} vs {c.sentinelB}
                      </span>
                      <Badge variant="outline" className={`ml-auto text-[10px] py-0 ${
                        c.severity === "major" ? "border-red-500/40 text-red-400" :
                        c.severity === "moderate" ? "border-amber-500/40 text-amber-400" :
                        "border-yellow-500/30 text-yellow-400"
                      }`}>
                        {c.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-white/50 leading-relaxed line-clamp-2">{c.claim}</p>
                  </div>
                ))}
              </div>
            </SidePanel>

            {/* Model Switch Log — M4 live data */}
            <SidePanel
              title="Model Switch Log"
              icon={<RefreshCw className="w-4 h-4" />}
              count={modelSwitchLog.length}
              accentColor="#a78bfa"
              defaultOpen={modelSwitchLog.length > 0}
            >
              <div className="space-y-1.5 mt-2">
                {modelSwitchLog.length === 0 ? (
                  <p className="text-xs text-white/30 text-center py-2">No session data yet</p>
                ) : (
                  modelSwitchLog.map((entry, i) => (
                    <div key={i} className="flex items-center gap-2 border border-violet-500/15 rounded-lg px-2.5 py-2 bg-violet-500/5">
                      <span className="text-sm shrink-0">{entry.sentinelEmoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-violet-300/80 truncate">{entry.sentinelName}</span>
                          <span className="text-[10px] text-white/30 font-mono shrink-0">R{entry.round}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-white/45 font-mono truncate">{entry.modelUsed}</span>
                          {entry.latencyMs > 0 && (
                            <span className="text-[10px] text-white/25 font-mono shrink-0">{entry.latencyMs >= 1000 ? `${(entry.latencyMs / 1000).toFixed(1)}s` : `${entry.latencyMs}ms`}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SidePanel>

          </div>
        </div>
      </div>
    </div>
  );
}
