import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ArrowLeft, Star, Users, MessageSquare, Sparkles, CheckCircle,
  Tag, Calendar, Crown, Send
} from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

function StarRating({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange?.(star)}
          onMouseEnter={() => onChange && setHovered(star)}
          onMouseLeave={() => onChange && setHovered(0)}
          className={onChange ? "cursor-pointer" : "cursor-default"}
        >
          <Star
            className={`w-5 h-5 transition-colors ${
              star <= (hovered || value) ? "fill-amber-400 text-amber-400" : "text-white/20"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export default function SentinelStoreListing() {
  const params = useParams<{ id: string }>();
  const listingId = parseInt(params.id, 10);
  const [, navigate] = useLocation();
  const { user } = useAuth();

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [showReviewForm, setShowReviewForm] = useState(false);

  const { data, isLoading, refetch } = trpc.store.get.useQuery({ id: listingId });
  const { data: subData, refetch: refetchSub } = trpc.store.isSubscribed.useQuery(
    { listingId },
    { enabled: !!user }
  );

  const utils = trpc.useUtils();

  const subscribeMutation = trpc.store.subscribe.useMutation({
    onSuccess: () => {
      toast.success("Subscribed! This Sentinel is now available in your chat.");
      refetchSub();
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const unsubscribeMutation = trpc.store.unsubscribe.useMutation({
    onSuccess: () => {
      toast.success("Unsubscribed from this Sentinel.");
      refetchSub();
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const reviewMutation = trpc.store.review.useMutation({
    onSuccess: () => {
      toast.success("Review submitted!");
      setShowReviewForm(false);
      setReviewText("");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto px-4 py-8 space-y-4">
          <div className="h-8 w-32 bg-white/5 rounded animate-pulse" />
          <div className="h-48 bg-white/5 rounded-2xl animate-pulse" />
          <div className="h-64 bg-white/5 rounded-2xl animate-pulse" />
        </div>
      </DashboardLayout>
    );
  }

  if (!data) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto px-4 py-8 text-center">
          <h2 className="text-xl font-bold text-white mb-2">Sentinel not found</h2>
          <Button variant="outline" onClick={() => navigate("/store")} className="border-white/10 text-white/60">
            Back to Store
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const { listing, reviews } = data;
  const color = listing.primaryColor || "#4FC3F7";
  const isSubscribed = subData?.subscribed ?? false;
  const tags = listing.tags ? JSON.parse(listing.tags) : [];
  const traits = listing.personalityTraits ? JSON.parse(listing.personalityTraits) : [];
  const domains = listing.specializationDomains ? JSON.parse(listing.specializationDomains) : [];

  const handleStartChat = () => {
    if (!user) {
      toast.error("Please sign in to chat with this Sentinel");
      return;
    }
    if (!isSubscribed) {
      toast.error("Subscribe to this Sentinel to start chatting");
      return;
    }
    navigate(`/chat?storeListingId=${listing.id}`);
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Back button */}
        <button
          onClick={() => navigate("/store")}
          className="flex items-center gap-2 text-sm text-white/50 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Store
        </button>

        {/* Hero card */}
        <div
          className="rounded-2xl border border-white/10 overflow-hidden mb-6"
          style={{ background: `linear-gradient(135deg, ${color}18 0%, #0a0a1a 100%)` }}
        >
          {/* Top accent */}
          <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${color}, ${color}44)` }} />

          <div className="p-8">
            <div className="flex flex-col sm:flex-row items-start gap-6">
              {/* Avatar */}
              <div
                className="w-24 h-24 rounded-2xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                style={{
                  background: `${color}22`,
                  border: `2px solid ${color}55`,
                  boxShadow: `0 0 40px ${color}33`
                }}
              >
                {listing.avatarUrl ? (
                  <img src={listing.avatarUrl} alt={listing.displayName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-5xl">{listing.symbolEmoji || "✨"}</span>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h1 className="text-2xl font-bold text-white">{listing.displayName}</h1>
                  {listing.isFeatured && (
                    <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                      <Sparkles className="w-3 h-3 mr-1" /> Featured
                    </Badge>
                  )}
                  {listing.pricingType === "free" ? (
                    <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Free</Badge>
                  ) : (
                    <Badge className="bg-violet-500/20 text-violet-400 border-violet-500/30">
                      ${(listing.priceCents / 100).toFixed(2)}/mo
                    </Badge>
                  )}
                </div>
                <p className="text-white/60 text-sm mb-1">by {listing.creatorName || "Creator"}</p>
                <p className="text-white/80 mb-4">{listing.tagline}</p>

                {/* Stats */}
                <div className="flex flex-wrap gap-4 text-sm text-white/50">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    {listing.subscriberCount.toLocaleString()} subscribers
                  </span>
                  {Number(listing.avgRating) > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      {Number(listing.avgRating).toFixed(1)} ({listing.reviewCount} reviews)
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" />
                    {listing.totalMessages?.toLocaleString() || 0} messages
                  </span>
                  <span className="flex items-center gap-1.5 capitalize">
                    <Tag className="w-4 h-4" />
                    {listing.category}
                  </span>
                </div>
              </div>

              {/* CTA */}
              <div className="flex flex-col gap-2 sm:items-end w-full sm:w-auto">
                {!user ? (
                  <Button
                    className="w-full sm:w-auto bg-violet-600 hover:bg-violet-700 text-white"
                    onClick={() => toast.error("Please sign in to subscribe")}
                  >
                    Sign in to Subscribe
                  </Button>
                ) : isSubscribed ? (
                  <>
                    <Button
                      className="w-full sm:w-auto text-white"
                      style={{ background: color, borderColor: color }}
                      onClick={handleStartChat}
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Chat with {listing.displayName}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full sm:w-auto border-white/10 text-white/40 hover:text-white/60 text-xs"
                      onClick={() => unsubscribeMutation.mutate({ listingId })}
                      disabled={unsubscribeMutation.isPending}
                    >
                      Unsubscribe
                    </Button>
                  </>
                ) : (
                  <Button
                    className="w-full sm:w-auto bg-violet-600 hover:bg-violet-700 text-white"
                    onClick={() => subscribeMutation.mutate({ listingId })}
                    disabled={subscribeMutation.isPending}
                  >
                    {subscribeMutation.isPending ? "Subscribing..." : "Subscribe — Free"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            {listing.description && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-6">
                <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-3">About</h2>
                <p className="text-white/80 leading-relaxed whitespace-pre-line">{listing.description}</p>
              </div>
            )}

            {/* Reviews */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider">
                  Reviews ({listing.reviewCount})
                </h2>
                {isSubscribed && !showReviewForm && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/10 text-white/60 hover:text-white text-xs"
                    onClick={() => setShowReviewForm(true)}
                  >
                    Write a Review
                  </Button>
                )}
              </div>

              {showReviewForm && (
                <div className="mb-6 p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-sm text-white/60">Your rating:</span>
                    <StarRating value={reviewRating} onChange={setReviewRating} />
                  </div>
                  <Textarea
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Share your experience with this Sentinel..."
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 mb-3 resize-none"
                    rows={3}
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="bg-violet-600 hover:bg-violet-700 text-white"
                      onClick={() => reviewMutation.mutate({ listingId, rating: reviewRating, reviewText: reviewText || undefined })}
                      disabled={reviewMutation.isPending}
                    >
                      <Send className="w-3.5 h-3.5 mr-1.5" />
                      Submit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/10 text-white/50"
                      onClick={() => setShowReviewForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {reviews.length === 0 ? (
                <p className="text-white/30 text-sm text-center py-6">No reviews yet. Be the first!</p>
              ) : (
                <div className="space-y-4">
                  {reviews.map((review: any) => (
                    <div key={review.id} className="border-b border-white/5 pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-white/80">{review.userName}</span>
                        <StarRating value={review.rating} />
                      </div>
                      {review.reviewText && (
                        <p className="text-sm text-white/60">{review.reviewText}</p>
                      )}
                      <p className="text-xs text-white/30 mt-1">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Personality traits */}
            {traits.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Personality</h3>
                <div className="flex flex-wrap gap-2">
                  {traits.map((trait: string, i: number) => (
                    <span
                      key={i}
                      className="text-xs px-2.5 py-1 rounded-full border"
                      style={{ borderColor: `${color}44`, color: color, background: `${color}11` }}
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Specializations */}
            {domains.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Specializations</h3>
                <div className="space-y-2">
                  {domains.map((domain: string, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-white/70">
                      <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" style={{ color }} />
                      {domain}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-xs border-white/10 text-white/50">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Creator info */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Creator</h3>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-violet-500/20 flex items-center justify-center">
                  <Crown className="w-4 h-4 text-violet-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{listing.creatorName || "Anonymous"}</p>
                  <p className="text-xs text-white/40">Creator</p>
                </div>
              </div>
            </div>

            {/* Published date */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-center gap-2 text-sm text-white/50">
                <Calendar className="w-4 h-4" />
                Published {new Date(listing.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
