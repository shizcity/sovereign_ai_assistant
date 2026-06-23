import { useState } from "react";
import { trpc } from "@/lib/trpc";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Edit3,
  Trash2,
  CheckSquare,
  BarChart3,
} from "lucide-react";

type StatusFilter = "all" | "pending" | "accepted" | "dismissed" | "edited";

const STATUS_LABELS: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  pending: { label: "Pending", icon: <Clock className="w-3 h-3" />, color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" },
  accepted: { label: "Accepted", icon: <CheckCircle2 className="w-3 h-3" />, color: "text-green-400 bg-green-400/10 border-green-400/20" },
  dismissed: { label: "Dismissed", icon: <XCircle className="w-3 h-3" />, color: "text-red-400 bg-red-400/10 border-red-400/20" },
  edited: { label: "Edited", icon: <Edit3 className="w-3 h-3" />, color: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
};

const CATEGORY_COLORS: Record<string, string> = {
  insight: "bg-purple-500/20 text-purple-300",
  decision: "bg-blue-500/20 text-blue-300",
  goal: "bg-green-500/20 text-green-300",
  milestone: "bg-yellow-500/20 text-yellow-300",
  achievement: "bg-orange-500/20 text-orange-300",
  preference: "bg-pink-500/20 text-pink-300",
  challenge: "bg-red-500/20 text-red-300",
  pattern: "bg-cyan-500/20 text-cyan-300",
};

export default function SuggestionHistory() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const { data: suggestions = [], isLoading, refetch } = trpc.sentinels.memories.suggestions.list.useQuery(
    { status: statusFilter === "all" ? undefined : statusFilter },
    { staleTime: 30_000 }
  );

  const { data: stats } = trpc.sentinels.memories.suggestions.stats.useQuery(undefined, { staleTime: 60_000 });

  const bulkDismiss = trpc.sentinels.memories.suggestions.bulkDismiss.useMutation({
    onSuccess: (result: { count: number }) => {
      toast.success(`Dismissed ${result.count} suggestion${result.count !== 1 ? "s" : ""}`);
      setSelectedIds(new Set());
      refetch();
    },
    onError: () => toast.error("Failed to dismiss suggestions"),
  });

  const dismiss = trpc.sentinels.memories.suggestions.dismiss.useMutation({
    onSuccess: () => { refetch(); },
  });

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === suggestions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(suggestions.map((s: any) => s.id)));
    }
  };

  const handleBulkDismiss = () => {
    if (selectedIds.size === 0) return;
    bulkDismiss.mutate({ ids: Array.from(selectedIds) });
  };

  const tabs: { key: StatusFilter; label: string; count?: number }[] = [
    { key: "all", label: "All", count: stats ? stats.total : undefined },
    { key: "pending", label: "Pending", count: stats?.pending },
    { key: "accepted", label: "Accepted", count: stats?.accepted },
    { key: "dismissed", label: "Dismissed", count: stats?.dismissed },
    { key: "edited", label: "Edited" },
  ];

  return (
    <DashboardLayout>
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white mb-1">Suggestion History</h1>
          <p className="text-white/50 text-sm">
            Review memory suggestions your Sentinels have detected across all conversations.
          </p>
        </div>

        {/* Stats bar */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {[
              { label: "Total", value: stats.total, icon: <BarChart3 className="w-4 h-4" />, color: "text-white/60" },
              { label: "Pending", value: stats.pending, icon: <Clock className="w-4 h-4" />, color: "text-yellow-400" },
              { label: "Accepted", value: stats.accepted, icon: <CheckCircle2 className="w-4 h-4" />, color: "text-green-400" },
              { label: "Acceptance Rate", value: `${Math.round(stats.acceptanceRate)}%`, icon: <CheckSquare className="w-4 h-4" />, color: "text-cyan-400" },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/5 rounded-xl p-3 border border-white/8">
                <div className={`flex items-center gap-1.5 mb-1 ${stat.color}`}>
                  {stat.icon}
                  <span className="text-xs font-medium">{stat.label}</span>
                </div>
                <div className="text-xl font-bold text-white">{stat.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setStatusFilter(tab.key); setSelectedIds(new Set()); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                statusFilter === tab.key
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "bg-white/5 text-white/50 border border-white/8 hover:bg-white/10 hover:text-white/70"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-1.5 text-xs opacity-70">{tab.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Bulk actions bar */}
        {suggestions.length > 0 && (
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={selectedIds.size === suggestions.length && suggestions.length > 0}
                onCheckedChange={toggleSelectAll}
                className="border-white/20"
              />
              <span className="text-xs text-white/40">
                {selectedIds.size > 0 ? `${selectedIds.size} selected` : "Select all"}
              </span>
            </div>
            {selectedIds.size > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleBulkDismiss}
                disabled={bulkDismiss.isPending}
                className="text-red-400 border-red-400/30 hover:bg-red-400/10 text-xs"
              >
                <Trash2 className="w-3 h-3 mr-1" />
                Dismiss {selectedIds.size} selected
              </Button>
            )}
          </div>
        )}

        {/* Suggestion list */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="bg-white/5 rounded-xl p-4 border border-white/8 animate-pulse">
                <div className="h-4 bg-white/10 rounded w-3/4 mb-2" />
                <div className="h-3 bg-white/8 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : suggestions.length === 0 ? (
          <div className="text-center py-16 text-white/30">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No suggestions found for this filter.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {suggestions.map((s: any) => {
              const statusInfo = STATUS_LABELS[s.status] || STATUS_LABELS.pending;
              const catColor = CATEGORY_COLORS[s.category] || "bg-white/10 text-white/50";
              return (
                <div
                  key={s.id}
                  className={`flex gap-3 bg-white/5 rounded-xl p-4 border transition-all ${
                    selectedIds.has(s.id) ? "border-cyan-500/30 bg-cyan-500/5" : "border-white/8 hover:border-white/15"
                  }`}
                >
                  <Checkbox
                    checked={selectedIds.has(s.id)}
                    onCheckedChange={() => toggleSelect(s.id)}
                    className="mt-0.5 border-white/20 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <p className="text-sm text-white/85 leading-relaxed">{s.content}</p>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border shrink-0 ${statusInfo.color}`}>
                        {statusInfo.icon}
                        {statusInfo.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full ${catColor}`}>
                        {s.category}
                      </span>
                      <span className="text-[11px] text-white/30">
                        importance: {s.importance}
                      </span>
                      {s.tags && s.tags.length > 0 && s.tags.slice(0, 3).map((tag: string) => (
                        <span key={tag} className="text-[11px] text-white/25 bg-white/5 px-1.5 py-0.5 rounded">
                          #{tag}
                        </span>
                      ))}
                      <span className="text-[11px] text-white/20 ml-auto">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {s.reasoning && (
                      <p className="text-[11px] text-white/30 mt-1.5 italic">{s.reasoning}</p>
                    )}
                  </div>
                  {s.status === "pending" && (
                    <button
                      onClick={() => dismiss.mutate({ suggestionId: s.id })}
                      className="text-white/20 hover:text-red-400 transition-colors shrink-0 mt-0.5"
                      title="Dismiss"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
