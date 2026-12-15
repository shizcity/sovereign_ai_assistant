import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useUpgradeToast } from "@/hooks/useUpgradeToast";
import { showAchievementToasts } from "@/hooks/useAchievementToast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, Sparkles, Wand2, X, Check,
  ChevronRight, Loader2, Crown, Zap
} from "lucide-react";
import { trackUpgradeClicked } from "@/lib/analytics";
import { InAppNudgeCard } from "@/components/InAppNudgeCard";

// ─── Types ───────────────────────────────────────────────────────────────────

interface CustomSentinel {
  id: number;
  name: string;
  slug: string;
  archetype: string;
  primaryFunction: string;
  personalityTraits: string;
  communicationStyle: string;
  specializationDomains: string;
  primaryColor: string;
  symbolEmoji: string;
  systemPrompt: string;
  isActive: number;
  createdAt: Date;
  updatedAt: Date;
}

interface SentinelFormData {
  name: string;
  archetype: string;
  primaryFunction: string;
  personalityTraits: string[];
  communicationStyle: string;
  specializationDomains: string[];
  primaryColor: string;
  symbolEmoji: string;
  systemPrompt: string;
}

const EMPTY_FORM: SentinelFormData = {
  name: "",
  archetype: "",
  primaryFunction: "",
  personalityTraits: [],
  communicationStyle: "",
  specializationDomains: [],
  primaryColor: "#8b5cf6",
  symbolEmoji: "✨",
  systemPrompt: "",
};

const PRESET_COLORS = [
  "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b",
  "#ef4444", "#ec4899", "#3b82f6", "#f97316",
];

const PRESET_EMOJIS = ["✨", "🔮", "⚡", "🌙", "🔥", "🌊", "🎯", "🧠", "🦋", "🌟", "💡", "🎭"];

// ─── Free Tier Upsell Card ────────────────────────────────────────────────────

