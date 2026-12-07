import { Check, Crown, Sparkles, Zap } from "lucide-react";
import { Link } from "wouter";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";
import { trackSignupStarted } from "@/lib/analytics";

const plans = [
  {
    name: "Free",
    price: "$0",
    note: "For getting familiar with Glow",
    accent: "border-white/10 bg-white/[0.035]",
    icon: Sparkles,
    iconClass: "bg-slate-800 text-slate-200",
    features: ["50 messages each month", "3 built-in Sentinels", "Conversation history", "Basic templates"],
    cta: "Create a free account",
    ctaClass: "border border-white/20 bg-white/5 text-white hover:bg-white/10",
  },
  {
    name: "Pro",
    price: "$19",
    note: "For deeper work across the full council",
    accent: "border-cyan-400/40 bg-gradient-to-b from-cyan-400/[0.12] to-slate-950/80 shadow-[0_0_40px_rgba(34,211,238,0.12)]",
    icon: Zap,
    iconClass: "bg-cyan-300 text-slate-950",
    badge: "Most popular",
    features: ["Unlimited messages", "All 6 built-in Sentinels", "Round Table and multi-Sentinel conversations", "Voice features and unlimited memory", "1 private custom Sentinel", "Priority support"],
    cta: "Choose Pro",
    ctaClass: "bg-cyan-300 text-slate-950 hover:bg-cyan-200",
  },
  {
    name: "Creator",
    price: "$29",
    note: "For people building a larger personal council",
    accent: "border-amber-400/30 bg-gradient-to-b from-amber-400/[0.10] to-slate-950/80",
    icon: Crown,
    iconClass: "bg-amber-300 text-slate-950",
    features: ["Everything in Pro", "Up to 5 custom Sentinels", "Publish and share eligible custom Sentinels", "Custom avatar image upload", "Priority support"],
    cta: "Choose Creator",
    ctaClass: "bg-amber-300 text-slate-950 hover:bg-amber-200",
  },
];

export default function Pricing() {
  return (
    <PublicPageLayout
      eyebrow="Pricing"
      title={<>Choose the council that <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">fits your work.</span></>}
      description="Start with the core Glow experience for free. Upgrade only when you need more capacity, more perspectives, or more room to design your own Sentinel."
    >
      <section aria-label="Glow plans" className="grid gap-5 lg:grid-cols-3">
        {plans.map(({ name, price, note, accent, icon: Icon, iconClass, badge, features, cta, ctaClass }) => (
          <article key={name} className={`relative flex h-full flex-col rounded-2xl border p-6 sm:p-7 ${accent}`}>
            {badge && <span className="absolute right-5 top-5 rounded-full bg-cyan-300 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950">{badge}</span>}
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}><Icon className="h-5 w-5" /></div>
            <h2 className="mt-5 text-2xl font-bold text-white">{name}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{note}</p>
            <p className="mt-6 text-4xl font-black text-white">{price}<span className="ml-1 text-sm font-medium text-slate-400">/month</span></p>
            <ul className="mt-7 flex-1 space-y-3" aria-label={`${name} plan features`}>
              {features.map((feature) => <li key={feature} className="flex gap-2.5 text-sm leading-6 text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />{feature}</li>)}
            </ul>
            <a href="/chat" onClick={() => { if (name === "Free") trackSignupStarted("pricing"); }} className={`mt-8 inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${ctaClass}`}>{cta}</a>
          </article>
        ))}
      </section>

      <PublicSection title="How billing works" className="mt-6">
        <div className="grid gap-5 md:grid-cols-3">
          <div><h3 className="font-semibold text-white">No cost to begin</h3><p className="mt-2">The Free plan does not require a credit card. You can create an account, explore the workspace, and decide whether Glow fits your process.</p></div>
          <div><h3 className="font-semibold text-white">Upgrade in your account</h3><p className="mt-2">When you choose a paid plan, you will see the exact plan and price before checkout. Subscription management is available from Settings after you sign in.</p></div>
          <div><h3 className="font-semibold text-white">Plan details stay visible</h3><p className="mt-2">This page is the public summary of current feature access. The final checkout and approved Terms of Service govern any purchase.</p></div>
        </div>
      </PublicSection>

      <p className="mt-6 text-center text-sm text-slate-500">Questions before you choose? Visit the <Link href="/security" className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200">Privacy &amp; Security</Link> page or start with the Free plan.</p>
    </PublicPageLayout>
  );
}
