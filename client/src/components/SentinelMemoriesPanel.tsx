import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Brain, ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface SentinelMemoriesPanelProps {
  sentinelId: number;
  sentinelName: string;
  primaryColor: string;
}

const categoryColors: Record<string, string> = {
  insight: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  decision: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  milestone: "bg-green-500/20 text-green-300 border-green-500/30",
  preference: "bg-pink-500/20 text-pink-300 border-pink-500/30",
  goal: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  achievement: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  challenge: "bg-red-500/20 text-red-300 border-red-500/30",
  pattern: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
};

export function SentinelMemoriesPanel({ sentinelId, sentinelName, primaryColor }: SentinelMemoriesPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const { data: memories, isLoading } = trpc.sentinels.memories.listAll.useQuery(undefined, {
    enabled: expanded,
  });

  const sentinelMemories = memories?.filter((m) => m.sentinelId === sentinelId) ?? [];

  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: `${primaryColor}30` }}>
      {/* Header — always visible, acts as toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left transition-colors hover:bg-white/3"
        style={{ background: `${primaryColor}08` }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: `${primaryColor}20` }}
          >
            <Brain className="w-4 h-4" style={{ color: primaryColor }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Memories with {sentinelName}</p>
            {!expanded && (
              <p className="text-xs text-white/40">Click to view stored memories</p>
            )}
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-white/40" />
        ) : (
          <ChevronDown className="w-4 h-4 text-white/40" />
        )}
      </button>

      {/* Expandable body */}
      {expanded && (
        <div className="px-5 pb-5 pt-2" style={{ background: `${primaryColor}04` }}>
          {isLoading ? (
            <div className="space-y-2 pt-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : sentinelMemories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Brain className="w-8 h-8 text-white/20 mb-2" />
              <p className="text-sm text-white/40">No memories yet</p>
              <p className="text-xs text-white/25 mt-1">
                Chat with {sentinelName} to build shared memories.
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-2 max-h-64 overflow-y-auto pr-1">
              {sentinelMemories.slice(0, 20).map((memory) => (
                <div
                  key={memory.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-white/4 border border-white/6"
                >
                  <Badge
                    className={`text-[10px] shrink-0 mt-0.5 ${categoryColors[memory.category] ?? "bg-white/10 text-white/60"}`}
                  >
                    {memory.category}
                  </Badge>
                  <p className="text-sm text-white/70 leading-relaxed line-clamp-2">{memory.content}</p>
                  <span className="text-[10px] text-white/25 shrink-0 mt-0.5">{memory.importance}%</span>
                </div>
              ))}
              {sentinelMemories.length > 20 && (
                <p className="text-xs text-white/30 text-center pt-1">
                  +{sentinelMemories.length - 20} more in Memories
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
