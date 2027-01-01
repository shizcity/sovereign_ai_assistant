import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { LazyStreamdown } from "@/components/LazyStreamdown";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileText,
  Globe2,
  Loader2,
  LockKeyhole,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { AgentContextLibrary, AgentContextSelector } from "@/components/AgentContextControls";

type WorkspaceView = "discover" | "new-run" | "my-agents" | "context-library" | "run-detail";
type Template = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  accent: string;
  inputLabel: string;
  inputPlaceholder: string;
  defaultSentinelSlugs: string[];
  enabledTools: string[];
};

type Sentinel = { id: number; slug: string; name: string; symbolEmoji?: string | null; primaryColor?: string | null };

const FREE_SENTINEL_SLUGS = new Set(["vixens-den", "mischief-exe", "lunaris-vault"]);
const RUNNING_STATUSES = new Set(["queued", "planning", "running"]);

function accentClasses(accent: string) {
  const accents: Record<string, string> = {
    cyan: "from-cyan-500/20 via-sky-500/10 to-transparent border-cyan-400/25 hover:border-cyan-300/55",
    violet: "from-violet-500/20 via-purple-500/10 to-transparent border-violet-400/25 hover:border-violet-300/55",
    amber: "from-amber-500/20 via-orange-500/10 to-transparent border-amber-400/25 hover:border-amber-300/55",
    fuchsia: "from-fuchsia-500/20 via-pink-500/10 to-transparent border-fuchsia-400/25 hover:border-fuchsia-300/55",
  };
  return accents[accent] ?? accents.cyan;
}

function statusMeta(status: string) {
  if (status === "awaiting_review" || status === "completed") return { label: "Ready to review", className: "bg-emerald-500/15 text-emerald-200 border-emerald-400/25" };
  if (status === "failed") return { label: "Needs a new run", className: "bg-red-500/15 text-red-200 border-red-400/25" };
  if (status === "cancelled") return { label: "Cancelled", className: "bg-slate-500/15 text-slate-200 border-slate-400/25" };
  return { label: "Working", className: "bg-cyan-500/15 text-cyan-100 border-cyan-400/25" };
}

function parseArtifactJson(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function privateContextTitles(value: unknown, key: "title" | "name") {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const label = (item as Record<string, unknown>)[key];
    return typeof label === "string" ? [label] : [];
  });
}

function AgentLoading() {
  return (
    <div className="min-h-screen bg-[#070b16] flex items-center justify-center text-slate-300">
      <Loader2 className="h-5 w-5 animate-spin mr-3 text-cyan-300" /> Loading Agents
    </div>
  );
}

