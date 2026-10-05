import { BrainCircuit, Compass, Fingerprint, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";

const principles = [
  {
    icon: BrainCircuit,
    title: "Perspective beats certainty",
    body: "The best decisions rarely come from a single confident answer. Glow brings distinct reasoning styles into the same conversation so you can compare approaches, surface trade-offs, and choose deliberately.",
  },
  {
    icon: Fingerprint,
    title: "Your thinking stays yours",
    body: "Your conversations, preferences, and memory belong to your account. Privacy is not an add-on; it shapes how Glow is designed, from secure sessions to controls for your stored context.",
  },
  {
    icon: Compass,
    title: "Useful intelligence has a point of view",
    body: "Glow's Sentinels are designed with distinct strengths—strategy, creative challenge, deep analysis, adaptive reflection, disruption, and shadow work—so the product feels like a thoughtful council, not a generic chat window.",
  },
];

export default function About() {
  return (
    <PublicPageLayout
      eyebrow="About Glow"
      title={<>A better answer starts with <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">more than one perspective.</span></>}
      description="Glow is a privacy-first AI workspace that helps people think through difficult questions with a team of specialized Sentinels."
    >
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <PublicSection title="What we are building">
          <p>
            AI should not pressure you into a single answer. It should help you examine a question from several useful angles, understand the tension between them, and make a decision that still feels like your own.
          </p>
          <p>
            Glow turns a solitary prompt into a structured conversation. You can work one-on-one with a Sentinel, bring multiple Sentinels into a shared thread, or convene the Agentic Round Table when a decision deserves a genuine deliberation.
          </p>
          <p>
            The goal is simple: less noise, better context, and clearer next steps.
          </p>
        </PublicSection>

        <aside className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 via-slate-950 to-violet-500/10 p-7 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-400/20"><Sparkles className="h-5 w-5" /></div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Our promise</p>
          <p className="mt-3 text-2xl font-bold leading-tight text-white">AI that expands your judgment—without taking it away.</p>
          <p className="mt-4 text-sm leading-6 text-slate-400">Glow is built for people who want a thinking partner, not just a text generator.</p>
          <Link href="/chat" className="mt-7 inline-flex items-center rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-300/20">Meet the Sentinels</Link>
        </aside>
      </div>

      <section className="mt-6 grid gap-5 md:grid-cols-3">
        {principles.map(({ icon: Icon, title, body }) => (
          <article key={title} className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 transition-transform duration-200 hover:-translate-y-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-300"><Icon className="h-5 w-5" /></div>
            <h2 className="mt-5 text-lg font-bold text-white">{title}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">{body}</p>
          </article>
        ))}
      </section>

      <PublicSection title="How Glow works" className="mt-6">
        <ol className="grid gap-5 md:grid-cols-3">
          {[
            ["01", "Choose a question", "Bring a problem, plan, draft, or decision that matters to you."],
            ["02", "Choose your council", "Select the Sentinel whose perspective fits—or invite several."],
            ["03", "Move with clarity", "Compare the reasoning, save the insight, and take the next informed step."],
          ].map(([number, title, body]) => (
            <li key={number} className="rounded-xl border border-white/8 bg-black/20 p-5">
              <span className="font-mono text-xs font-bold tracking-widest text-cyan-300">{number}</span>
              <h3 className="mt-3 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{body}</p>
            </li>
          ))}
        </ol>
      </PublicSection>
    </PublicPageLayout>
  );
}
