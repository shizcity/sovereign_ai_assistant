import { CheckCircle2, HeartHandshake, Rocket, UsersRound } from "lucide-react";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";

const principles = [
  ["Build for agency", "We make tools that strengthen people’s judgment rather than replacing it."],
  ["Respect the user", "Privacy, clarity, and consent are product requirements—not polish."],
  ["Disagree productively", "Good work improves when diverse perspectives can challenge an idea with care."],
  ["Ship with evidence", "We test assumptions, measure outcomes, and own the consequences of what we release."],
];

export default function Careers() {
  return (
    <PublicPageLayout
      eyebrow="Careers"
      title={<>Help people think <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">with more agency.</span></>}
      description="Glow is building a more deliberate way to work with AI: multiple useful perspectives, clear control over your information, and tools that respect the person making the decision."
    >
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <PublicSection title="Our hiring status">
          <div className="flex items-start gap-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            <div>
              <p className="font-semibold text-white">No open roles at this time</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">We do not currently have advertised positions. When a role opens, the complete job description, location expectations, and application process will appear on this page.</p>
            </div>
          </div>
          <p>We are intentionally building a small, high-trust team. Future openings will prioritize people who are thoughtful about product quality, user safety, and the responsibility that comes with building AI tools.</p>
        </PublicSection>

        <aside className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 via-slate-950 to-violet-500/10 p-7">
          <UsersRound className="h-7 w-7 text-cyan-300" />
          <h2 className="mt-5 text-xl font-bold text-white">Interested in future roles?</h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">Keep an eye on this page. We will list every open role publicly with the details needed to decide whether it is a fit.</p>
          <p className="mt-5 text-xs leading-5 text-slate-500">Glow does not accept applications through social-media direct messages or require applicants to pay for equipment, training, or interviews.</p>
        </aside>
      </div>

      <section className="mt-6 grid gap-5 md:grid-cols-2">
        {principles.map(([title, body], index) => {
          const Icon = [HeartHandshake, Rocket, UsersRound, CheckCircle2][index]!;
          return (
            <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-6">
              <Icon className="h-5 w-5 text-violet-300" />
              <h2 className="mt-4 text-lg font-bold text-white">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{body}</p>
            </article>
          );
        })}
      </section>

      <PublicSection title="What to expect when roles open" className="mt-6">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            ["Clear scope", "Every posting will explain the work, reporting relationship, employment type, and location or remote expectations."],
            ["Practical process", "Our process will focus on conversations and work relevant to the role—not unnecessary hurdles or speculative free work."],
            ["Direct communication", "Candidates will hear whether they are moving forward, and all official hiring communication will come through verified Glow channels."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-white/8 bg-black/20 p-5">
              <h3 className="font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </PublicSection>
    </PublicPageLayout>
  );
}
