import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Store, Crown, Star, Users, TrendingUp, Eye, CheckCircle, Clock, XCircle } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { trackUpgradeClicked } from "@/lib/analytics";
import { InAppNudgeCard } from "@/components/InAppNudgeCard";

const CATEGORIES = [
  { value: "productivity", label: "Productivity" },
  { value: "creative", label: "Creative" },
  { value: "wellness", label: "Wellness" },
  { value: "finance", label: "Finance" },
  { value: "education", label: "Education" },
  { value: "other", label: "Other" },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "Under Review", color: "text-amber-400", icon: Clock },
  approved: { label: "Live", color: "text-emerald-400", icon: CheckCircle },
  rejected: { label: "Rejected", color: "text-red-400", icon: XCircle },
  suspended: { label: "Suspended", color: "text-red-400", icon: XCircle },
};

function PublishForm({ sentinels, onSuccess }: { sentinels: any[]; onSuccess: (listingId: number) => void }) {
  const [form, setForm] = useState({
    customSentinelId: sentinels[0]?.id ?? 0,
    displayName: sentinels[0]?.name ?? "",
    tagline: "",
    description: "",
    category: "productivity" as const,
    tags: [] as string[],
    tagInput: "",
    pricingType: "free" as "free" | "paid",
    priceCents: 0,
  });

  const publishMutation = trpc.store.publish.useMutation({
    onSuccess: (data) => {
      toast.success("Sentinel submitted for review! You'll be notified once it's approved.");
      onSuccess(data.listingId);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSentinelChange = (id: number) => {
    const sentinel = sentinels.find((s) => s.id === id);
    setForm((f) => ({ ...f, customSentinelId: id, displayName: sentinel?.name ?? f.displayName }));
  };

  const addTag = () => {
    const tag = form.tagInput.trim().toLowerCase().replace(/\s+/g, "-");
    if (tag && !form.tags.includes(tag) && form.tags.length < 8) {
      setForm((f) => ({ ...f, tags: [...f.tags, tag], tagInput: "" }));
    }
  };

  const removeTag = (tag: string) => setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    publishMutation.mutate({
      customSentinelId: form.customSentinelId,
      displayName: form.displayName,
      tagline: form.tagline,
      description: form.description,
      category: form.category,
      tags: form.tags,
      pricingType: form.pricingType,
      priceCents: form.pricingType === "paid" ? Math.round(form.priceCents * 100) : 0,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Select Sentinel */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Select Sentinel to Publish</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sentinels.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSentinelChange(s.id)}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                form.customSentinelId === s.id
                  ? "border-violet-500/50 bg-violet-500/10"
                  : "border-white/10 bg-white/5 hover:border-white/20"
              }`}
            >
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0"
                style={{ background: `${s.primaryColor || "#4FC3F7"}22`, border: `1px solid ${s.primaryColor || "#4FC3F7"}44` }}
              >
                {s.avatarUrl ? (
                  <img src={s.avatarUrl} alt={s.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl">{s.symbolEmoji || "✨"}</span>
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-white">{s.name}</p>
                <p className="text-xs text-white/40 capitalize">{s.archetype}</p>
              </div>
              {form.customSentinelId === s.id && (
                <CheckCircle className="w-4 h-4 text-violet-400 ml-auto" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Display name */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Store Display Name</label>
        <Input
          value={form.displayName}
          onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
          placeholder="e.g. The Strategic Advisor"
          required
          className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
        />
      </div>

      {/* Tagline */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Tagline</label>
        <Input
          value={form.tagline}
          onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
          placeholder="One sentence that captures what this Sentinel does"
          required
          maxLength={255}
          className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
        />
        <p className="text-xs text-white/30 mt-1">{form.tagline.length}/255</p>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Description</label>
        <Textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Describe what this Sentinel specializes in, how it thinks, and who it's best for..."
          required
          rows={5}
          className="bg-white/5 border-white/10 text-white placeholder:text-white/30 resize-none"
        />
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Category</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setForm((f) => ({ ...f, category: value as any }))}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                form.category === value
                  ? "bg-violet-600 text-white"
                  : "bg-white/5 text-white/50 hover:bg-white/10 hover:text-white border border-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Tags (up to 8)</label>
        <div className="flex gap-2 mb-2">
          <Input
            value={form.tagInput}
            onChange={(e) => setForm((f) => ({ ...f, tagInput: e.target.value }))}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
            placeholder="Add a tag and press Enter"
            className="bg-white/5 border-white/10 text-white placeholder:text-white/30"
          />
          <Button type="button" variant="outline" onClick={addTag} className="border-white/10 text-white/60">
            Add
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {form.tags.map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className="border-white/20 text-white/60 cursor-pointer hover:border-red-500/40 hover:text-red-400"
              onClick={() => removeTag(tag)}
            >
              #{tag} ×
            </Badge>
          ))}
        </div>
      </div>

      {/* Pricing */}
      <div>
        <label className="block text-sm font-medium text-white/70 mb-2">Pricing</label>
        <div className="flex gap-3 mb-3">
          {(["free", "paid"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setForm((f) => ({ ...f, pricingType: type }))}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all capitalize ${
                form.pricingType === type
                  ? "border-violet-500/50 bg-violet-500/10 text-violet-300"
                  : "border-white/10 bg-white/5 text-white/50 hover:border-white/20"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
        {form.pricingType === "paid" && (
          <div className="flex items-center gap-2">
            <span className="text-white/50 text-sm">$</span>
            <Input
              type="number"
              min="0.99"
              max="99.99"
              step="0.01"
              value={form.priceCents}
              onChange={(e) => setForm((f) => ({ ...f, priceCents: parseFloat(e.target.value) || 0 }))}
              className="bg-white/5 border-white/10 text-white w-32"
            />
            <span className="text-white/40 text-sm">/month</span>
          </div>
        )}
      </div>

      <Button
        type="submit"
        className="w-full bg-violet-600 hover:bg-violet-700 text-white"
        disabled={publishMutation.isPending}
      >
        {publishMutation.isPending ? "Submitting..." : "Submit for Review"}
      </Button>
    </form>
  );
}

function MyListings({ listings, refetch }: { listings: any[]; refetch: () => void }) {
  if (listings.length === 0) {
    return (
      <div className="text-center py-12 text-white/30">
        <Store className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p>No published Sentinels yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {listings.map((listing) => {
        const status = STATUS_CONFIG[listing.status] ?? STATUS_CONFIG.pending;
        const StatusIcon = status.icon;
        const color = listing.primaryColor || "#4FC3F7";
        return (
          <div key={listing.id} className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                style={{ background: `${color}22`, border: `1px solid ${color}44` }}
              >
                {listing.avatarUrl ? (
                  <img src={listing.avatarUrl} alt={listing.displayName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl">{listing.symbolEmoji || "✨"}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-semibold text-white">{listing.displayName}</h3>
                  <span className={`flex items-center gap-1 text-xs font-medium ${status.color}`}>
                    <StatusIcon className="w-3.5 h-3.5" />
                    {status.label}
                  </span>
                  {listing.isFeatured && (
                    <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">Featured</Badge>
                  )}
                </div>
                <p className="text-sm text-white/50 mb-3">{listing.tagline}</p>
                {listing.reviewNote && (
                  <p className="text-xs text-red-400/80 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                    {listing.reviewNote}
                  </p>
                )}
                <div className="flex flex-wrap gap-4 text-xs text-white/40">
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" />{listing.subscriberCount} subscribers</span>
                  {Number(listing.avgRating) > 0 && (
                    <span className="flex items-center gap-1"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{Number(listing.avgRating).toFixed(1)} ({listing.reviewCount})</span>
                  )}
                  <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" />{listing.totalMessages || 0} messages</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SentinelStorePublish() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"publish" | "listings">("listings");
  const [nudge, setNudge] = useState<{ reasonKey: "return_to_round_table" | "sentinel_slot" | "publish" | "annual_switch"; copy: string } | null>(null);
  const claimNudge = trpc.nudges.getForAction.useMutation({ onSuccess: (card) => setNudge(card) });

  const { data: customSentinels } = trpc.sentinels.custom.list.useQuery(undefined, { enabled: !!user });
  const { data: myListings, refetch } = trpc.store.myListings.useQuery(undefined, { enabled: !!user });

  const isCreator = (user as any)?.subscriptionTier === "creator";

  if (!user) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <Crown className="w-12 h-12 text-violet-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Sign in to publish Sentinels</h2>
          <Button className="bg-violet-600 hover:bg-violet-700 text-white" onClick={() => navigate("/")}>
            Go Home
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  if (!isCreator) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <Crown className="w-12 h-12 text-violet-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Studio Plan Required</h2>
          <p className="text-white/60 mb-6">Publishing Sentinels to the Store requires a Studio subscription.</p>
          <Button className="bg-violet-600 hover:bg-violet-700 text-white" onClick={() => { trackUpgradeClicked("creator", "studio_publish"); navigate("/pricing"); }}>
            Upgrade to Studio
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const publishableSentinels = (customSentinels ?? []).filter(
    (s: any) => !(myListings ?? []).some((l: any) => l.customSentinelId === s.id)
  );

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={() => navigate("/store")}
            className="flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
            <Store className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">My Store</h1>
            <p className="text-sm text-white/50">Publish and manage your Sentinels</p>
          </div>
        </div>

        {nudge && (
          <div className="mb-6">
            <InAppNudgeCard reasonKey={nudge.reasonKey} copy={nudge.copy} href="/round-table" onDismiss={() => setNudge(null)} />
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 mb-8">
          {([
            { key: "listings", label: `My Listings (${myListings?.length ?? 0})` },
            { key: "publish", label: "Publish New" },
          ] as const).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === key ? "bg-violet-600 text-white" : "text-white/50 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === "listings" ? (
          <MyListings listings={myListings ?? []} refetch={refetch} />
        ) : publishableSentinels.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-white/50 mb-4">
              {(customSentinels ?? []).length === 0
                ? "You need to create a custom Sentinel before publishing to the Store."
                : "All your Sentinels are already published to the Store."}
            </p>
            <Button
              className="bg-violet-600 hover:bg-violet-700 text-white"
              onClick={() => navigate("/my-sentinels")}
            >
              Create a Sentinel
            </Button>
          </div>
        ) : (
          <PublishForm
            sentinels={publishableSentinels}
            onSuccess={(listingId) => { setNudge(null); claimNudge.mutate({ actionType: "publish_complete", actionId: listingId }); setActiveTab("listings"); refetch(); }}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
