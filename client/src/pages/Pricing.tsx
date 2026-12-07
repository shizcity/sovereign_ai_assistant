import { useEffect, useMemo, useState } from "react";
import { Check, Crown, Sparkles, Zap } from "lucide-react";
import { Link } from "wouter";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";
import { trackSignupStarted, trackUpgradeClicked } from "@/lib/analytics";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";

type BillingInterval = "month" | "year";

const INTERVAL_STORAGE_KEY = "glow-pricing-billing-interval";

const planContent = {
  free: {
    name: "Free",
    badge: undefined,
    note: "Try the full council. Two Round Tables a month, no card.",
    accent: "border-white/10 bg-white/[0.035]",
    icon: Sparkles,
    iconClass: "bg-slate-800 text-slate-200",
    features: ["2 Round Tables each month", "50 messages each month", "3 built-in Sentinels", "Conversation history", "Basic templates"],
    cta: "Create a free account",
    ctaClass: "border border-white/20 bg-white/5 text-white hover:bg-white/10",
  },
  pro: {
    name: "Pro",
    note: "For decisions you make every week. Unlimited Round Tables, all six Sentinels, voice.",
    accent: "border-cyan-400/40 bg-gradient-to-b from-cyan-400/[0.12] to-slate-950/80 shadow-[0_0_40px_rgba(34,211,238,0.12)]",
    icon: Zap,
    iconClass: "bg-cyan-300 text-slate-950",
    badge: "Most popular",
    features: ["Unlimited messages", "Unlimited Round Tables", "All 6 built-in Sentinels", "Voice features and unlimited memory", "1 custom Sentinel", "Priority support"],
    cta: "Choose Pro",
    ctaClass: "bg-cyan-300 text-slate-950 hover:bg-cyan-200",
  },
  studio: {
    name: "Studio",
    badge: undefined,
    note: "For people whose thinking is worth sharing. Publish your Sentinels and give them to your audience.",
    accent: "border-amber-400/30 bg-gradient-to-b from-amber-400/[0.10] to-slate-950/80",
    icon: Crown,
    iconClass: "bg-amber-300 text-slate-950",
    features: ["Everything in Pro", "Up to 10 custom Sentinels", "Publish and share eligible custom Sentinels", "Custom avatar image upload", "Priority support"],
    cta: "Choose Studio",
    ctaClass: "bg-amber-300 text-slate-950 hover:bg-amber-200",
  },
} as const;

function priceFor(plan: "free" | "pro" | "studio", interval: BillingInterval): { primary: string; secondary?: string } {
  if (plan === "free") return { primary: "$0" };
  if (plan === "pro") return interval === "year"
    ? { primary: "$190/year", secondary: "that's $15.83 a month — save 17%" }
    : { primary: "$19/month" };
  return interval === "year"
    ? { primary: "$490/year", secondary: "$40.83 a month — save 17%" }
    : { primary: "$49/month" };
}

export default function Pricing() {
  const { user } = useAuth();
  const [interval, setInterval] = useState<BillingInterval>("year");
  const createCheckout = trpc.subscription.createCheckoutSession.useMutation({
    onSuccess: (data) => data.url && window.open(data.url, "_blank"),
    onError: (error) => toast.error(`Failed to start checkout: ${error.message}`),
  });

  useEffect(() => {
    try {
      const remembered = window.localStorage.getItem(INTERVAL_STORAGE_KEY);
      if (remembered === "month" || remembered === "year") setInterval(remembered);
    } catch {}
  }, []);

  const plans = useMemo(() => Object.entries(planContent).map(([key, plan]) => ({
    key: key as keyof typeof planContent,
    ...plan,
    price: priceFor(key as keyof typeof planContent, interval),
  })), [interval]);

  const selectInterval = (next: BillingInterval) => {
    setInterval(next);
    try { window.localStorage.setItem(INTERVAL_STORAGE_KEY, next); } catch {}
  };

  const handlePaidPlan = (plan: "pro" | "studio") => {
    const tier = plan === "studio" ? "creator" : "pro";
    trackUpgradeClicked(tier, "pricing");
    if (user) {
      createCheckout.mutate({ tier, billingInterval: interval });
      return;
    }
    window.location.href = `/chat?upgrade=${tier}&billing=${interval}`;
  };

  return (
    <PublicPageLayout
      eyebrow="Pricing"
      title={<>Choose the council that <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">fits your work.</span></>}
      description="Start with the core Glow experience for free. Upgrade when you need more capacity, more perspectives, or more room to design and share your own Sentinel."
    >
      <div className="mb-7 flex justify-center">
        <div role="group" aria-label="Billing interval" className="inline-flex rounded-full border border-white/15 bg-white/[0.04] p-1">
          {(["year", "month"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => selectInterval(option)}
              aria-pressed={interval === option}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${interval === option ? "bg-cyan-300 text-slate-950" : "text-slate-300 hover:text-white"}`}
            >
              {option === "year" ? "Annual — save 17%" : "Monthly"}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Glow plans" className="grid gap-5 lg:grid-cols-3">
        {plans.map(({ key, name, price, note, accent, icon: Icon, iconClass, badge, features, cta, ctaClass }) => (
          <article key={key} className={`relative flex h-full flex-col rounded-2xl border p-6 sm:p-7 ${accent}`}>
            {badge && <span className="absolute right-5 top-5 rounded-full bg-cyan-300 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950">{badge}</span>}
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}><Icon className="h-5 w-5" /></div>
            <h2 className="mt-5 text-2xl font-bold text-white">{name}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{note}</p>
            <p className="mt-6 text-4xl font-black text-white">{price.primary}</p>
            {price.secondary && <p className="mt-2 text-sm font-medium text-cyan-200">{price.secondary}</p>}
            <ul className="mt-7 flex-1 space-y-3" aria-label={`${name} plan features`}>
              {features.map((feature) => <li key={feature} className="flex gap-2.5 text-sm leading-6 text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />{feature}</li>)}
            </ul>
            {key === "free" ? (
              <a href="/chat" onClick={() => trackSignupStarted("pricing")} className={`mt-8 inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${ctaClass}`}>{cta}</a>
            ) : (
              <button type="button" onClick={() => handlePaidPlan(key)} disabled={createCheckout.isPending} className={`mt-8 inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${ctaClass}`}>
                {createCheckout.isPending ? "Opening checkout…" : cta}
              </button>
            )}
          </article>
        ))}
      </section>

      <PublicSection title="How billing works" className="mt-6">
        <div className="grid gap-5 md:grid-cols-3">
          <div><h3 className="font-semibold text-white">No cost to begin</h3><p className="mt-2">The Free plan does not require a credit card. You can create an account, explore the workspace, and decide whether Glow fits your process.</p></div>
          <div><h3 className="font-semibold text-white">Choose your rhythm</h3><p className="mt-2">Switch between annual and monthly pricing above. Checkout uses the interval you selected and shows the exact charge before you pay.</p></div>
          <div><h3 className="font-semibold text-white">Plan details stay visible</h3><p className="mt-2">Your account shows the actual subscription interval, renewal date, and recurring price. Legacy subscribers keep their grandfathered price.</p></div>
        </div>
      </PublicSection>

      <p className="mt-6 text-center text-sm text-slate-500">Questions before you choose? Visit the <Link href="/security" className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200">Privacy &amp; Security</Link> page or start with the Free plan.</p>
    </PublicPageLayout>
  );
}