function FreeUpgradeCard() {
  const createCheckout = trpc.subscription.createCheckoutSession.useMutation({
    onSuccess: (data: { url: string | null }) => {
      if (data.url) window.open(data.url, "_blank");
      toast.info("Redirecting to checkout…");
    },
    onError: () => toast.error("Could not start checkout. Please try again."),
  });

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-6">
      <div className="max-w-lg w-full space-y-4">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 border border-cyan-500/30 mb-4">
            <Sparkles className="w-10 h-10 text-cyan-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Build Your Own Sentinel</h1>
          <p className="text-gray-400">Create a custom AI with a unique personality, expertise, and voice — available from Pro onwards.</p>
        </div>

        {/* Two tier cards side by side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Pro card */}
          <Card className="bg-white/5 border-cyan-500/30 backdrop-blur-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-indigo-500" />
            <CardHeader className="pb-3">
              <CardTitle className="text-white flex items-center gap-2 text-base">
                <Zap className="w-4 h-4 text-cyan-400" />
                Pro
              </CardTitle>
              <div className="text-2xl font-bold text-white">$19<span className="text-sm text-gray-400 font-normal">/mo</span></div>
            </CardHeader>
            <CardContent className="space-y-2 pb-4">
              {[
                "1 custom Sentinel included",
                "Private — for your use only",
                "Full personality & system prompt",
                "Custom name, emoji & color",
                "All 6 built-in Sentinels",
                "Unlimited messages + voice",
              ].map((f) => (
                <div key={f} className="flex items-start gap-2 text-sm text-gray-300">
                  <Check className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                  {f}
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <Button
                className="w-full bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-600 hover:to-indigo-600 text-white font-semibold"
                onClick={() => { trackUpgradeClicked("pro", "custom_sentinel_limit"); createCheckout.mutate({ tier: "pro", billingInterval: "month" }); }}
                disabled={createCheckout.isPending}
                size="sm"
              >
                {createCheckout.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Upgrade to Pro"}
              </Button>
            </CardFooter>
          </Card>

          {/* Studio card */}
          <Card className="bg-white/5 border-amber-500/30 backdrop-blur-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-500" />
            <CardHeader className="pb-3">
              <CardTitle className="text-white flex items-center gap-2 text-base">
                <Crown className="w-4 h-4 text-amber-400" />
                Studio
              </CardTitle>
              <div className="text-2xl font-bold text-white">$49<span className="text-sm text-gray-400 font-normal">/mo</span></div>
            </CardHeader>
            <CardContent className="space-y-2 pb-4">
              {[
                "Up to 10 custom Sentinels",
                "Share & publish Sentinels",
                "Custom avatar image upload",
                "Full personality & system prompt",
                "All Pro features included",
                "Priority support",
              ].map((f) => (
                <div key={f} className="flex items-start gap-2 text-sm text-gray-300">
                  <Check className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                  {f}
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <Button
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold"
                onClick={() => { trackUpgradeClicked("creator", "custom_sentinel_limit"); createCheckout.mutate({ tier: "creator", billingInterval: "month" }); }}
                disabled={createCheckout.isPending}
                size="sm"
              >
                {createCheckout.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Upgrade to Studio"}
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="text-center">
          <Link href="/chat">
            <Button variant="ghost" className="text-gray-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Chat
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ─── Tag Input ────────────────────────────────────────────────────────────────

function TagInput({
  label,
  placeholder,
  values,
  onChange,
  max = 10,
}: {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (v: string[]) => void;
  max?: number;
}) {
  const [input, setInput] = useState("");

  const add = () => {
    const trimmed = input.trim();
    if (trimmed && !values.includes(trimmed) && values.length < max) {
      onChange([...values, trimmed]);
      setInput("");
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-gray-300">{label}</Label>
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="bg-white/5 border-white/10 text-white placeholder:text-gray-500"
        />
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={values.length >= max} className="border-white/20 text-gray-300 hover:text-white bg-transparent">
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <Badge key={v} variant="secondary" className="bg-white/10 text-gray-200 border-white/20 flex items-center gap-1">
            {v}
            <button onClick={() => onChange(values.filter((x) => x !== v))} className="hover:text-red-400 transition-colors">
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
      </div>
    </div>
  );
}

// ─── Sentinel Form ────────────────────────────────────────────────────────────

function SentinelForm({
  initial,
  onSubmit,
  onCancel,
  isLoading,
}: {
  initial: SentinelFormData;
  onSubmit: (data: SentinelFormData) => void;
  onCancel: () => void;
  isLoading: boolean;
}) {
  const [form, setForm] = useState<SentinelFormData>(initial);
  const set = (key: keyof SentinelFormData, value: unknown) =>
    setForm((f) => ({ ...f, [key]: value }));

  const [hasGenerated, setHasGenerated] = useState(false);
  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const generatePrompt = trpc.sentinels.custom.generatePrompt.useMutation({
    onSuccess: (data) => {
      if (form.systemPrompt.trim().length > 0) {
        setPromptHistory((prev) => [form.systemPrompt, ...prev].slice(0, 3));
      }
      setHistoryIndex(-1);
      set("systemPrompt", data.prompt);
      setHasGenerated(true);
      toast.success(hasGenerated ? "Prompt regenerated!" : "System prompt generated!");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleRestoreHistory = (direction: "prev" | "next") => {
    if (promptHistory.length === 0) return;
    if (direction === "prev") {
      const newIndex = historyIndex === -1 ? 0 : Math.min(historyIndex + 1, promptHistory.length - 1);
      if (historyIndex === -1) {
        setPromptHistory((prev) => [form.systemPrompt, ...prev].slice(0, 3));
        setHistoryIndex(0);
        set("systemPrompt", [form.systemPrompt, ...promptHistory].slice(0, 3)[0 + 1] ?? form.systemPrompt);
      } else {
        setHistoryIndex(newIndex);
        set("systemPrompt", promptHistory[newIndex]);
      }
    } else {
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        set("systemPrompt", promptHistory[0] ?? form.systemPrompt);
      } else {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        set("systemPrompt", promptHistory[newIndex]);
      }
    }
  };

  const canGenerate =
    form.name.length >= 2 &&
    form.archetype.length >= 2 &&
    form.primaryFunction.length >= 10;

  const valid =
    form.name.length >= 2 &&
    form.archetype.length >= 2 &&
    form.primaryFunction.length >= 10 &&
    form.personalityTraits.length >= 1 &&
    form.communicationStyle.length >= 5 &&
    form.specializationDomains.length >= 1 &&
    form.systemPrompt.length >= 20;

  return (
    <div className="space-y-5">
      {/* Identity */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-gray-300">Name *</Label>
          <Input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Nexus"
            className="bg-white/5 border-white/10 text-white placeholder:text-gray-500"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-gray-300">Archetype *</Label>
          <Input
            value={form.archetype}
            onChange={(e) => set("archetype", e.target.value)}
            placeholder="e.g. The Strategic Advisor"
            className="bg-white/5 border-white/10 text-white placeholder:text-gray-500"
          />
        </div>
      </div>

      {/* Primary Function */}
      <div className="space-y-2">
        <Label className="text-gray-300">Primary Function *</Label>
        <Textarea
          value={form.primaryFunction}
          onChange={(e) => set("primaryFunction", e.target.value)}
          placeholder="What does this Sentinel specialize in? (min 10 chars)"
          className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 resize-none"
          rows={2}
        />
      </div>

      {/* Tags */}
      <TagInput
        label="Personality Traits *"
        placeholder="e.g. analytical, direct…"
        values={form.personalityTraits}
        onChange={(v) => set("personalityTraits", v)}
        max={10}
      />

      <div className="space-y-2">
        <Label className="text-gray-300">Communication Style *</Label>
        <Input
          value={form.communicationStyle}
          onChange={(e) => set("communicationStyle", e.target.value)}
          placeholder="e.g. Concise, data-driven, uses frameworks"
          className="bg-white/5 border-white/10 text-white placeholder:text-gray-500"
        />
      </div>

      <TagInput
        label="Specialization Domains *"
        placeholder="e.g. finance, strategy…"
        values={form.specializationDomains}
        onChange={(v) => set("specializationDomains", v)}
        max={10}
      />

      {/* Appearance */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-gray-300">Color</Label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set("primaryColor", c)}
                className="w-6 h-6 rounded-full border-2 transition-all"
                style={{
                  backgroundColor: c,
                  borderColor: form.primaryColor === c ? "white" : "transparent",
                  transform: form.primaryColor === c ? "scale(1.2)" : "scale(1)",
                }}
              />
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label className="text-gray-300">Symbol</Label>
          <div className="flex flex-wrap gap-1">
            {PRESET_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => set("symbolEmoji", e)}
                className={`w-8 h-8 rounded-lg text-base flex items-center justify-center transition-all ${
                  form.symbolEmoji === e ? "bg-white/20 ring-1 ring-white/40" : "hover:bg-white/10"
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* System Prompt */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-gray-300">System Prompt *</Label>
          <div className="flex items-center gap-1">
            {promptHistory.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRestoreHistory("prev")}
                className="h-6 px-2 text-xs text-gray-400 hover:text-white"
                title="Previous prompt"
              >
                ← Prev
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generatePrompt.mutate({
                name: form.name,
                archetype: form.archetype,
                primaryFunction: form.primaryFunction,
                personalityTraits: form.personalityTraits,
                communicationStyle: form.communicationStyle,
                specializationDomains: form.specializationDomains,
              })}
              disabled={!canGenerate || generatePrompt.isPending}
              className="h-6 px-2 text-xs text-amber-400 hover:text-amber-300 gap-1"
            >
              {generatePrompt.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <><Wand2 className="w-3 h-3" />{hasGenerated ? "Regenerate" : "AI Generate"}</>
              )}
            </Button>
          </div>
        </div>
        <Textarea
          value={form.systemPrompt}
          onChange={(e) => set("systemPrompt", e.target.value)}
          placeholder="You are [Name], a specialized AI Sentinel…"
          className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 resize-none font-mono text-xs"
          rows={5}
        />
        <p className="text-xs text-gray-500">{form.systemPrompt.length} chars — minimum 20 required</p>
      </div>

      <div className="flex gap-3 pt-2">
        <Button
          type="button"
          onClick={() => onSubmit(form)}
          disabled={!valid || isLoading}
          className="flex-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold"
        >
          {isLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : <><Wand2 className="w-4 h-4 mr-2" />Save Sentinel</>}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} className="border-white/20 text-gray-300 hover:text-white bg-transparent">
          Cancel
        </Button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MySentinels() {
  const { user } = useAuth();
  const tier = (user?.subscriptionTier ?? "free").toLowerCase();
  const isPro = tier === "pro";
  const isCreator = tier === "creator";
  const isProOrAbove = isPro || isCreator;

  // Limit: Pro = 1, Studio = 10, Free = 0
  const maxSentinels = isCreator ? 10 : isPro ? 1 : 0;

  useUpgradeToast();

  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<CustomSentinel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomSentinel | null>(null);
  const [nudge, setNudge] = useState<{ reasonKey: "return_to_round_table" | "sentinel_slot" | "publish" | "annual_switch"; copy: string } | null>(null);

  const utils = trpc.useUtils();
  const claimNudge = trpc.nudges.getForAction.useMutation({ onSuccess: (card) => setNudge(card) });

  const { data: billingStatus } = trpc.subscription.getStatus.useQuery(undefined, { enabled: isProOrAbove });
  const addSlots = trpc.subscription.addCustomSentinelSlots.useMutation({
    onSuccess: () => { toast.success("Custom Sentinel slot added."); utils.subscription.getStatus.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const removeSlots = trpc.subscription.removeCustomSentinelSlots.useMutation({
    onSuccess: () => { toast.success("Custom Sentinel slot removed."); utils.subscription.getStatus.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const { data: sentinels = [], isLoading } = trpc.sentinels.custom.list.useQuery(undefined, {
    enabled: isProOrAbove,
  });

  const createMutation = trpc.sentinels.custom.create.useMutation({
    onSuccess: (data) => {
      toast.success("Sentinel created!");
      setNudge(null);
      claimNudge.mutate({ actionType: "sentinel_saved", actionId: data.id });
      utils.sentinels.custom.list.invalidate();
      utils.sentinels.list.invalidate();
      setShowCreate(false);
      showAchievementToasts(data?.newAchievements);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.sentinels.custom.update.useMutation({
    onSuccess: (_data, variables) => {
      toast.success("Sentinel updated!");
      setNudge(null);
      claimNudge.mutate({ actionType: "sentinel_saved", actionId: variables.id });
      utils.sentinels.custom.list.invalidate();
      utils.sentinels.list.invalidate();
      setEditTarget(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.sentinels.custom.delete.useMutation({
    onSuccess: () => {
      toast.success("Sentinel deleted.");
      utils.sentinels.custom.list.invalidate();
      utils.sentinels.list.invalidate();
      setDeleteTarget(null);
    },
    onError: (e) => toast.error(e.message),
  });

  // Free users see the upgrade card
  if (!isProOrAbove) return <FreeUpgradeCard />;

  const parseTraits = (raw: string): string[] => {
    try { return JSON.parse(raw); } catch { return raw.split(",").map((s) => s.trim()).filter(Boolean); }
  };

  const toFormData = (s: CustomSentinel): SentinelFormData => ({
    name: s.name,
    archetype: s.archetype,
    primaryFunction: s.primaryFunction,
    personalityTraits: parseTraits(s.personalityTraits),
    communicationStyle: s.communicationStyle,
    specializationDomains: parseTraits(s.specializationDomains),
    primaryColor: s.primaryColor,
    symbolEmoji: s.symbolEmoji,
    systemPrompt: s.systemPrompt,
  });

  const atLimit = sentinels.length >= maxSentinels;
  const tierLabel = isCreator ? "Studio" : "Pro";
  const tierColor = isCreator ? "text-amber-300 bg-amber-500/20 border-amber-500/30" : "text-cyan-300 bg-cyan-500/20 border-cyan-500/30";
  const tierIcon = isCreator ? <Crown className="w-5 h-5 text-amber-400" /> : <Zap className="w-5 h-5 text-cyan-400" />;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Header */}
      <div className="border-b border-white/10 backdrop-blur-xl bg-black/20 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/chat">
              <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
                <ArrowLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            </Link>
            <div className="w-px h-5 bg-white/10" />
            <div className="flex items-center gap-2">
              {tierIcon}
              <h1 className="text-lg font-semibold">My Sentinels</h1>
              <Badge className={`text-xs ${tierColor}`}>{tierLabel}</Badge>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">
              {sentinels.length} / {maxSentinels} created
            </span>
            <Button
              onClick={() => setShowCreate(true)}
              disabled={atLimit}
              className={isCreator
                ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold"
                : "bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-600 hover:to-indigo-600 text-white font-semibold"
              }
              size="sm"
            >
              <Plus className="w-4 h-4 mr-1" />
              New Sentinel
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8">
        {nudge && (
          <div className="mb-6">
            <InAppNudgeCard reasonKey={nudge.reasonKey} copy={nudge.copy} href="/round-table" onDismiss={() => setNudge(null)} />
          </div>
        )}

        {/* Pro upsell banner — shown to Pro users who've hit their 1-Sentinel limit */}
        {isPro && atLimit && (
          <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Crown className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Want more Sentinels?</p>
                <p className="text-xs text-gray-400">Upgrade to Studio to build up to 10 custom Sentinels and unlock publishing.</p>
              </div>
            </div>
            <Button
              size="sm"
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold shrink-0"
              onClick={() => window.location.href = '/pricing'}
            >
              <Crown className="w-3.5 h-3.5 mr-1" />
              Upgrade to Studio
            </Button>
          </div>
        )}

        {billingStatus && (
          <div className="mb-6 rounded-xl border border-white/10 bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Extra custom Sentinel slots</p>
              <p className="text-xs text-gray-400">Add another slot for $5/month. You can remove it anytime.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-300">{billingStatus.customSentinelAddonQuantity ?? 0} extra</span>
              <Button size="sm" variant="outline" disabled={addSlots.isPending} onClick={() => addSlots.mutate({ quantity: 1 })} className="border-cyan-500/30 text-cyan-300 bg-transparent">+ Add $5 slot</Button>
              {(billingStatus.customSentinelAddonQuantity ?? 0) > 0 && <Button size="sm" variant="ghost" disabled={removeSlots.isPending} onClick={() => removeSlots.mutate({ quantity: 1 })} className="text-gray-400 hover:text-white">Remove</Button>}
            </div>
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent className="bg-[#0f0f1a] border-white/10 text-white max-w-2xl flex flex-col" style={{maxHeight: '90vh'}}>
            <DialogHeader className="shrink-0">
              <DialogTitle className="flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-amber-400" />
                Create a New Sentinel
              </DialogTitle>
              <DialogDescription className="text-gray-400">
                Define your Sentinel's identity, personality, and expertise.
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-y-auto flex-1 pr-1">
              <SentinelForm
                initial={EMPTY_FORM}
                onSubmit={(data) => createMutation.mutate(data)}
                onCancel={() => setShowCreate(false)}
                isLoading={createMutation.isPending}
              />
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        {editTarget && (
          <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
            <DialogContent className="bg-[#0f0f1a] border-white/10 text-white max-w-2xl flex flex-col" style={{maxHeight: '90vh'}}>
              <DialogHeader className="shrink-0">
                <DialogTitle className="flex items-center gap-2">
                  <Pencil className="w-5 h-5 text-amber-400" />
                  Edit {editTarget.name}
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-y-auto flex-1 pr-1">
                <SentinelForm
                  initial={toFormData(editTarget)}
                  onSubmit={(data) => updateMutation.mutate({ id: editTarget.id, ...data })}
                  onCancel={() => setEditTarget(null)}
                  isLoading={updateMutation.isPending}
                />
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Delete Confirm Dialog */}
        {deleteTarget && (
          <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
            <DialogContent className="bg-[#0f0f1a] border-white/10 text-white max-w-sm">
              <DialogHeader>
                <DialogTitle>Delete {deleteTarget.name}?</DialogTitle>
                <DialogDescription className="text-gray-400">
                  This Sentinel will be permanently removed. Conversations that used it will keep their message history.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setDeleteTarget(null)} className="border-white/20 text-gray-300 bg-transparent">
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => deleteMutation.mutate({ id: deleteTarget.id })}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
          </div>
        ) : sentinels.length === 0 ? (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-6">
              <Sparkles className="w-10 h-10 text-amber-400" />
            </div>
            <h2 className="text-2xl font-bold mb-2">No custom Sentinels yet</h2>
            <p className="text-gray-400 mb-6 max-w-sm mx-auto">
              {isPro
                ? "You have 1 custom Sentinel slot included with your Pro plan. Create it now."
                : "Create your first Sentinel — give it a unique personality, expertise, and communication style."}
            </p>
            <Button
              onClick={() => setShowCreate(true)}
              className={isCreator
                ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold"
                : "bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-600 hover:to-indigo-600 text-white font-semibold"
              }
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Sentinel
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sentinels.map((s) => {
              const traits = parseTraits(s.personalityTraits);
              const domains = parseTraits(s.specializationDomains);
              return (
                <Card key={s.id} className="bg-white/5 border-white/10 hover:border-white/20 transition-all group">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0"
                          style={{ backgroundColor: `${s.primaryColor}22`, border: `1px solid ${s.primaryColor}55` }}
                        >
                          {s.symbolEmoji}
                        </div>
                        <div>
                          <CardTitle className="text-white text-base">{s.name}</CardTitle>
                          <CardDescription className="text-gray-400 text-xs">{s.archetype}</CardDescription>
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-gray-400 hover:text-white"
                          onClick={() => setEditTarget(s)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-gray-400 hover:text-red-400"
                          onClick={() => setDeleteTarget(s)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-3 space-y-3">
                    <p className="text-sm text-gray-300 line-clamp-2">{s.primaryFunction}</p>
                    <div className="flex flex-wrap gap-1">
                      {traits.slice(0, 4).map((t) => (
                        <Badge key={t} variant="outline" className="text-xs border-white/20 text-gray-400">{t}</Badge>
                      ))}
                    </div>
                    {domains.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {domains.slice(0, 3).map((d) => (
                          <Badge
                            key={d}
                            className="text-xs"
                            style={{ backgroundColor: `${s.primaryColor}22`, color: s.primaryColor, borderColor: `${s.primaryColor}44` }}
                          >
                            {d}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className="pt-0">
                    <Link href="/chat">
                      <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white text-xs">
                        Use in Chat
                        <ChevronRight className="w-3 h-3 ml-1" />
                      </Button>
                    </Link>
                  </CardFooter>
                </Card>
              );
            })}

            {/* Slot placeholders */}
            {Array.from({ length: Math.max(0, maxSentinels - sentinels.length) }).map((_, i) => (
              <button
                key={`slot-${i}`}
                onClick={() => setShowCreate(true)}
                className="border border-dashed border-white/10 rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-gray-600 hover:text-gray-400 hover:border-white/20 transition-all group"
              >
                <Plus className="w-8 h-8 group-hover:text-amber-400 transition-colors" />
                <span className="text-sm">Empty slot</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
