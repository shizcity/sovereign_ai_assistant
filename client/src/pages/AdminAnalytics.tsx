import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { Users, MessageSquare, Brain, TrendingUp, BarChart3, Shield, Mail, CheckCircle2, ArrowRight } from "lucide-react";
import { Link } from "wouter";

export default function AdminAnalytics() {
  const { user } = useAuth();
  const { data: stats, isLoading, error } = trpc.admin.platformStats.useQuery(undefined, {
    staleTime: 60_000,
  });
  const { data: funnel } = trpc.admin.onboardingFunnel.useQuery(undefined, {
    staleTime: 60_000,
    enabled: user?.role === "admin",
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

            {/* Onboarding Funnel */}
            {funnel && (
              <Card className="bg-white/5 border-white/10 p-6 mt-6">
                <h2 className="text-lg font-semibold text-white mb-1 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  Onboarding Funnel
                </h2>
                <p className="text-xs text-gray-500 mb-5">Step 0 = never started · Step 6 = completed</p>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-white/4 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-cyan-400">{funnel.startRate}%</div>
                    <div className="text-xs text-gray-400 mt-1">Start Rate</div>
                  </div>
                  <div className="bg-white/4 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-emerald-400">{funnel.completionRate}%</div>
                    <div className="text-xs text-gray-400 mt-1">Completion Rate</div>
                  </div>
                  <div className="bg-white/4 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-white">{funnel.completedOnboarding.toLocaleString()}</div>
                    <div className="text-xs text-gray-400 mt-1">Completed</div>
                  </div>
                </div>
                <div className="space-y-2">
                  {[0, 1, 2, 3, 4, 5, 6].map((step) => {
                    const row = funnel.stepDistribution.find(r => r.step === step);
                    const count = row?.count ?? 0;
                    const pct = funnel.totalUsers > 0 ? Math.round((count / funnel.totalUsers) * 100) : 0;
                    const labels = ["Not started", "Step 1: Sentinel", "Step 2: Test msg", "Step 3: Voice", "Step 4", "Step 5", "✓ Completed"];
                    return (
                      <div key={step} className="flex items-center gap-3">
                        <span className="text-xs text-gray-500 w-28 shrink-0">{labels[step]}</span>
                        <div className="flex-1 h-2 rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${step === 6 ? "bg-emerald-500" : step === 0 ? "bg-slate-600" : "bg-cyan-500"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400 w-20 text-right">{count} ({pct}%)</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Waitlist link */}
            <div className="mt-6 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                {stats.totalMessages.toLocaleString()} total messages all time
              </div>
              <Link href="/admin/waitlist">
                <span className="flex items-center gap-1.5 text-sm text-cyan-400 hover:text-cyan-300 transition-colors">
                  <Mail className="w-4 h-4" /> View Waitlist <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
