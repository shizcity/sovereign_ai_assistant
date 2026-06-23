import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { Users, MessageSquare, Brain, TrendingUp, BarChart3, Shield } from "lucide-react";
import { Link } from "wouter";

export default function AdminAnalytics() {
  const { user } = useAuth();
  const { data: stats, isLoading, error } = trpc.admin.platformStats.useQuery(undefined, {
    staleTime: 60_000,
  });

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Authentication Required</h1>
          <p className="text-gray-400 mb-4">Please log in to access admin analytics.</p>
          <Link href="/">
            <span className="text-cyan-400 hover:text-cyan-300 underline">Return to Home</span>
          </Link>
        </div>
      </div>
    );
  }

  if (error?.data?.code === "FORBIDDEN") {
    return (
      <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-gray-400 mb-4">Admin role required to view platform analytics.</p>
          <Link href="/chat">
            <span className="text-cyan-400 hover:text-cyan-300 underline">Return to Chat</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Platform Analytics</h1>
            <p className="text-sm text-gray-400">Admin-only view of platform-wide usage</p>
          </div>
          <div className="ml-auto">
            <Link href="/chat">
              <span className="text-sm text-gray-400 hover:text-white transition-colors">← Back to Chat</span>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : stats ? (
          <>
            {/* Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <Card className="bg-white/5 border-white/10 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Users className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Total Users</span>
                </div>
                <div className="text-3xl font-bold text-white">{stats.totalUsers.toLocaleString()}</div>
              </Card>
              <Card className="bg-white/5 border-white/10 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="w-4 h-4 text-blue-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Conversations</span>
                </div>
                <div className="text-3xl font-bold text-white">{stats.totalConversations.toLocaleString()}</div>
              </Card>
              <Card className="bg-white/5 border-white/10 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Messages (7d)</span>
                </div>
                <div className="text-3xl font-bold text-white">{stats.recentMessages7d.toLocaleString()}</div>
              </Card>
              <Card className="bg-white/5 border-white/10 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Brain className="w-4 h-4 text-purple-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">Memories</span>
                </div>
                <div className="text-3xl font-bold text-white">{stats.totalMemories.toLocaleString()}</div>
              </Card>
            </div>

            {/* Tier Breakdown */}
            <Card className="bg-white/5 border-white/10 p-6">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-cyan-400" />
                Users by Subscription Tier
              </h2>
              <div className="space-y-3">
                {stats.tierBreakdown.map((row: { tier: string | null; count: number }) => {
                  const tier = row.tier ?? "free";
                  const total = stats.totalUsers || 1;
                  const pct = Math.round((row.count / total) * 100);
                  const colors: Record<string, string> = {
                    free: "bg-gray-500",
                    pro: "bg-cyan-500",
                    creator: "bg-purple-500",
                    enterprise: "bg-yellow-500",
                  };
                  return (
                    <div key={tier}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-white capitalize">{tier}</span>
                        <span className="text-sm text-gray-400">{row.count.toLocaleString()} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${colors[tier] ?? "bg-blue-500"} transition-all duration-700`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Total messages all time */}
            <div className="mt-4 text-center text-sm text-gray-500">
              {stats.totalMessages.toLocaleString()} total messages all time
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
