import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CheckCircle, XCircle, Star, Sparkles, Users, Clock, ArrowLeft } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

const STATUS_TABS = ["pending", "approved", "rejected", "suspended"] as const;

export default function AdminStoreModeration() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [activeStatus, setActiveStatus] = useState<typeof STATUS_TABS[number]>("pending");
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  const { data: listings, refetch, isLoading } = trpc.store.adminList.useQuery(
    { status: activeStatus },
    { enabled: (user as any)?.role === "admin" }
  );

  const reviewMutation = trpc.store.adminReview.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Sentinel ${vars.action}d successfully`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const featureMutation = trpc.store.adminFeature.useMutation({
    onSuccess: () => { toast.success("Featured status updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  if ((user as any)?.role !== "admin") {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Admin Access Required</h2>
          <Button variant="outline" onClick={() => navigate("/")} className="border-white/10 text-white/60">
            Go Home
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => navigate("/store")} className="text-white/50 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white">Store Moderation</h1>
            <p className="text-sm text-white/50">Review and manage Sentinel Store listings</p>
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 mb-8">
          {STATUS_TABS.map((status) => (
            <button
              key={status}
              onClick={() => setActiveStatus(status)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
                activeStatus === status ? "bg-violet-600 text-white" : "text-white/50 hover:text-white"
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <div key={i} className="h-40 bg-white/5 rounded-xl animate-pulse" />)}
          </div>
        ) : !listings?.length ? (
          <div className="text-center py-16 text-white/30">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No {activeStatus} listings</p>
          </div>
        ) : (
          <div className="space-y-4">
            {listings.map((listing: any) => {
              const color = listing.primaryColor || "#4FC3F7";
              return (
                <div key={listing.id} className="rounded-xl border border-white/10 bg-white/5 p-6">
                  <div className="flex items-start gap-4">
                    {/* Avatar */}
                    <div
                      className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                      style={{ background: `${color}22`, border: `1px solid ${color}44` }}
                    >
                      {listing.avatarUrl ? (
                        <img src={listing.avatarUrl} alt={listing.displayName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl">{listing.symbolEmoji || "✨"}</span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-semibold text-white">{listing.displayName}</h3>
                        <Badge variant="outline" className="text-xs border-white/10 text-white/40 capitalize">
                          {listing.category}
                        </Badge>
                        {listing.isFeatured && (
                          <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">
                            <Sparkles className="w-3 h-3 mr-1" /> Featured
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-white/60 mb-1">{listing.tagline}</p>
                      <p className="text-xs text-white/40 mb-3">by {listing.creatorName} · submitted {new Date(listing.createdAt).toLocaleDateString()}</p>
                      {listing.description && (
                        <p className="text-sm text-white/50 bg-white/5 rounded-lg p-3 mb-3 line-clamp-3">{listing.description}</p>
                      )}
                      <div className="flex flex-wrap gap-3 text-xs text-white/40 mb-4">
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" />{listing.subscriberCount}</span>
                        {Number(listing.avgRating) > 0 && (
                          <span className="flex items-center gap-1"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{Number(listing.avgRating).toFixed(1)}</span>
                        )}
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />ID: {listing.id}</span>
                      </div>

                      {/* Review note input */}
                      {activeStatus === "pending" && (
                        <Textarea
                          value={reviewNotes[listing.id] ?? ""}
                          onChange={(e) => setReviewNotes((n) => ({ ...n, [listing.id]: e.target.value }))}
                          placeholder="Optional: add a note for the creator (shown on rejection)"
                          className="bg-white/5 border-white/10 text-white placeholder:text-white/30 resize-none text-sm mb-3"
                          rows={2}
                        />
                      )}

                      {/* Action buttons */}
                      <div className="flex flex-wrap gap-2">
                        {activeStatus === "pending" && (
                          <>
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => reviewMutation.mutate({
                                listingId: listing.id,
                                action: "approve",
                                reviewNote: reviewNotes[listing.id] || undefined,
                              })}
                              disabled={reviewMutation.isPending}
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              className="bg-red-600 hover:bg-red-700 text-white"
                              onClick={() => reviewMutation.mutate({
                                listingId: listing.id,
                                action: "reject",
                                reviewNote: reviewNotes[listing.id] || undefined,
                              })}
                              disabled={reviewMutation.isPending}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1.5" />
                              Reject
                            </Button>
                          </>
                        )}
                        {activeStatus === "approved" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className={`border-white/10 text-sm ${listing.isFeatured ? "text-amber-400 border-amber-500/30" : "text-white/50"}`}
                              onClick={() => featureMutation.mutate({ listingId: listing.id, featured: !listing.isFeatured })}
                              disabled={featureMutation.isPending}
                            >
                              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                              {listing.isFeatured ? "Unfeature" : "Feature"}
                            </Button>
                            <Button
                              size="sm"
                              className="bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/20"
                              onClick={() => reviewMutation.mutate({ listingId: listing.id, action: "suspend" })}
                              disabled={reviewMutation.isPending}
                            >
                              Suspend
                            </Button>
                          </>
                        )}
                        {(activeStatus === "rejected" || activeStatus === "suspended") && (
                          <Button
                            size="sm"
                            className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/20"
                            onClick={() => reviewMutation.mutate({ listingId: listing.id, action: "approve" })}
                            disabled={reviewMutation.isPending}
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                            Re-approve
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
