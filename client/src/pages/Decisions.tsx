import { useMemo } from "react";
import { Archive, ArchiveRestore, ArrowRight, CheckCircle2, CircleAlert, Clock3, FileText, Loader2, Plus, Shield, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import NotFound from "@/pages/NotFound";

type DecisionStatus = "draft" | "deliberating" | "brief_ready" | "decided" | "in_progress" | "review_due" | "completed" | "archived";
type DecisionRow = {
  id: number;
  uuid: string;
  title: string;
  question: string;
  status: DecisionStatus;
  updatedAt: string | Date;
  createdAt: string | Date;
};

const ACTIVE_STATUSES: DecisionStatus[] = ["draft", "deliberating"];
const COMPLETED_STATUSES: DecisionStatus[] = ["brief_ready", "decided", "in_progress", "review_due", "completed"];

function statusLabel(status: DecisionStatus) {
  switch (status) {
    case "brief_ready": return "Brief ready";
    case "review_due": return "Review due";
    case "in_progress": return "In progress";
    default: return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

function statusClasses(status: DecisionStatus) {
  if (status === "brief_ready") return "border-cyan-400/25 bg-cyan-400/10 text-cyan-200";
  if (status === "deliberating") return "border-indigo-400/25 bg-indigo-400/10 text-indigo-200";
  if (status === "archived") return "border-white/10 bg-white/[0.04] text-white/45";
  return "border-white/10 bg-white/[0.04] text-white/60";
}

function formatDate(value: string | Date) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function EmptyState({ archived = false }: { archived?: boolean }) {
  return (
    <section className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-5 py-12 text-center sm:px-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-200">
        {archived ? <Archive className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
      </div>
      <h2 className="mt-5 text-lg font-semibold text-white/90">
        {archived ? "No archived Decisions" : "Your next decision starts here."}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/45">
        {archived
          ? "Decisions you archive will appear here. You can restore them at any time."
          : "Bring a question to the council, explore the tradeoffs, and leave with a clear Decision Brief."}
      </p>
      {!archived && <Link href="/new-decision"><Button className="mt-6 bg-gradient-to-r from-cyan-500 to-indigo-500"><Plus className="h-4 w-4" /> Create your first Decision</Button></Link>}
    </section>
  );
}

function DecisionCard({ decision, onArchive, onRestore, pending, viewerOnly = false }: {
  decision: DecisionRow;
  onArchive?: () => void;
  onRestore?: () => void;
  pending: boolean;
  viewerOnly?: boolean;
}) {
  const archived = decision.status === "archived";
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition-colors hover:border-cyan-400/25 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${statusClasses(decision.status)}`}>{statusLabel(decision.status)}</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-white/35"><Shield className="h-3 w-3 text-cyan-300/70" /> {viewerOnly ? "Shared · read-only" : "Private"}</span>
          </div>
          <h3 className="mt-3 break-words text-lg font-semibold text-white/90">{decision.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/50">{decision.question}</p>
        </div>
        <div className="hidden shrink-0 text-right text-xs text-white/30 sm:block">
          <p>Updated</p>
          <p className="mt-1 text-white/50">{formatDate(decision.updatedAt)}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
        <Link href={`/decision/${decision.uuid}`}>
          <Button size="sm" className="bg-gradient-to-r from-cyan-500 to-indigo-500">{decision.status === "brief_ready" ? "Read Decision Brief" : "Open Decision"}<ArrowRight className="h-3.5 w-3.5" /></Button>
        </Link>
        {!viewerOnly && archived ? (
          <Button size="sm" variant="outline" onClick={onRestore} disabled={pending} className="border-white/15 text-white/70 hover:text-white">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArchiveRestore className="h-3.5 w-3.5" />} Restore Decision
          </Button>
        ) : !viewerOnly ? (
          <Button size="sm" variant="ghost" onClick={onArchive} disabled={pending} className="text-white/45 hover:text-white">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />} Archive
          </Button>
        ) : null}
      </div>
    </article>
  );
}

export default function Decisions() {
  const { user, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const decisionsQuery = trpc.decisions.list.useQuery({ limit: 100, offset: 0 }, { enabled: Boolean(user), retry: false });
  const sharedQuery = trpc.decisions.sharedList.useQuery(undefined, { enabled: Boolean(user), retry: false });
  const archiveDecision = trpc.decisions.archive.useMutation({ onSuccess: () => utils.decisions.list.invalidate() });
  const restoreDecision = trpc.decisions.restore.useMutation({ onSuccess: () => utils.decisions.list.invalidate() });

  const decisions = (decisionsQuery.data ?? []) as unknown as DecisionRow[];
  const active = useMemo(() => decisions.filter((decision) => ACTIVE_STATUSES.includes(decision.status)), [decisions]);
  const completed = useMemo(() => decisions.filter((decision) => COMPLETED_STATUSES.includes(decision.status)), [decisions]);
  const archived = useMemo(() => decisions.filter((decision) => decision.status === "archived"), [decisions]);
  const mutationPending = archiveDecision.isPending || restoreDecision.isPending;

  if (authLoading || decisionsQuery.isLoading || sharedQuery.isLoading) {
    return <div className="min-h-screen bg-[#0a0b14] flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-cyan-300" /></div>;
  }
  if (!user) return <NotFound />;

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-[#0a0b14] text-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
          <header className="flex flex-col justify-between gap-5 border-b border-white/10 pb-7 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Decisions</div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Your Decisions</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/50">Move from an open question to a considered decision with help from your council.</p>
            </div>
            <Link href="/new-decision"><Button className="bg-gradient-to-r from-cyan-500 to-indigo-500"><Plus className="h-4 w-4" /> New Decision</Button></Link>
          </header>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-cyan-400/15 bg-cyan-400/[0.04] px-4 py-3 text-xs text-white/55"><Shield className="h-4 w-4 shrink-0 text-cyan-300" /><span><strong className="font-medium text-white/75">Private by default.</strong> Only you can view a Decision unless you choose to share it.</span></div>

          {decisionsQuery.isError ? (
            <section className="mt-8 rounded-2xl border border-red-400/20 bg-red-400/[0.05] p-6"><div className="flex items-center gap-2 text-red-200"><CircleAlert className="h-4 w-4" /> We could not load your Decisions</div><p className="mt-3 text-sm text-white/50">Please try again. Your Decisions have not been changed.</p><Button variant="outline" onClick={() => decisionsQuery.refetch()} className="mt-5 border-white/15 text-white/75">Try again</Button></section>
          ) : (
            <div className="mt-8 space-y-10">
              {sharedQuery.data && sharedQuery.data.length > 0 && <section><div className="mb-4 flex items-center gap-2"><Shield className="h-4 w-4 text-cyan-300" /><h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Shared with you</h2><span className="text-xs text-white/30">{sharedQuery.data.length}</span></div><div className="grid gap-4">{sharedQuery.data.map(({ decision }) => <DecisionCard key={decision.uuid} decision={decision as unknown as DecisionRow} pending={false} viewerOnly />)}</div></section>}
              {decisions.length === 0 ? <EmptyState /> : <>
              {active.length > 0 && <section><div className="mb-4 flex items-center gap-2"><Clock3 className="h-4 w-4 text-cyan-300" /><h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Active</h2><span className="text-xs text-white/30">{active.length}</span></div><div className="grid gap-4">{active.map((decision) => <DecisionCard key={decision.uuid} decision={decision} onArchive={() => archiveDecision.mutate({ uuid: decision.uuid })} onRestore={() => restoreDecision.mutate({ uuid: decision.uuid })} pending={mutationPending} />)}</div></section>}
              {completed.length > 0 && <section><div className="mb-4 flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-300" /><h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Completed</h2><span className="text-xs text-white/30">{completed.length}</span></div><div className="grid gap-4">{completed.map((decision) => <DecisionCard key={decision.uuid} decision={decision} onArchive={() => archiveDecision.mutate({ uuid: decision.uuid })} onRestore={() => restoreDecision.mutate({ uuid: decision.uuid })} pending={mutationPending} />)}</div></section>}
              {archived.length > 0 ? <section><div className="mb-4 flex items-center gap-2"><Archive className="h-4 w-4 text-white/45" /><h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/55">Archived</h2><span className="text-xs text-white/30">{archived.length}</span></div><div className="grid gap-4">{archived.map((decision) => <DecisionCard key={decision.uuid} decision={decision} onArchive={() => archiveDecision.mutate({ uuid: decision.uuid })} onRestore={() => restoreDecision.mutate({ uuid: decision.uuid })} pending={mutationPending} />)}</div></section> : <section className="rounded-2xl border border-dashed border-white/10 px-5 py-7 text-center"><FileText className="mx-auto h-5 w-5 text-white/25" /><p className="mt-3 text-sm text-white/40">No archived Decisions</p><p className="mt-1 text-xs text-white/25">Decisions you archive will appear here. You can restore them at any time.</p></section>}
              </>}
            </div>
          )}
        </div>
      </main>
    </DashboardLayout>
  );
}
