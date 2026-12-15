import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, ChevronRight, CircleAlert, Loader2, MessageSquare, Shield, Sparkles, Target } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import NotFound from "@/pages/NotFound";

type BriefOption = {
  optionId?: number;
  label: string;
  strongestCase: string;
  risks: string[];
  conditionsForSuccess: string[];
};

type DecisionBriefData = {
  schemaVersion: 1;
  decisionStatement: string;
  options: BriefOption[];
  keyDisagreements: Array<{ topic: string; positions: Array<{ sentinelId: number; position: string }> }>;
  recommendation: { optionId?: number; optionLabel: string; rationale: string; confidence: number };
  minorityOpinion?: string;
  nextAction?: string;
  suggestedReviewAt?: string;
};

function formatReviewDate(value?: string | Date | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function confidenceLabel(value: number) {
  if (value >= 0.8) return "High confidence";
  if (value >= 0.6) return "Moderate confidence";
  return "Low confidence";
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4 text-cyan-200">
        {icon}
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function DecisionBrief() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams<{ uuid: string }>();
  const [, navigate] = useLocation();
  const uuid = params.uuid ?? "";
  const decisionQuery = trpc.decisions.get.useQuery(
    { uuid },
    { enabled: Boolean(user && uuid), retry: false, staleTime: 30_000 },
  );
  const rebuildBrief = trpc.decisions.rebuildBrief.useMutation({
    onSuccess: () => decisionQuery.refetch(),
  });

  useEffect(() => {
    const decision = decisionQuery.data?.decision;
    if (decision) trackEvent("decision_brief_viewed", { decision_id: decision.uuid, status: decision.status });
  }, [decisionQuery.data?.decision]);

  if (authLoading || decisionQuery.isLoading) {
    return <div className="min-h-screen bg-[#0a0b14] flex items-center justify-center"><Loader2 className="w-7 h-7 text-cyan-300 animate-spin" /></div>;
  }
  if (!user || decisionQuery.isError || !decisionQuery.data?.decision) return <NotFound />;

  const { decision, sessions } = decisionQuery.data;
  const brief = (decision.briefJson ?? null) as DecisionBriefData | null;
  const latestSession = sessions?.[0];
  const completedSession = sessions?.find((session) => session.status === "completed");
  const isPending = decision.status === "draft" || decision.status === "deliberating" || !brief;

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-[#0a0b14] text-white">
        <div className="max-w-5xl mx-auto px-4 py-7 sm:px-8 sm:py-12">
          <div className="flex items-start justify-between gap-4 mb-8">
            <div className="flex items-start gap-3 min-w-0">
              <Link href="/round-table">
                <Button variant="ghost" size="icon" className="text-white/50 hover:text-white shrink-0"><ArrowLeft className="w-4 h-4" /></Button>
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-[0.18em]"><Sparkles className="w-3.5 h-3.5" /> Decision Brief</div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 break-words">{decision.title}</h1>
                <p className="text-xs text-white/35 mt-2">Private Decision · {decision.status.replaceAll("_", " ")}</p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-white/35 shrink-0"><Shield className="w-4 h-4 text-cyan-300/70" /> Private by default</div>
          </div>

          {isPending ? (
            <div className="space-y-5">
              <section className="rounded-2xl border border-cyan-500/25 bg-cyan-950/20 p-5 sm:p-7">
                <div className="flex items-center gap-2 text-cyan-200 text-sm font-semibold"><CircleAlert className="w-4 h-4" /> The council is still working</div>
                <p className="text-lg sm:text-xl text-white/85 leading-relaxed mt-4">{decision.question}</p>
                {decision.context && <p className="text-sm text-white/45 leading-relaxed mt-4">{decision.context}</p>}
                <p className="text-sm text-white/50 mt-5">Your Decision stays private while the council prepares its brief.</p>
                {rebuildBrief.isError && (
                  <p role="alert" className="text-sm text-red-300/85 mt-4">{rebuildBrief.error?.message || "The Brief could not be built. Please try again."}</p>
                )}
                {decision.status === "deliberating" && completedSession && (
                  <Button
                    onClick={() => rebuildBrief.mutate({ uuid: decision.uuid })}
                    disabled={rebuildBrief.isPending}
                    className="mt-5 bg-gradient-to-r from-cyan-500 to-indigo-500"
                  >
                    {rebuildBrief.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                    {rebuildBrief.isPending ? "Building…" : "Build the Brief"}
                  </Button>
                )}
                <Button onClick={() => navigate(`/round-table?decision=${decision.uuid}`)} className="mt-5 bg-gradient-to-r from-cyan-500 to-indigo-500"><ArrowRight className="w-4 h-4 mr-2" /> Return to Round Table</Button>
              </section>
            </div>
          ) : (
            <div className="space-y-5">
              <section className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/35 to-indigo-950/25 p-5 sm:p-7">
                <p className="text-xs uppercase tracking-[0.16em] text-cyan-300/75 font-semibold">The decision</p>
                <h2 className="text-xl sm:text-2xl font-semibold text-white/95 leading-snug mt-3">{brief.decisionStatement}</h2>
                <p className="text-sm text-white/60 leading-relaxed mt-4">{decision.question}</p>
                {decision.context && <div className="mt-5 pt-4 border-t border-white/10"><p className="text-[11px] uppercase tracking-[0.14em] text-white/35 font-semibold">Context</p><p className="text-sm text-white/60 leading-relaxed mt-2">{decision.context}</p></div>}
              </section>

              <Section title="Recommendation" icon={<Target className="w-4 h-4" />}>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div><p className="text-xl font-semibold text-white/95">{brief.recommendation.optionLabel}</p><p className="text-sm text-white/60 leading-relaxed mt-3 max-w-2xl">{brief.recommendation.rationale}</p></div>
                  <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-4 py-3 sm:min-w-[150px] shrink-0"><p className="text-2xl font-bold text-cyan-200">{Math.round(brief.recommendation.confidence * 100)}%</p><p className="text-xs text-cyan-100/60 mt-1">{confidenceLabel(brief.recommendation.confidence)}</p></div>
                </div>
              </Section>

              <Section title="Options" icon={<ChevronRight className="w-4 h-4" />}>
                <div className="space-y-4">
                  {brief.options.map((option) => (
                    <article key={`${option.optionId ?? option.label}`} className="rounded-xl border border-white/10 bg-black/10 p-4">
                      <h3 className="font-semibold text-white/90">{option.label}</h3>
                      <p className="text-sm text-white/65 leading-relaxed mt-2">{option.strongestCase}</p>
                      <div className="grid sm:grid-cols-2 gap-4 mt-4">
                        <div><p className="text-[11px] uppercase tracking-[0.12em] text-amber-300/70 font-semibold">Risks</p><ul className="mt-2 space-y-1.5 text-xs text-white/55">{option.risks.map((risk) => <li key={risk} className="flex gap-2"><span className="text-amber-300/70">•</span>{risk}</li>)}</ul></div>
                        <div><p className="text-[11px] uppercase tracking-[0.12em] text-emerald-300/70 font-semibold">Conditions for success</p><ul className="mt-2 space-y-1.5 text-xs text-white/55">{option.conditionsForSuccess.map((condition) => <li key={condition} className="flex gap-2"><span className="text-emerald-300/70">•</span>{condition}</li>)}</ul></div>
                      </div>
                    </article>
                  ))}
                </div>
              </Section>

              {brief.keyDisagreements.length > 0 && <Section title="Where the council disagreed" icon={<MessageSquare className="w-4 h-4" />}><div className="space-y-4">{brief.keyDisagreements.map((disagreement) => <article key={disagreement.topic} className="border-l-2 border-indigo-400/50 pl-4"><h3 className="font-semibold text-white/85">{disagreement.topic}</h3><div className="mt-2 space-y-2">{disagreement.positions.map((position) => <p key={`${position.sentinelId}-${position.position}`} className="text-sm text-white/55 leading-relaxed"><span className="text-cyan-200/75 font-mono text-xs mr-2">Sentinel {position.sentinelId}</span>{position.position}</p>)}</div></article>)}</div></Section>}

              {brief.minorityOpinion && <Section title="Minority opinion" icon={<CircleAlert className="w-4 h-4" />}><p className="text-sm text-white/65 leading-relaxed">{brief.minorityOpinion}</p></Section>}

              <div className="grid sm:grid-cols-2 gap-5">
                <Section title="Next action" icon={<CheckCircle2 className="w-4 h-4" />}><p className="text-sm text-white/70 leading-relaxed">{brief.nextAction || "Choose the option that best fits your current constraints."}</p></Section>
                <Section title="Suggested review" icon={<Calendar className="w-4 h-4" />}><p className="text-sm text-white/70">{formatReviewDate(brief.suggestedReviewAt) || "Set a review date after recording your choice."}</p></Section>
              </div>

              {latestSession && <details className="rounded-2xl border border-white/10 bg-white/[0.025] px-5 py-4"><summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-white/70"><span>View full transcript</span><ChevronRight className="w-4 h-4 text-white/35" /></summary><div className="pt-4"><p className="text-xs text-white/40 mb-3">The full Round Table remains available separately from this Brief.</p><Link href={`/round-table?session=${latestSession.id}`}><Button variant="outline" className="border-white/15 text-white/70 hover:text-white"><MessageSquare className="w-4 h-4 mr-2" /> Open Round Table session <ArrowRight className="w-4 h-4 ml-2" /></Button></Link></div></details>}
            </div>
          )}
        </div>
      </main>
    </DashboardLayout>
  );
}
