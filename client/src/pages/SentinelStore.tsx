import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, Star, Users, Sparkles, TrendingUp, Clock, Filter } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

const CATEGORIES = [
  { value: "all", label: "All" },
  { value: "productivity", label: "Productivity" },
  { value: "creative", label: "Creative" },
  { value: "wellness", label: "Wellness" },
  { value: "finance", label: "Finance" },
  { value: "education", label: "Education" },
  { value: "other", label: "Other" },
];

const SORT_OPTIONS = [
  { value: "popular", label: "Most Popular", icon: TrendingUp },
  { value: "newest", label: "Newest", icon: Clock },
  { value: "rating", label: "Top Rated", icon: Star },
];

type Listing = {
  id: number;
  displayName: string;
  tagline: string;
  category: string;
  tags: string | null;
  pricingType: string;
  priceCents: number;
  isFeatured: boolean;
  subscriberCount: number;
  avgRating: string | null;
  reviewCount: number;
  createdAt: Date;
  primaryColor: string | null;
  symbolEmoji: string | null;
  avatarUrl?: string | null;
  creatorName: string | null;
  creatorId: number;
};

function SentinelCard({ listing, onClick }: { listing: Listing; onClick: () => void }) {
  const color = listing.primaryColor || "#4FC3F7";

  return (
    <button
      onClick={onClick}
      className="group w-full text-left rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all duration-200 overflow-hidden"
    >
      {/* Color accent bar */}
      <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${color}, ${color}88)` }} />

      <div className="p-5">
        {/* Avatar + name row */}
        <div className="flex items-start gap-3 mb-3">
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
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-white text-sm truncate">{listing.displayName}</h3>
              {listing.isFeatured && (
                <Badge className="text-xs px-1.5 py-0 bg-amber-500/20 text-amber-400 border-amber-500/30">
                  Featured
                </Badge>
              )}
              {listing.pricingType === "free" ? (
                <Badge className="text-xs px-1.5 py-0 bg-emerald-500/20 text-emerald-400 border-emerald-500/30">
                  Free
                </Badge>
              ) : (
                <Badge className="text-xs px-1.5 py-0 bg-violet-500/20 text-violet-400 border-violet-500/30">
                  ${(listing.priceCents / 100).toFixed(2)}/mo
                </Badge>
              )}
            </div>
            <p className="text-xs text-white/50 mt-0.5">by {listing.creatorName || "Creator"}</p>
          </div>
        </div>

        {/* Tagline */}
        <p className="text-sm text-white/70 line-clamp-2 mb-4">{listing.tagline}</p>

        {/* Stats row */}
        <div className="flex items-center gap-4 text-xs text-white/40">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {listing.subscriberCount.toLocaleString()}
          </span>
          {Number(listing.avgRating) > 0 && (
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {Number(listing.avgRating).toFixed(1)}
              <span className="text-white/30">({listing.reviewCount})</span>
            </span>
          )}
          <Badge variant="outline" className="text-xs px-1.5 py-0 border-white/10 text-white/40 capitalize ml-auto">
            {listing.category}
          </Badge>
        </div>
      </div>
    </button>
  );
}

function FeaturedCard({ listing, onClick }: { listing: any; onClick: () => void }) {
  const color = listing.primaryColor || "#4FC3F7";
  return (
    <button
      onClick={onClick}
      className="group relative rounded-2xl overflow-hidden border border-white/10 hover:border-white/20 transition-all duration-200 text-left"
      style={{ background: `linear-gradient(135deg, ${color}22 0%, #0a0a1a 100%)` }}
    >
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `radial-gradient(circle at 30% 50%, ${color}15, transparent 70%)` }}
      />
      <div className="relative p-6 flex items-center gap-4">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 overflow-hidden"
          style={{ background: `${color}33`, border: `1px solid ${color}66`, boxShadow: `0 0 20px ${color}33` }}
        >
          {listing.avatarUrl ? (
            <img src={listing.avatarUrl} alt={listing.displayName} className="w-full h-full object-cover" />
          ) : (
            <span className="text-3xl">{listing.symbolEmoji || "✨"}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-bold text-white text-base">{listing.displayName}</h3>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-sm text-white/60 line-clamp-1">{listing.tagline}</p>
          <div className="flex items-center gap-3 mt-2 text-xs text-white/40">
            <span className="flex items-center gap-1"><Users className="w-3 h-3" />{listing.subscriberCount}</span>
            {Number(listing.avgRating) > 0 && (
              <span className="flex items-center gap-1"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{Number(listing.avgRating).toFixed(1)}</span>
            )}
            <span className="text-white/30">by {listing.creatorName}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

export default function SentinelStore() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<"popular" | "newest" | "rating">("popular");

  const debounce = useCallback((value: string) => {
    const timer = setTimeout(() => setDebouncedSearch(value), 400);
    return () => clearTimeout(timer);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    debounce(e.target.value);
  };

  const { data, isLoading } = trpc.store.list.useQuery({
    category,
    search: debouncedSearch || undefined,
    sort,
    page: 1,
    limit: 24,
  });

  const listings = data?.listings ?? [];
  const featured = data?.featured ?? [];

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-violet-400" />
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-white">Sentinel Store</h1>
              <p className="text-sm text-white/50">Discover and subscribe to community-built AI Sentinels</p>
            </div>
            <Button
              className="bg-violet-600 hover:bg-violet-700 text-white shrink-0"
              onClick={() => navigate("/store/publish")}
            >
              Publish a Sentinel
            </Button>
          </div>
        </div>

        {/* Featured row */}
        {featured.length > 0 && (
          <div className="mb-10">
            <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" /> Featured Sentinels
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featured.map((f: any) => (
                <FeaturedCard key={f.id} listing={f} onClick={() => navigate(`/store/${f.id}`)} />
              ))}
            </div>
          </div>
        )}

        {/* Search + Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input
              value={search}
              onChange={handleSearchChange}
              placeholder="Search Sentinels..."
              className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-violet-500/50"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {SORT_OPTIONS.map(({ value, label, icon: Icon }) => (
              <Button
                key={value}
                size="sm"
                variant={sort === value ? "default" : "outline"}
                onClick={() => setSort(value as any)}
                className={sort === value
                  ? "bg-violet-600 hover:bg-violet-700 text-white"
                  : "border-white/10 text-white/60 hover:text-white hover:border-white/20 bg-transparent"
                }
              >
                <Icon className="w-3.5 h-3.5 mr-1.5" />
                {label}
              </Button>
            ))}
          </div>
        </div>

        {/* Category pills */}
        <div className="flex gap-2 flex-wrap mb-8">
          {CATEGORIES.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-150 ${
                category === value
                  ? "bg-violet-600 text-white"
                  : "bg-white/5 text-white/50 hover:bg-white/10 hover:text-white border border-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Listings grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-48 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8 text-white/20" />
            </div>
            <h3 className="text-lg font-semibold text-white/60 mb-2">No Sentinels found</h3>
            <p className="text-sm text-white/30">
              {debouncedSearch ? "Try a different search term" : "Be the first to publish a Sentinel to the Store"}
            </p>
            <Button
              className="mt-6 bg-violet-600 hover:bg-violet-700 text-white"
              onClick={() => navigate("/store/publish")}
            >
              Publish Your Sentinel
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {listings.map((listing: Listing) => (
              <SentinelCard
                key={listing.id}
                listing={listing}
                onClick={() => navigate(`/store/${listing.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
