import { Database, Eye, Key, Lock, Mail, Shield, Trash2 } from "lucide-react";
import { GlowLogo } from "@/components/GlowLogo";
import { Link } from "wouter";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function Section({ icon, title, children }: SectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-400/20 to-violet-400/20">{icon}</div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
      </div>
      <div className="space-y-3 pl-12 text-sm leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300">{children}</span>;
}

export default function SecurityPrivacy() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#070b14] to-[#0a0f1a]">
      <nav className="sticky top-0 z-40 flex items-center justify-between border-b border-cyan-400/10 bg-[#070b14]/85 px-6 py-4 backdrop-blur-xl">
        <Link href="/"><GlowLogo size="sm" /></Link>
        <Link href="/" className="text-sm text-slate-400 transition-colors hover:text-white">← Back to Glow</Link>
      </nav>

      <main className="mx-auto max-w-3xl space-y-12 px-6 py-16">
        <header className="space-y-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-300"><Shield className="h-4 w-4" /> Security &amp; Privacy</div>
          <h1 className="text-4xl font-bold leading-tight text-white">Clear controls for your <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">Glow workspace.</span></h1>
          <p className="mx-auto max-w-xl text-lg text-slate-400">This page describes the product controls and technical safeguards currently implemented in Glow. It is written to be specific about what the product does—not to overstate provider or legal guarantees.</p>
          <div className="flex flex-wrap justify-center gap-2 pt-2"><Pill>HTTPS delivery</Pill><Pill>HttpOnly session cookies</Pill><Pill>Account-scoped authorization</Pill><Pill>Rate-limited APIs</Pill></div>
        </header>

        <div className="h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />

        <div className="space-y-10">
          <Section icon={<Lock className="h-5 w-5 text-cyan-300" />} title="Account and conversation access">
            <p>Glow uses Manus OAuth for sign-in. The application stores the resulting signed session in an HttpOnly cookie so browser JavaScript cannot read the session token. HTTPS is enforced for the published site.</p>
            <p>Server procedures apply account ownership checks before returning or changing account-scoped content such as conversations, memories, and Sentinel settings. Public-facing conversation references use generated UUIDs where they are exposed; internal database relationships remain protected by authorization checks.</p>
          </Section>

          <Section icon={<Eye className="h-5 w-5 text-cyan-300" />} title="Information used to operate Glow">
            <p>Glow processes the information needed to provide the workspace, including account details supplied by the sign-in provider, messages and replies in your conversations, Sentinel preferences, memories you create, and operational usage records such as message or token counts.</p>
            <p>Payments are handled through Stripe when you choose a paid plan. Authentication and platform services are provided through Manus. Those providers operate under their own policies and may process the information needed to provide their respective services.</p>
          </Section>

          <Section icon={<Database className="h-5 w-5 text-cyan-300" />} title="Your in-product controls">
            <p>You can delete individual conversations and Sentinel memories from the relevant areas of the signed-in workspace. Glow also provides conversation export functionality so you can retrieve supported conversation data from your account.</p>
            <p>Account-wide deletion is handled as a request rather than a self-service button at this time. Do not rely on this page for a particular retention period until the final commercial privacy policy and deletion workflow are published.</p>
          </Section>

          <Section icon={<Key className="h-5 w-5 text-cyan-300" />} title="Application safeguards">
            <ul className="list-disc space-y-1.5 pl-5 text-slate-300 marker:text-cyan-300">
              <li>HTTP security headers, including transport security and content security restrictions.</li>
              <li>Rate limits for general API traffic, authentication, AI messages, voice requests, and checkout operations.</li>
              <li>Input validation and size limits on user-supplied requests.</li>
              <li>Authorization checks for account-owned resources.</li>
              <li>Dependency-audit checks in the project release workflow.</li>
            </ul>
            <p>Security controls reduce risk; no online service can guarantee that a security incident will never occur.</p>
          </Section>

          <Section icon={<Trash2 className="h-5 w-5 text-cyan-300" />} title="Privacy and deletion requests">
            <p>If you want to ask for access, correction, export, or deletion of personal information associated with a Glow account, contact the privacy team with the email address tied to your account. Requests are reviewed under the final applicable privacy policy and law.</p>
            <p><a href="mailto:privacy@glowlabsplus.com" className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200">privacy@glowlabsplus.com</a></p>
          </Section>

          <Section icon={<Mail className="h-5 w-5 text-cyan-300" />} title="Security reporting">
            <p>To report a potential security issue, use the contact information published in <a href="/.well-known/security.txt" className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200">security.txt</a>. Please avoid including sensitive personal data in an initial report.</p>
          </Section>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />
        <p className="text-center text-xs text-slate-500">Last updated: October 17, 2026 · <a href="https://glowlabsplus.com" className="underline underline-offset-2 hover:text-slate-300">glowlabsplus.com</a></p>
      </main>
    </div>
  );
}
