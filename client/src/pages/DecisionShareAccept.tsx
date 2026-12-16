import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Loader2, LogIn } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";

export default function DecisionShareAccept() {
  const { token = "" } = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const accept = trpc.decisions.shares.accept.useMutation();

  useEffect(() => {
    if (user && token && !accept.isPending && !accept.data && !accept.error) accept.mutate({ inviteToken: token });
  }, [user, token]);

  if (authLoading || (user && accept.isPending)) {
    return <Shell><Loader2 className="h-8 w-8 animate-spin text-cyan-300" /><p className="text-white/60">Checking your invitation…</p></Shell>;
  }

  if (!user) {
    return <Shell><LogIn className="h-10 w-10 text-cyan-300" /><h1 className="text-2xl font-semibold text-white">Sign in to accept this Decision invite</h1><p className="max-w-md text-sm text-white/55">Use the account whose email address received this invitation. After signing in, open this link again.</p><Link href="/"><Button className="bg-gradient-to-r from-cyan-500 to-indigo-500">Sign in</Button></Link></Shell>;
  }

  if (accept.error) {
    return <Shell><AlertTriangle className="h-10 w-10 text-amber-300" /><h1 className="text-2xl font-semibold text-white">Invitation unavailable</h1><p className="max-w-md text-sm text-white/55">{accept.error.message}</p><Link href="/decisions"><Button variant="outline" className="border-white/15 text-white/75">Back to Decisions</Button></Link></Shell>;
  }

  if (accept.data) {
    return <Shell><CheckCircle2 className="h-10 w-10 text-emerald-300" /><h1 className="text-2xl font-semibold text-white">Decision shared with you</h1><p className="text-sm text-white/55">You have read-only Viewer access. You can review the Decision without triggering any model calls.</p><Button onClick={() => navigate(`/decision/${accept.data.decisionUuid}`)} className="bg-gradient-to-r from-cyan-500 to-indigo-500">Open Decision</Button></Shell>;
  }

  return <Shell><Loader2 className="h-8 w-8 animate-spin text-cyan-300" /><p className="text-white/60">Preparing invitation…</p></Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-[#080910] flex flex-col items-center justify-center gap-4 px-6 text-center">{children}</main>;
}
