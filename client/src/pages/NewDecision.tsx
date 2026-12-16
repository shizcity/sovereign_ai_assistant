import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Sparkles, Users, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DECISION_TYPES = [
  { value: "career", label: "Career" },
  { value: "business", label: "Business" },
  { value: "relationships", label: "Relationships" },
  { value: "money", label: "Money" },
  { value: "creative", label: "Creative" },
  { value: "personal", label: "Personal" },
];

type OptionDraft = { id: number; label: string; description: string };

export default function NewDecision() {
  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { data: sentinels = [], isLoading: sentinelsLoading } = trpc.sentinels.list.useQuery(undefined, {
    enabled: Boolean(user),
    staleTime: 300_000,
  });
  const createDecision = trpc.decisions.createDraft.useMutation({
    onSuccess: (decision) => {
      toast.success("Decision created. Convene your council next.");
      navigate(`/round-table?decision=${decision.uuid}`);
    },
    onError: (error) => toast.error(error.message || "Could not create your Decision."),
  });

  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [context, setContext] = useState("");
  const [decisionType, setDecisionType] = useState("personal");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [options, setOptions] = useState<OptionDraft[]>([
    { id: 1, label: "", description: "" },
    { id: 2, label: "", description: "" },
  ]);

  const canSubmit = title.trim().length >= 2 && question.trim().length >= 10 && selectedIds.length >= 2 && !createDecision.isPending;
  const selectedSentinels = useMemo(
    () => sentinels.filter((sentinel: any) => selectedIds.includes(sentinel.id)),
    [sentinels, selectedIds],
  );

  const toggleSentinel = (id: number) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((selectedId) => selectedId !== id)
      : current.length < 6 ? [...current, id] : current);
  };

  const updateOption = (id: number, field: "label" | "description", value: string) => {
    setOptions((current) => current.map((option) => option.id === id ? { ...option, [field]: value } : option));
  };

  const addOption = () => {
    if (options.length >= 6) return;
    setOptions((current) => [...current, { id: Date.now(), label: "", description: "" }]);
  };

  const removeOption = (id: number) => {
    if (options.length <= 2) return;
    setOptions((current) => current.filter((option) => option.id !== id));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    createDecision.mutate({
      title: title.trim(),
      question: question.trim(),
      context: context.trim() || null,
      decisionType,
      options: options
        .filter((option) => option.label.trim())
        .map((option, index) => ({
          label: option.label.trim(),
          description: option.description.trim() || null,
          sortOrder: index,
        })),
    });
  };

  if (authLoading) {
    return <div className="min-h-screen bg-[#0a0b14]" aria-busy="true" aria-label="Loading New Decision" />;
  }

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-[#0a0b14] text-white">
        <div className="max-w-5xl mx-auto px-4 py-8 sm:px-8 sm:py-12">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/decisions">
              <Button variant="ghost" size="icon" className="text-white/50 hover:text-white">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-[0.18em]">
                <Sparkles className="w-3.5 h-3.5" /> New Decision
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">What are you deciding?</h1>
              <p className="text-sm text-white/45 mt-2 max-w-2xl">Give the council enough context to challenge your assumptions, compare options, and help you take the next step.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            <div className="space-y-6">
              <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-5">
                <div>
                  <Label htmlFor="decision-title" className="text-white/75">Decision name</Label>
                  <Input
                    id="decision-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Decide whether to accept the new role"
                    maxLength={180}
                    className="mt-2 bg-white/5 border-white/12 text-white placeholder:text-white/25"
                  />
                </div>
                <div>
                  <Label htmlFor="decision-question" className="text-white/75">The question</Label>
                  <Textarea
                    id="decision-question"
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="What do you need to decide? Make it specific enough for the council to reason about."
                    maxLength={5000}
                    className="mt-2 min-h-[130px] resize-y bg-white/5 border-white/12 text-white placeholder:text-white/25"
                  />
                  <p className="text-xs text-white/30 mt-2">{question.trim().length < 10 ? `${10 - question.trim().length} more characters needed` : `${question.trim().length} characters`}</p>
                </div>
                <div>
                  <Label htmlFor="decision-context" className="text-white/75">Context <span className="text-white/30 font-normal">(optional)</span></Label>
                  <Textarea
                    id="decision-context"
                    value={context}
                    onChange={(event) => setContext(event.target.value)}
                    placeholder="What constraints, facts, or priorities should the Sentinels know?"
                    maxLength={10000}
                    className="mt-2 min-h-[110px] resize-y bg-white/5 border-white/12 text-white placeholder:text-white/25"
                  />
                </div>
                <div>
                  <Label className="text-white/75">Decision type</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {DECISION_TYPES.map((type) => (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => setDecisionType(type.value)}
                        className={`rounded-full px-3 py-1.5 text-xs border transition-colors ${decisionType === type.value ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200" : "border-white/10 bg-white/[0.03] text-white/45 hover:text-white/75 hover:border-white/25"}`}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <h2 className="font-semibold text-white/90">Options you are considering</h2>
                    <p className="text-xs text-white/40 mt-1">Optional. The council can add or refine options during deliberation.</p>
                  </div>
                  <button type="button" onClick={addOption} disabled={options.length >= 6} className="text-xs text-cyan-300 hover:text-cyan-200 disabled:opacity-30 flex items-center gap-1 shrink-0">
                    <Plus className="w-3.5 h-3.5" /> Add option
                  </button>
                </div>
                <div className="space-y-3">
                  {options.map((option, index) => (
                    <div key={option.id} className="rounded-xl border border-white/8 bg-black/10 p-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-white/25">{index + 1}</span>
                        <Input value={option.label} onChange={(event) => updateOption(option.id, "label", event.target.value)} placeholder={`Option ${index + 1}`} maxLength={180} className="bg-white/5 border-white/10 text-white placeholder:text-white/25 h-9" />
                        {options.length > 2 && <button type="button" onClick={() => removeOption(option.id)} className="text-white/25 hover:text-red-300" aria-label={`Remove option ${index + 1}`}><X className="w-4 h-4" /></button>}
                      </div>
                      <Input value={option.description} onChange={(event) => updateOption(option.id, "description", event.target.value)} placeholder="What makes this option attractive or difficult?" maxLength={5000} className="mt-2 bg-white/[0.03] border-white/8 text-white/70 placeholder:text-white/20 h-9 text-xs" />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="lg:sticky lg:top-6 space-y-4">
              <section className="rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-cyan-950/35 to-indigo-950/20 p-5">
                <div className="flex items-center gap-2 mb-1"><Users className="w-4 h-4 text-cyan-300" /><h2 className="font-semibold text-white/90">Build your council</h2></div>
                <p className="text-xs text-white/45 mb-4">Choose 2–6 Sentinels with different perspectives.</p>
                <div className="space-y-2">
                  {sentinelsLoading ? <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 text-cyan-300 animate-spin" /></div> : sentinels.map((sentinel: any) => {
                    const selected = selectedIds.includes(sentinel.id);
                    return (
                      <button key={sentinel.id} type="button" onClick={() => toggleSentinel(sentinel.id)} className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selected ? "border-cyan-400/50 bg-cyan-400/10" : "border-white/8 bg-white/[0.03] hover:border-white/20"}`}>
                        <span className="text-xl">{sentinel.symbolEmoji || "✦"}</span>
                        <span className="min-w-0 flex-1"><span className="block text-sm text-white/85 truncate">{sentinel.name}</span><span className="block text-[11px] text-white/35 truncate">{sentinel.archetype}</span></span>
                        {selected && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <p className={`text-xs mt-3 ${selectedIds.length >= 2 ? "text-cyan-300/70" : "text-amber-300/70"}`}>{selectedIds.length}/6 selected · minimum 2</p>
              </section>

              <section className="rounded-2xl border border-white/8 bg-white/[0.025] p-5">
                <h2 className="text-sm font-semibold text-white/75 mb-3">Your council</h2>
                {selectedSentinels.length === 0 ? <p className="text-xs text-white/35">Your selected perspectives will appear here.</p> : <div className="flex flex-wrap gap-2">{selectedSentinels.map((sentinel: any) => <span key={sentinel.id} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/65"><span>{sentinel.symbolEmoji || "✦"}</span>{sentinel.name}</span>)}</div>}
              </section>

              <Button type="submit" disabled={!canSubmit} className="w-full h-12 bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white font-semibold shadow-[0_0_24px_rgba(34,211,238,0.14)]">
                {createDecision.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating Decision…</> : <>Create & convene council <ArrowRight className="w-4 h-4 ml-2" /></>}
              </Button>
              <p className="text-[11px] text-white/30 text-center">Your Decision is private by default.</p>
            </aside>
          </form>
        </div>
      </main>
    </DashboardLayout>
  );
}