export default function Agents() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [view, setView] = useState<WorkspaceView>("discover");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [goal, setGoal] = useState("");
  const [context, setContext] = useState("");
  const [webResearch, setWebResearch] = useState(false);
  const [selectedMemoryUuids, setSelectedMemoryUuids] = useState<string[]>([]);
  const [selectedContextPackUuids, setSelectedContextPackUuids] = useState<string[]>([]);
  const [refinementInstruction, setRefinementInstruction] = useState("");
  const [refinementWebResearch, setRefinementWebResearch] = useState(false);
  const [selectedSentinelIds, setSelectedSentinelIds] = useState<number[]>([]);
  const [selectedRunUuid, setSelectedRunUuid] = useState<string | null>(null);
  const [savedAgentName, setSavedAgentName] = useState("");

  const templatesQuery = trpc.glowAgents.templates.list.useQuery(undefined, { enabled: !!user, staleTime: 300_000 });
  const usageQuery = trpc.glowAgents.usage.useQuery(undefined, { enabled: !!user, staleTime: 30_000 });
  const sentinelsQuery = trpc.sentinels.list.useQuery(undefined, { enabled: !!user, staleTime: 300_000 });
  const runsQuery = trpc.glowAgents.runs.list.useQuery({ limit: 30 }, {
    enabled: !!user,
    refetchInterval: (query) => (query.state.data?.some((run: any) => RUNNING_STATUSES.has(run.status)) ? 2500 : false),
  });
  const myAgentsQuery = trpc.glowAgents.mine.list.useQuery(undefined, { enabled: !!user });
  const runDetailQuery = trpc.glowAgents.runs.get.useQuery(
    { uuid: selectedRunUuid! },
    { enabled: !!selectedRunUuid && !!user, refetchInterval: (query) => RUNNING_STATUSES.has((query.state.data as any)?.run?.status) ? 2500 : false }
  );

  const templates = (templatesQuery.data ?? []) as Template[];
  const sentinels = (sentinelsQuery.data ?? []) as Sentinel[];
  const selectedTemplate = templates.find((template) => template.id === templateId) ?? null;
  const isFree = (user?.subscriptionTier ?? "free").toLowerCase() === "free";
  const canUseWebResearch = !isFree;
  const activeRuns = (runsQuery.data ?? []).filter((run: any) => RUNNING_STATUSES.has(run.status));

  const eligibleSentinels = useMemo(
    () => sentinels.filter((sentinel) => !isFree || FREE_SENTINEL_SLUGS.has(sentinel.slug)),
    [isFree, sentinels]
  );

  useEffect(() => {
    if (!loading && !user) window.location.href = getLoginUrl();
  }, [loading, user]);

  useEffect(() => {
    if (!templateId && templates.length > 0) setTemplateId(templates[0].id);
  }, [templateId, templates]);

  useEffect(() => {
    if (!selectedTemplate || sentinels.length === 0 || selectedSentinelIds.length > 0) return;
    const defaults = sentinels
      .filter((sentinel) => selectedTemplate.defaultSentinelSlugs.includes(sentinel.slug))
      .filter((sentinel) => !isFree || FREE_SENTINEL_SLUGS.has(sentinel.slug))
      .slice(0, 3)
      .map((sentinel) => sentinel.id);
    setSelectedSentinelIds(defaults);
  }, [isFree, selectedSentinelIds.length, selectedTemplate, sentinels]);

  const startRun = trpc.glowAgents.runs.create.useMutation({
    onSuccess: (data) => {
      void utils.glowAgents.runs.list.invalidate();
      void utils.glowAgents.usage.invalidate();
      setSelectedRunUuid(data.uuid);
      setWebResearch(false);
      setSelectedMemoryUuids([]);
      setSelectedContextPackUuids([]);
      setView("run-detail");
      toast.success("Your Agent run has started");
    },
    onError: (error) => toast.error(error.message),
  });

  const refineRun = trpc.glowAgents.runs.refine.useMutation({
    onSuccess: (data) => {
      void utils.glowAgents.runs.list.invalidate();
      void utils.glowAgents.usage.invalidate();
      setSelectedRunUuid(data.uuid);
      setRefinementInstruction("");
      setRefinementWebResearch(false);
      toast.success("Your refinement run has started");
    },
    onError: (error) => toast.error(error.message),
  });

  const saveAgent = trpc.glowAgents.mine.create.useMutation({
    onSuccess: () => {
      void utils.glowAgents.mine.list.invalidate();
      setSavedAgentName("");
      toast.success("Agent saved to My Agents");
    },
    onError: (error) => toast.error(error.message),
  });

  const cancelRun = trpc.glowAgents.runs.cancel.useMutation({
    onSuccess: () => {
      void utils.glowAgents.runs.list.invalidate();
      void utils.glowAgents.runs.get.invalidate();
      toast.success("Agent run cancelled");
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteRun = trpc.glowAgents.runs.delete.useMutation({
    onSuccess: () => {
      void utils.glowAgents.runs.list.invalidate();
      setSelectedRunUuid(null);
      setView("discover");
      toast.success("Agent run deleted");
    },
    onError: (error) => toast.error(error.message),
  });

  const archiveAgent = trpc.glowAgents.mine.archive.useMutation({
    onSuccess: () => {
      void utils.glowAgents.mine.list.invalidate();
      toast.success("Agent removed from My Agents");
    },
    onError: (error) => toast.error(error.message),
  });

  if (loading || !user || templatesQuery.isLoading) return <AgentLoading />;

  const chooseTemplate = (template: Template) => {
    setTemplateId(template.id);
    setSelectedSentinelIds([]);
    setView("new-run");
  };

  const toggleSentinel = (sentinel: Sentinel) => {
    if (isFree && !FREE_SENTINEL_SLUGS.has(sentinel.slug)) {
      toast.info("That Sentinel is available with Pro or Studio.");
      return;
    }
    setSelectedSentinelIds((current) => {
      if (current.includes(sentinel.id)) return current.filter((id) => id !== sentinel.id);
      if (current.length >= 3) {
        toast.info("Choose up to three Sentinels for this run.");
        return current;
      }
      return [...current, sentinel.id];
    });
  };

  const launchRun = () => {
    if (!selectedTemplate) return;
    if (goal.trim().length < 15) {
      toast.error("Add a goal of at least 15 characters so your Agent has enough context.");
      return;
    }
    if (selectedSentinelIds.length === 0) {
      toast.error("Choose at least one available Sentinel.");
      return;
    }
    startRun.mutate({
      templateId: selectedTemplate.id,
      goal: goal.trim(),
      context: context.trim() || undefined,
      sentinelIds: selectedSentinelIds,
      webResearch,
      privateContext: { memoryUuids: selectedMemoryUuids, contextPackUuids: selectedContextPackUuids },
    });
  };

  const goToRun = (uuid: string) => {
    setSelectedRunUuid(uuid);
    setView("run-detail");
  };

  const runDetail = runDetailQuery.data as any;
  const currentRun = runDetail?.run as any;
  const reportArtifact = (runDetail?.artifacts ?? []).find((artifact: any) => artifact.type === "report") as any;
  const planArtifact = (runDetail?.artifacts ?? []).find((artifact: any) => artifact.type === "plan") as any;
  const qualityArtifact = (runDetail?.artifacts ?? []).find((artifact: any) => artifact.type === "quality_ledger") as any;
  const plan = parseArtifactJson(planArtifact?.content);
  const quality = parseArtifactJson(qualityArtifact?.content);
  const runSnapshot = parseArtifactJson(currentRun?.inputSnapshot);
  const privateContextSnapshot = runSnapshot?.privateContext as Record<string, unknown> | undefined;
  const privateMemoryTitles = privateContextTitles(privateContextSnapshot?.memories, "title");
  const privatePackTitles = privateContextTitles(privateContextSnapshot?.contextPacks, "name");

  return (
    <div className="min-h-screen bg-[#070b16] text-slate-100 selection:bg-cyan-400/20">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/3 h-[32rem] w-[32rem] rounded-full bg-cyan-500/[0.07] blur-[130px]" />
        <div className="absolute bottom-0 -right-20 h-[28rem] w-[28rem] rounded-full bg-violet-500/[0.07] blur-[120px]" />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col gap-5 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <button onClick={() => setLocation("/chat")} className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to Glow
            </button>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 shadow-[0_0_30px_rgba(34,211,238,0.12)]">
                <BrainCircuit className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200/75">Glow Agents V1.2</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Gemini-first evidence workflows, guided by your Sentinels.</h1>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-sm text-slate-300">
              <span className="font-medium text-white">{usageQuery.data?.remaining ?? 0}</span> of {usageQuery.data?.limit ?? 0} runs left this month
            </div>
            <Button onClick={() => setView("my-agents")} variant="outline" className="border-white/15 bg-white/[0.035] text-white hover:bg-white/10">
              <Bot className="mr-2 h-4 w-4" /> My Agents
            </Button>
            <Button onClick={() => setView("context-library")} variant="outline" className="border-white/15 bg-white/[0.035] text-white hover:bg-white/10">
              <BookOpen className="mr-2 h-4 w-4" /> Context Library
            </Button>
            <Button onClick={() => setView("new-run")} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300">
              <Plus className="mr-2 h-4 w-4" /> New run
            </Button>
          </div>
        </header>

        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Agents workspace">
          {([
            ["discover", "Discover"],
            ["my-agents", "My Agents"],
            ["context-library", "Context Library"],
            ["new-run", "New Run"],
          ] as const).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={view === key} onClick={() => setView(key)} className={`rounded-full px-4 py-2 text-sm transition ${view === key ? "bg-white text-slate-950 shadow-lg" : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]"}`}>
              {label}
            </button>
          ))}
        </div>

        <section className="mb-7 grid gap-3 rounded-2xl border border-emerald-300/15 bg-emerald-500/[0.055] p-4 sm:grid-cols-[auto_1fr] sm:items-center">
          <ShieldCheck className="h-6 w-6 text-emerald-300" />
          <p className="text-sm leading-6 text-emerald-50/90"><strong className="font-semibold text-emerald-200">V1 safety boundary:</strong> Agent runs create plans, analyses, and reports only. They cannot sign in to outside services, send messages, make purchases, publish, schedule work, or take external action without you.</p>
        </section>

        {view === "discover" && (
          <div className="space-y-8">
            <section>
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-white">Choose a focused Agent</h2>
                  <p className="mt-1 text-sm text-slate-400">Each run creates an inspectable plan, gathers bounded critiques, and leaves an evidence and quality trail for review.</p>
                </div>
                <span className="hidden text-sm text-slate-500 sm:block">Gemini-first · controlled evidence workflow</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {templates.map((template) => (
                  <button key={template.id} onClick={() => chooseTemplate(template)} className={`group min-h-[245px] rounded-2xl border bg-gradient-to-br p-5 text-left transition duration-200 hover:-translate-y-1 hover:shadow-2xl ${accentClasses(template.accent)}`}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-xl text-white ring-1 ring-white/10">{template.icon}</span>
                    <h3 className="mt-5 text-lg font-semibold text-white">{template.name}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{template.tagline}</p>
                    <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-white transition group-hover:text-cyan-100">Start a run <ArrowRight className="h-4 w-4" /></span>
                  </button>
                ))}
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <Card className="border-white/10 bg-white/[0.035] p-5 text-slate-100">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-semibold text-white">Recent runs</h2>
                    <p className="mt-1 text-sm text-slate-400">Open a run to inspect its steps, Sentinel perspectives, and final report.</p>
                  </div>
                  <button onClick={() => setView("my-agents")} className="text-sm text-cyan-200 hover:text-cyan-100">View all</button>
                </div>
                <div className="mt-4 space-y-2">
                  {(runsQuery.data ?? []).slice(0, 4).map((run: any) => {
                    const meta = statusMeta(run.status);
                    return <button key={run.uuid} onClick={() => goToRun(run.uuid)} className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-black/10 p-3 text-left transition hover:border-cyan-300/25 hover:bg-white/[0.055]">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.07] text-cyan-200"><FileText className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-white">{run.title}</span><span className="mt-0.5 block text-xs text-slate-500">{new Date(run.createdAt).toLocaleDateString()}</span></span>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${meta.className}`}>{meta.label}</span>
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    </button>;
                  })}
                  {!runsQuery.isLoading && (runsQuery.data ?? []).length === 0 && <p className="rounded-xl border border-dashed border-white/10 px-4 py-7 text-center text-sm text-slate-500">Your controlled Agent runs will appear here.</p>}
                </div>
              </Card>
              <Card className="border-white/10 bg-gradient-to-br from-violet-500/10 to-transparent p-5">
                <Sparkles className="h-5 w-5 text-violet-200" />
                <h2 className="mt-4 font-semibold text-white">What a run does</h2>
                <ol className="mt-3 space-y-3 text-sm leading-6 text-slate-300">
                  <li><span className="mr-2 text-violet-200">01</span> Creates an inspectable Gemini-led plan.</li>
                  <li><span className="mr-2 text-violet-200">02</span> Runs up to three bounded Sentinel critiques.</li>
                  <li><span className="mr-2 text-violet-200">03</span> Produces a report with a quality ledger for your review.</li>
                </ol>
              </Card>
            </section>
          </div>
        )}

        {view === "new-run" && selectedTemplate && (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="border-white/10 bg-white/[0.035] p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <button onClick={() => setView("discover")} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> All Agents</button>
                  <h2 className="text-xl font-semibold text-white">Run {selectedTemplate.name}</h2>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">{selectedTemplate.description}</p>
                </div>
                <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-100">Controlled run</span>
              </div>

              <div className="mt-6 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="agent-goal" className="text-sm text-slate-200">{selectedTemplate.inputLabel}</Label>
                  <Textarea id="agent-goal" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder={selectedTemplate.inputPlaceholder} className="min-h-32 border-white/12 bg-black/20 text-white placeholder:text-slate-600 focus-visible:ring-cyan-400" maxLength={4000} />
                  <p className="text-right text-xs text-slate-500">{goal.length}/4000</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="agent-context" className="text-sm text-slate-200">Helpful context <span className="font-normal text-slate-500">(optional)</span></Label>
                  <Textarea id="agent-context" value={context} onChange={(event) => setContext(event.target.value)} placeholder="Share constraints, audience details, options you are weighing, or source material you want considered." className="min-h-28 border-white/12 bg-black/20 text-white placeholder:text-slate-600 focus-visible:ring-cyan-400" maxLength={8000} />
                  <p className="text-right text-xs text-slate-500">{context.length}/8000</p>
                </div>
                <AgentContextSelector
                  memoryUuids={selectedMemoryUuids}
                  contextPackUuids={selectedContextPackUuids}
                  onMemoryUuidsChange={setSelectedMemoryUuids}
                  onContextPackUuidsChange={setSelectedContextPackUuids}
                  onManage={() => setView("context-library")}
                />
                <div className={`rounded-xl border p-4 ${webResearch ? "border-cyan-300/35 bg-cyan-400/[0.07]" : "border-white/10 bg-black/10"}`}>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan-400/10 text-cyan-200"><Globe2 className="h-4.5 w-4.5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <Label htmlFor="web-research" className="cursor-pointer text-sm font-medium text-white">Use cited public-web research</Label>
                          <p className="mt-1 text-xs leading-5 text-slate-400">One bounded, read-only search step. Glow retains up to five validated sources and shows exactly what was cited.</p>
                        </div>
                        <Switch id="web-research" checked={webResearch} disabled={!canUseWebResearch} onCheckedChange={setWebResearch} aria-label="Use cited public-web research" className="data-[state=checked]:bg-cyan-400" />
                      </div>
                      {canUseWebResearch ? <p className="mt-3 text-xs leading-5 text-cyan-100/80"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> No login, messaging, publishing, purchasing, or other external action is possible.</p> : <p className="mt-3 text-xs leading-5 text-slate-500"><LockKeyhole className="mr-1 inline h-3.5 w-3.5" /> Available with Pro or Studio. Free runs remain private and use only your supplied context.</p>}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex flex-wrap items-end justify-between gap-2"><Label className="text-sm text-slate-200">Sentinel perspectives</Label><span className="text-xs text-slate-500">Choose up to 3 · {selectedSentinelIds.length}/3 selected</span></div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {sentinels.map((sentinel) => {
                      const selected = selectedSentinelIds.includes(sentinel.id);
                      const locked = isFree && !FREE_SENTINEL_SLUGS.has(sentinel.slug);
                      return <button key={sentinel.id} type="button" disabled={locked} onClick={() => toggleSentinel(sentinel)} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? "border-cyan-300/60 bg-cyan-400/10" : locked ? "cursor-not-allowed border-white/5 bg-white/[0.015] opacity-45" : "border-white/10 bg-black/10 hover:border-white/25"}`}>
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-base" style={selected ? { boxShadow: `0 0 16px ${sentinel.primaryColor ?? "#67e8f9"}55` } : undefined}>{sentinel.symbolEmoji || "✦"}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-white">{sentinel.name}</span><span className="block text-xs text-slate-500">{locked ? "Pro / Studio" : selected ? "Included" : "Available"}</span></span>
                        {locked ? <LockKeyhole className="h-4 w-4 text-slate-500" /> : selected ? <CheckCircle2 className="h-4 w-4 text-cyan-200" /> : null}
                      </button>;
                    })}
                  </div>
                  {isFree && <p className="mt-3 text-xs leading-5 text-slate-500">Free includes your available Sentinel perspectives. Upgrade to Pro or Studio to use the full council and receive more Agent runs.</p>}
                </div>
                <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                  <Button variant="outline" onClick={() => setView("discover")} className="border-white/15 bg-transparent text-white hover:bg-white/10">Cancel</Button>
                  <Button onClick={launchRun} disabled={startRun.isPending || (usageQuery.data?.remaining ?? 0) < 1} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:bg-slate-600 disabled:text-slate-300">
                    {startRun.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4 fill-current" />} Start controlled run
                  </Button>
                </div>
              </div>
            </Card>
            <aside className="space-y-4">
              <Card className="border-cyan-300/15 bg-cyan-500/[0.055] p-5"><ShieldCheck className="h-5 w-5 text-cyan-200" /><h3 className="mt-3 font-medium text-white">Review before external action</h3><p className="mt-2 text-sm leading-6 text-slate-300">Your report is a draft for you to inspect. V1 does not connect to accounts, browse as you, send messages, publish, or schedule anything.</p></Card>
              <Card className="border-white/10 bg-white/[0.035] p-5"><Clock3 className="h-5 w-5 text-violet-200" /><h3 className="mt-3 font-medium text-white">Run history is yours</h3><p className="mt-2 text-sm leading-6 text-slate-400">Every plan, Sentinel contribution, and report is preserved in your private run timeline until you delete it.</p></Card>
            </aside>
          </div>
        )}

        {view === "my-agents" && (
          <div className="grid gap-6 xl:grid-cols-[1fr_330px]">
            <Card className="border-white/10 bg-white/[0.035] p-5 sm:p-7">
              <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-xl font-semibold text-white">My Agents</h2><p className="mt-1 text-sm text-slate-400">Save a personalized copy of a template, then launch a new controlled run whenever you need it.</p></div><Button onClick={() => setView("discover")} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300"><Plus className="mr-2 h-4 w-4" /> Browse templates</Button></div>
              <div className="mt-6 space-y-3">
                {(myAgentsQuery.data ?? []).map((agent: any) => <div key={agent.uuid} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/10 p-4 sm:flex-row sm:items-center"><div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-200"><Bot className="h-5 w-5" /></div><div className="min-w-0 flex-1"><h3 className="truncate font-medium text-white">{agent.name}</h3><p className="mt-0.5 line-clamp-2 text-sm text-slate-400">{agent.description}</p></div><div className="flex gap-2"><Button size="sm" onClick={() => { setTemplateId(agent.templateId); setSelectedSentinelIds([]); setView("new-run"); }} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300">Run</Button><Button size="icon" variant="outline" aria-label={`Remove ${agent.name}`} onClick={() => archiveAgent.mutate({ uuid: agent.uuid })} className="border-white/10 bg-transparent text-slate-400 hover:bg-red-500/10 hover:text-red-200"><Trash2 className="h-4 w-4" /></Button></div></div>)}
                {!myAgentsQuery.isLoading && (myAgentsQuery.data ?? []).length === 0 && <div className="rounded-xl border border-dashed border-white/12 p-8 text-center"><Bot className="mx-auto h-7 w-7 text-slate-600" /><p className="mt-3 text-sm text-slate-400">No saved Agents yet.</p><p className="mt-1 text-xs text-slate-500">Pro and Studio members can save personal copies from a template.</p></div>}
              </div>
            </Card>
            <Card className="border-white/10 bg-gradient-to-br from-violet-500/10 to-transparent p-5"><Sparkles className="h-5 w-5 text-violet-200" /><h3 className="mt-4 font-semibold text-white">Save an Agent</h3><p className="mt-2 text-sm leading-6 text-slate-400">Choose a template on the Discover screen, then give the reusable setup a name below. Your goal and context remain individual to each run.</p><div className="mt-5 space-y-3"><Label htmlFor="save-agent-template" className="text-sm text-slate-300">Template</Label><select id="save-agent-template" value={templateId ?? ""} onChange={(event) => { setTemplateId(event.target.value); setSelectedSentinelIds([]); }} className="h-10 w-full rounded-md border border-white/12 bg-black/20 px-3 text-sm text-white"><option value="" disabled>Select a template</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select><Label htmlFor="agent-name" className="text-sm text-slate-300">Agent name</Label><Input id="agent-name" value={savedAgentName} onChange={(event) => setSavedAgentName(event.target.value)} placeholder="e.g. My strategy partner" className="border-white/12 bg-black/20 text-white placeholder:text-slate-600" maxLength={120} /><Button disabled={!selectedTemplate || savedAgentName.trim().length < 2 || saveAgent.isPending || isFree} onClick={() => selectedTemplate && saveAgent.mutate({ templateId: selectedTemplate.id, name: savedAgentName.trim() })} className="w-full bg-violet-300 text-slate-950 hover:bg-violet-200 disabled:bg-slate-600 disabled:text-slate-300">{isFree ? "Pro or Studio required" : "Save Agent"}</Button></div></Card>
          </div>
        )}

        {view === "context-library" && <AgentContextLibrary onBack={() => setView("discover")} />}

        {view === "run-detail" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4"><button onClick={() => setView("discover")} className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> All Agents</button>{currentRun && <div className="flex gap-2">{RUNNING_STATUSES.has(currentRun.status) && <Button variant="outline" onClick={() => cancelRun.mutate({ uuid: currentRun.uuid })} disabled={cancelRun.isPending} className="border-amber-300/25 bg-amber-500/[0.08] text-amber-100 hover:bg-amber-500/[0.15]"><X className="mr-2 h-4 w-4" /> Cancel run</Button>}<Button variant="outline" onClick={() => deleteRun.mutate({ uuid: currentRun.uuid })} disabled={deleteRun.isPending} className="border-red-300/20 bg-red-500/[0.06] text-red-100 hover:bg-red-500/[0.14]"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button></div>}</div>
            {runDetailQuery.isLoading && <AgentLoading />}
            {currentRun && <>
              {(() => { const meta = statusMeta(currentRun.status); return <Card className="border-white/10 bg-white/[0.035] p-5 sm:p-7"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="mb-3 flex items-center gap-2"><span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${meta.className}`}>{meta.label}</span>{RUNNING_STATUSES.has(currentRun.status) && <Loader2 className="h-4 w-4 animate-spin text-cyan-200" />}</div><h2 className="max-w-4xl text-xl font-semibold leading-8 text-white sm:text-2xl">{currentRun.title}</h2><p className="mt-2 max-w-4xl text-sm leading-6 text-slate-400">{currentRun.currentStep}</p></div><div className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-right text-xs text-slate-500">{new Date(currentRun.createdAt).toLocaleString()}<br />{currentRun.model}</div></div></Card>; })()}
              {currentRun.status === "failed" && <Card className="border-red-400/20 bg-red-500/[0.06] p-5"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-200" /><div><h3 className="font-medium text-red-100">This run did not complete</h3><p className="mt-1 text-sm leading-6 text-red-100/75">{currentRun.errorMessage || "You can safely start a new controlled run."}</p></div></div></Card>}
              {(plan || quality || privateMemoryTitles.length > 0 || privatePackTitles.length > 0) && <div className="grid gap-4 lg:grid-cols-2">
                {plan && <Card className="border-violet-300/15 bg-violet-500/[0.045] p-5"><div className="flex items-center gap-2"><BrainCircuit className="h-4 w-4 text-violet-200" /><h3 className="font-medium text-white">Inspectable execution plan</h3></div><p className="mt-2 text-sm leading-6 text-slate-300">{typeof plan.objective === "string" ? plan.objective : "Your Agent planned this run before analysis."}</p>{stringList(plan.assumptions).length > 0 && <div className="mt-4"><p className="text-xs font-medium uppercase tracking-wide text-violet-200/80">Assumptions to verify</p><ul className="mt-2 space-y-1 text-xs leading-5 text-slate-400">{stringList(plan.assumptions).slice(0, 4).map((item) => <li key={item}>• {item}</li>)}</ul></div>}</Card>}
                {quality && <Card className="border-emerald-300/15 bg-emerald-500/[0.045] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-200" /><h3 className="font-medium text-white">Gemini quality ledger</h3></div><span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-xs font-medium capitalize text-emerald-100">{typeof quality.confidence === "string" ? quality.confidence : "review"} confidence</span></div><p className="mt-3 text-sm text-slate-300"><span className="font-medium text-white">Evidence coverage:</span> {typeof quality.evidenceCoverage === "number" ? `${quality.evidenceCoverage}%` : "Not available"}</p>{stringList(quality.unresolvedQuestions).length > 0 && <div className="mt-3"><p className="text-xs font-medium uppercase tracking-wide text-emerald-200/80">Open questions</p><ul className="mt-2 space-y-1 text-xs leading-5 text-slate-400">{stringList(quality.unresolvedQuestions).slice(0, 3).map((item) => <li key={item}>• {item}</li>)}</ul></div>}</Card>}
                {(privateMemoryTitles.length > 0 || privatePackTitles.length > 0) && <Card className="border-cyan-300/15 bg-cyan-500/[0.045] p-5"><div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-cyan-200" /><h3 className="font-medium text-white">Private context used</h3></div><p className="mt-2 text-sm leading-6 text-slate-300">This run used only the items you explicitly selected when it began. Their stored snapshot remains private to this run.</p>{privateMemoryTitles.length > 0 && <div className="mt-3"><p className="text-xs font-medium uppercase tracking-wide text-cyan-200/80">Memories</p><p className="mt-1 text-xs leading-5 text-slate-400">{privateMemoryTitles.join(" · ")}</p></div>}{privatePackTitles.length > 0 && <div className="mt-3"><p className="text-xs font-medium uppercase tracking-wide text-cyan-200/80">Context packs</p><p className="mt-1 text-xs leading-5 text-slate-400">{privatePackTitles.join(" · ")}</p></div>}<p className="mt-3 text-xs leading-5 text-slate-500">Disable or delete items to prevent future use; delete this run to remove its stored snapshot.</p></Card>}
              </div>}
              <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
                <Card className="border-white/10 bg-white/[0.035] p-5"><h3 className="font-semibold text-white">Run timeline</h3><div className="mt-5 space-y-1">{(runDetail.steps ?? []).map((step: any, index: number) => <div key={step.uuid} className="relative flex gap-3 py-3"><div className="flex flex-col items-center"><span className={`grid h-7 w-7 place-items-center rounded-full border text-xs ${step.status === "completed" ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-200" : step.status === "failed" ? "border-red-300/30 bg-red-500/10 text-red-200" : "border-cyan-300/30 bg-cyan-500/10 text-cyan-200"}`}>{step.status === "completed" ? <CheckCircle2 className="h-4 w-4" /> : index + 1}</span>{index < (runDetail.steps ?? []).length - 1 && <span className="mt-1 h-full w-px bg-white/10" />}</div><div className="min-w-0 pb-3"><p className="text-sm font-medium text-white">{step.title}</p><p className="mt-0.5 text-xs text-slate-500">{step.sentinelName ? `${step.sentinelName} · ` : ""}{step.status}</p>{step.output && <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-400">{step.output}</p>}</div></div>)}{(runDetail.steps ?? []).length === 0 && <p className="text-sm text-slate-500">Preparing your first step…</p>}</div></Card>
                <Card className="border-white/10 bg-white/[0.035] p-5 sm:p-7"><div className="flex items-center gap-2"><FileText className="h-5 w-5 text-cyan-200" /><h3 className="font-semibold text-white">Reviewable report</h3></div>{reportArtifact?.content ? <div className="prose prose-invert prose-slate mt-5 max-w-none prose-headings:text-white prose-p:text-slate-300 prose-li:text-slate-300 prose-strong:text-white"><LazyStreamdown>{reportArtifact.content}</LazyStreamdown></div> : <div className="mt-5 rounded-xl border border-dashed border-white/10 p-7 text-sm leading-6 text-slate-500">{RUNNING_STATUSES.has(currentRun.status) ? "Your report will appear here as soon as the synthesis step completes." : "No report is available for this run."}</div>}{(runDetail.sources ?? []).length > 0 && <div className="mt-6 rounded-xl border border-cyan-300/15 bg-cyan-500/[0.045] p-4"><div className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-cyan-200" /><h4 className="text-sm font-medium text-cyan-50">Validated public sources</h4></div><p className="mt-1 text-xs leading-5 text-slate-400">Only sources returned by the approved read-only research step appear here.</p><ol className="mt-3 space-y-2">{runDetail.sources.map((source: any) => <li key={source.uuid} className="flex gap-2 text-sm"><span className="mt-0.5 shrink-0 font-mono text-xs text-cyan-200">[{source.citationKey}]</span><a href={source.url} target="_blank" rel="noreferrer noopener" className="min-w-0 text-slate-300 underline decoration-cyan-300/40 underline-offset-4 hover:text-cyan-100"><span className="inline-flex items-center gap-1">{source.title}<ExternalLink className="h-3 w-3 shrink-0" /></span><span className="ml-1 text-xs text-slate-500">{source.domain}</span></a></li>)}</ol></div>}<p className="mt-7 border-t border-white/10 pt-4 text-xs leading-5 text-slate-500"><ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-300" /> This is a decision-support draft. Validate important facts before acting outside Glow.</p></Card>
              </div>
              {reportArtifact?.content && ["awaiting_review", "completed"].includes(currentRun.status) && <Card className="border-violet-300/20 bg-gradient-to-br from-violet-500/[0.09] to-transparent p-5 sm:p-6"><div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex items-center gap-2"><RotateCcw className="h-4 w-4 text-violet-200" /><h3 className="font-semibold text-white">Refine this result</h3></div><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Start a new, durable Agent run from this report. Refinement stays inside Glow; it cannot take external action. Add cited public-web research again only if you explicitly opt in.</p><p className="mt-2 max-w-2xl text-xs leading-5 text-violet-100/75">Private memories and context packs never carry over automatically. This refinement receives the prior report as reference, which may contain information reflected from the earlier run.</p></div><span className="shrink-0 rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-xs font-medium text-violet-100">Creates a new run</span></div><div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]"><div><Label htmlFor="refinement-instruction" className="text-sm text-slate-200">What should improve?</Label><Textarea id="refinement-instruction" value={refinementInstruction} onChange={(event) => setRefinementInstruction(event.target.value)} placeholder="For example: compare the recommendation against a smaller budget and make the risks more concrete." className="mt-2 min-h-24 border-white/12 bg-black/20 text-white placeholder:text-slate-600 focus-visible:ring-violet-300" maxLength={2000} /><p className="mt-1 text-right text-xs text-slate-500">{refinementInstruction.length}/2000</p></div><div className="flex flex-col justify-end gap-3"><div className="rounded-xl border border-white/10 bg-black/15 p-3"><div className="flex items-center justify-between gap-3"><Label htmlFor="refinement-web-research" className="text-xs leading-5 text-slate-300">Use cited web research again</Label><Switch id="refinement-web-research" checked={refinementWebResearch} disabled={!canUseWebResearch} onCheckedChange={setRefinementWebResearch} aria-label="Use cited public-web research in refinement" className="data-[state=checked]:bg-violet-300" /></div>{!canUseWebResearch && <p className="mt-2 text-[11px] leading-4 text-slate-500">Pro or Studio required.</p>}</div><Button onClick={() => refineRun.mutate({ uuid: currentRun.uuid, instruction: refinementInstruction.trim(), webResearch: refinementWebResearch })} disabled={refinementInstruction.trim().length < 10 || refineRun.isPending || (usageQuery.data?.remaining ?? 0) < 1} className="bg-violet-300 text-slate-950 hover:bg-violet-200 disabled:bg-slate-600 disabled:text-slate-300">{refineRun.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />} Refine safely</Button></div></div></Card>}
            </>}
            {!runDetailQuery.isLoading && !currentRun && <Card className="border-white/10 bg-white/[0.035] p-8 text-center"><p className="text-slate-400">That Agent run is no longer available.</p><Button onClick={() => setView("discover")} className="mt-4 bg-cyan-400 text-slate-950 hover:bg-cyan-300">Return to Agents</Button></Card>}
          </div>
        )}
      </div>
    </div>
  );
}
