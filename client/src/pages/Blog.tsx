import { ArrowUpRight, Clock3, Lightbulb, MessageSquareText, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";

const stories = [
  {
    icon: MessageSquareText,
    category: "Product thinking",
    readTime: "4 min read",
    title: "Why one AI answer is rarely enough",
    summary: "The most valuable questions usually contain competing truths. We explore why a council of perspectives can lead to more grounded decisions than a single, polished response.",
    body: "A single model can give you a fast answer. But speed and certainty are not the same as judgment. Glow's multi-Sentinel approach is designed to make disagreement visible: one perspective can prioritize execution, another can stress-test assumptions, and another can surface context that changes the decision. The point is not to manufacture consensus. It is to give you a clearer picture before you act.",
  },
  {
    icon: ShieldCheck,
    category: "Privacy",
    readTime: "3 min read",
    title: "Data sovereignty is a product decision",
    summary: "Privacy cannot be a late-stage settings panel. It has to shape how identity, memory, conversations, and access controls are designed from the first interaction.",
    body: "When an AI product remembers context, that memory should be legible and controllable. Glow is built around account-scoped conversations, secure session handling, and tools that let you manage the information you choose to retain. We believe trust comes from clear boundaries, plain language, and meaningful controls—not from vague promises.",
  },
  {
    icon: Lightbulb,
    category: "Practice",
    readTime: "5 min read",
    title: "A simple ritual for decisions with real stakes",
    summary: "Before asking an AI what to do, define the trade-off. This three-part prompt ritual helps turn a vague question into a useful deliberation.",
    body: "Start with the decision, not the desired answer. Name the outcome you want, the constraint you cannot ignore, and the evidence that would change your mind. Then invite perspectives that challenge the default path. Glow's Round Table is designed for this kind of work: each Sentinel contributes a different lens so you can spot the gap between an attractive idea and a durable one.",
  },
];

export default function Blog() {
  return (
    <PublicPageLayout
      eyebrow="The Glow Journal"
      title={<>Ideas for thinking with <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">more intention.</span></>}
      description="Notes on multi-perspective AI, deliberate decision-making, and the product principles behind Glow."
    >
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-500/15 via-slate-950 to-cyan-400/10 p-7 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Launch edition</p>
          <h2 className="mt-4 text-3xl font-bold leading-tight text-white">The case for more thoughtful AI.</h2>
          <p className="mt-4 text-sm leading-7 text-slate-400">The Glow Journal is where we share how we design for clarity, agency, and better questions—not just faster output.</p>
          <Link href="/chat" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 transition-colors hover:text-cyan-200">Try the thinking space <ArrowUpRight className="h-4 w-4" /></Link>
        </aside>
        <PublicSection title="From the journal">
          <p>Three foundational reads for people who want AI to improve the quality of their thinking.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {stories.map((story, index) => (
              <a key={story.title} href={`#story-${index + 1}`} className="rounded-xl border border-white/10 bg-black/20 p-4 transition-colors hover:border-cyan-400/30 hover:bg-cyan-400/[0.04]">
                <p className="text-xs font-semibold text-cyan-300">{story.category}</p>
                <h3 className="mt-2 text-sm font-semibold leading-5 text-white">{story.title}</h3>
              </a>
            ))}
          </div>
        </PublicSection>
      </div>

      <div className="mt-6 space-y-6">
        {stories.map(({ icon: Icon, category, readTime, title, summary, body }, index) => (
          <article id={`story-${index + 1}`} key={title} className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/[0.035] p-6 sm:p-9">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              <span className="inline-flex items-center gap-2 text-cyan-300"><Icon className="h-4 w-4" /> {category}</span>
              <span className="h-1 w-1 rounded-full bg-slate-600" />
              <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> {readTime}</span>
            </div>
            <h2 className="mt-4 max-w-3xl text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h2>
            <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300">{summary}</p>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">{body}</p>
          </article>
        ))}
      </div>
    </PublicPageLayout>
  );
}
