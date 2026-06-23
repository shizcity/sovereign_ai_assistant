import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  Users,
  Mail,
  Download,
  Search,
  ArrowLeft,
  RefreshCw,
  Calendar,
  TrendingUp,
} from "lucide-react";

export default function AdminWaitlist() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");

  const { data: entries, isLoading, refetch, isFetching } = trpc.waitlist.list.useQuery(undefined, {
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#050a0f] flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-slate-400 mb-6">Admin access required.</p>
          <Link href="/">
            <Button variant="outline" className="border-white/20 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Home
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const filtered = (entries ?? []).filter((e) =>
    e.email.toLowerCase().includes(search.toLowerCase())
  );

  // Group by date for the chart
  const byDate = (entries ?? []).reduce<Record<string, number>>((acc, e) => {
    const d = new Date(e.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    acc[d] = (acc[d] ?? 0) + 1;
    return acc;
  }, {});
  const last7Days = Object.entries(byDate).slice(-7);

  const handleExportCSV = () => {
    if (!entries?.length) return;
    const csv = ["email,source,joined_at"]
      .concat(
        entries.map(
          (e) =>
            `${e.email},${e.source},${new Date(e.createdAt).toISOString()}`
        )
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `glow-waitlist-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${entries.length} entries`);
  };

  return (
    <div className="min-h-screen bg-[#050a0f] text-white">
      {/* Header */}
      <div className="border-b border-white/8 bg-black/40 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin/analytics">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white">
                <ArrowLeft className="w-4 h-4 mr-1" /> Admin
              </Button>
            </Link>
            <div className="w-px h-5 bg-white/10" />
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-cyan-400" />
              <h1 className="text-lg font-bold">Waitlist</h1>
              {entries && (
                <Badge className="bg-cyan-500/15 text-cyan-400 border-cyan-500/30 text-xs">
                  {entries.length} signups
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-slate-400 hover:text-white"
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
            <Button
              size="sm"
              onClick={handleExportCSV}
              disabled={!entries?.length}
              className="bg-cyan-500 hover:bg-cyan-400 text-black font-semibold"
            >
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white/4 border border-white/8 rounded-xl p-5">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
              <Users className="w-4 h-4" /> Total Signups
            </div>
            <div className="text-4xl font-bold text-cyan-400">{entries?.length ?? "—"}</div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded-xl p-5">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
              <TrendingUp className="w-4 h-4" /> Last 7 Days
            </div>
            <div className="text-4xl font-bold text-emerald-400">
              {last7Days.reduce((s, [, v]) => s + v, 0)}
            </div>
          </div>
          <div className="bg-white/4 border border-white/8 rounded-xl p-5">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
              <Calendar className="w-4 h-4" /> Latest Signup
            </div>
            <div className="text-sm font-semibold text-white">
              {entries?.length
                ? new Date(entries[entries.length - 1].createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "—"}
            </div>
          </div>
        </div>

        {/* Daily sparkline */}
        {last7Days.length > 0 && (
          <div className="bg-white/4 border border-white/8 rounded-xl p-5 mb-8">
            <h2 className="text-sm font-semibold text-slate-400 mb-4">Signups per Day (last 7 days)</h2>
            <div className="flex items-end gap-2 h-20">
              {last7Days.map(([date, count]) => {
                const max = Math.max(...last7Days.map(([, v]) => v));
                const pct = max > 0 ? (count / max) * 100 : 0;
                return (
                  <div key={date} className="flex flex-col items-center gap-1 flex-1">
                    <div
                      className="w-full bg-cyan-500/70 rounded-t"
                      style={{ height: `${Math.max(pct, 4)}%` }}
                      title={`${count} signup${count !== 1 ? "s" : ""}`}
                    />
                    <span className="text-[10px] text-slate-500 truncate w-full text-center">{date}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Search + table */}
        <div className="bg-white/4 border border-white/8 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-white/8 flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                placeholder="Filter by email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-black/40 border-white/10 text-white placeholder:text-slate-600 text-sm"
              />
            </div>
            {search && (
              <span className="text-xs text-slate-500">
                {filtered.length} of {entries?.length} shown
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="p-12 text-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3" />
              Loading waitlist…
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              {search ? "No emails match your search." : "No signups yet."}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/8">
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">#</th>
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Email</th>
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Source</th>
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry, i) => (
                  <tr
                    key={entry.id}
                    className="border-b border-white/5 hover:bg-white/3 transition-colors"
                  >
                    <td className="px-5 py-3 text-slate-600 tabular-nums">{i + 1}</td>
                    <td className="px-5 py-3 font-mono text-slate-200">{entry.email}</td>
                    <td className="px-5 py-3">
                      <Badge className="bg-slate-800 text-slate-400 border-slate-700 text-xs">
                        {entry.source}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-slate-400 tabular-nums">
                      {new Date(entry.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
