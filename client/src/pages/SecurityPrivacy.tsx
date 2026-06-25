import { Shield, Lock, Eye, Trash2, Globe, Database, Key, Mail, CheckCircle } from "lucide-react";
import { GlowLogo } from "@/components/GlowLogo";
import { Link } from "wouter";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function Section({ icon, title, children }: SectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg, rgba(6,182,212,0.2), rgba(139,92,246,0.2))", border: "1px solid rgba(6,182,212,0.25)" }}
        >
          {icon}
        </div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
      </div>
      <div className="pl-12 text-gray-300 text-sm leading-relaxed space-y-2">
        {children}
      </div>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
      style={{ background: "rgba(6,182,212,0.12)", color: "#22d3ee", border: "1px solid rgba(6,182,212,0.2)" }}
    >
      <CheckCircle className="w-3 h-3" />
      {children}
    </span>
  );
}

export default function SecurityPrivacy() {
  return (
    <div
      className="min-h-screen"
      style={{ background: "linear-gradient(180deg, #070b14 0%, #0a0f1a 100%)" }}
    >
      {/* Nav bar */}
      <nav
        className="sticky top-0 z-40 flex items-center justify-between px-6 py-4"
        style={{ background: "rgba(7,11,20,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(6,182,212,0.1)" }}
      >
        <Link href="/">
          <GlowLogo size="sm" />
        </Link>
        <Link href="/" className="text-sm text-gray-400 hover:text-white transition-colors">
          ← Back to Glow
        </Link>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-16 space-y-12">
        {/* Hero */}
        <div className="text-center space-y-4">
          <div
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
            style={{ background: "rgba(6,182,212,0.1)", border: "1px solid rgba(6,182,212,0.2)", color: "#22d3ee" }}
          >
            <Shield className="w-4 h-4" />
            Security &amp; Privacy
          </div>
          <h1 className="text-4xl font-bold text-white leading-tight">
            Your conversations.<br />
            <span style={{ background: "linear-gradient(90deg, #06b6d4, #8b5cf6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Your data.
            </span>
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto">
            Glow is built on a foundation of privacy-first design. Here is exactly how we protect your information and what rights you have over it.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Pill>HTTPS everywhere</Pill>
            <Pill>HttpOnly cookies</Pill>
            <Pill>No data selling</Pill>
            <Pill>GDPR-aligned</Pill>
            <Pill>CCPA-aligned</Pill>
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: "1px", background: "linear-gradient(90deg, transparent, rgba(6,182,212,0.3), transparent)" }} />

        {/* Sections */}
        <div className="space-y-10">

          <Section icon={<Lock className="w-5 h-5 text-cyan-400" />} title="Conversation Protection">
            <p>
              Every conversation you have with a Sentinel is transmitted over TLS (HTTPS). Messages are stored in an encrypted-at-rest database and are only accessible to your authenticated account. No other user — including Glow staff — can read your conversations without your explicit consent.
            </p>
            <p>
              Conversations are identified internally by auto-incremented integer IDs, but all public-facing references use randomly generated UUIDs to prevent sequential enumeration attacks (IDOR hardening).
            </p>
          </Section>

          <Section icon={<Key className="w-5 h-5 text-cyan-400" />} title="Session Management">
            <p>
              Authentication is handled via Manus OAuth and a signed JWT stored in an <strong className="text-white">HttpOnly, Secure cookie</strong>. This means your session token is never accessible to JavaScript running in the browser, protecting you from XSS-based session theft.
            </p>
            <p>
              Sessions expire automatically. You can log out at any time from the Settings page to immediately invalidate your session on all devices.
            </p>
          </Section>

          <Section icon={<Eye className="w-5 h-5 text-cyan-400" />} title="What Data We Collect">
            <p>We collect only what is necessary to operate the service:</p>
            <ul className="list-disc list-inside space-y-1 text-gray-400">
              <li><span className="text-gray-300">Account information</span> — your name and email from your OAuth provider.</li>
              <li><span className="text-gray-300">Conversation history</span> — messages you send and AI replies, stored so you can revisit them.</li>
              <li><span className="text-gray-300">Usage metadata</span> — token counts and model usage for billing and rate-limiting purposes.</li>
              <li><span className="text-gray-300">Sentinel preferences</span> — which Sentinels you use, customisations, and memory you explicitly create.</li>
            </ul>
            <p className="mt-2">
              We do <strong className="text-white">not</strong> collect browsing history, device fingerprints, or any data beyond what you directly provide.
            </p>
          </Section>

          <Section icon={<Database className="w-5 h-5 text-cyan-400" />} title="How Sentinel Memory Works">
            <p>
              Sentinels can remember context you explicitly share — your name, preferences, ongoing projects — to provide more personalised responses. This memory is stored in your account and is only used to enrich conversations with your chosen Sentinel.
            </p>
            <p>
              You can view, edit, or delete all Sentinel memory at any time from the <strong className="text-white">Settings → Sentinel Memory</strong> page. Deleting memory is immediate and permanent.
            </p>
          </Section>

          <Section icon={<Globe className="w-5 h-5 text-cyan-400" />} title="Data Retention Policy">
            <p>
              Your conversation history is retained for as long as your account is active. If you delete a conversation, it is permanently removed from our database within 30 days. If you delete your account, all associated data — conversations, messages, Sentinel memory, and settings — is permanently deleted within 30 days.
            </p>
            <p>
              Anonymised, aggregated usage statistics (e.g. "X messages sent this month") may be retained for operational purposes and cannot be linked back to your account.
            </p>
          </Section>

          <Section icon={<Shield className="w-5 h-5 text-cyan-400" />} title="GDPR &amp; CCPA Compliance">
            <p>
              Glow respects your rights under the General Data Protection Regulation (GDPR) and the California Consumer Privacy Act (CCPA). Regardless of where you are located, you have the right to:
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-400">
              <li><span className="text-gray-300">Access</span> — request a copy of all data we hold about you.</li>
              <li><span className="text-gray-300">Rectification</span> — correct inaccurate personal data.</li>
              <li><span className="text-gray-300">Erasure</span> — request deletion of your account and all associated data.</li>
              <li><span className="text-gray-300">Portability</span> — export your conversation history in JSON or Markdown format at any time.</li>
              <li><span className="text-gray-300">Objection</span> — opt out of any future data processing beyond core service delivery.</li>
            </ul>
          </Section>

          <Section icon={<Shield className="w-5 h-5 text-cyan-400" />} title="We Never Sell Your Data">
            <p>
              Glow does not sell, rent, or trade your personal data to third parties. We do not use your conversations to train AI models without your explicit opt-in consent. Your data is used solely to deliver and improve the Glow service for you.
            </p>
            <p>
              Third-party services we use (Stripe for payments, Manus OAuth for authentication) each operate under their own privacy policies and receive only the minimum data necessary for their function.
            </p>
          </Section>

          <Section icon={<Shield className="w-5 h-5 text-cyan-400" />} title="Security Infrastructure">
            <p>
              Glow's backend is protected by multiple layers of security hardening:
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-400">
              <li><span className="text-gray-300">HTTP security headers</span> via Helmet.js (CSP, HSTS, X-Content-Type-Options, etc.).</li>
              <li><span className="text-gray-300">IP-based rate limiting</span> on all API endpoints to prevent abuse and brute-force attacks.</li>
              <li><span className="text-gray-300">Input validation</span> on all user-supplied data with strict size and format limits.</li>
              <li><span className="text-gray-300">Ownership checks</span> on every data access operation to prevent cross-account data leakage.</li>
              <li><span className="text-gray-300">Dependency auditing</span> — our CI pipeline runs <code className="text-cyan-300 bg-white/5 px-1 rounded">pnpm audit --audit-level=critical</code> on every build.</li>
            </ul>
          </Section>

          <Section icon={<Trash2 className="w-5 h-5 text-cyan-400" />} title="Data Deletion Requests">
            <p>
              To request deletion of your account and all associated data, you can:
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-400">
              <li>Use the <strong className="text-white">Delete Account</strong> option in <strong className="text-white">Settings → Account</strong>.</li>
              <li>Email us directly at <a href="mailto:privacy@glowlabsplus.com" className="text-cyan-400 underline underline-offset-2">privacy@glowlabsplus.com</a> with your account email.</li>
            </ul>
            <p>
              We will process all deletion requests within 30 days and send a confirmation to your registered email address.
            </p>
          </Section>

          <Section icon={<Mail className="w-5 h-5 text-cyan-400" />} title="Contact &amp; Questions">
            <p>
              If you have any questions about how Glow handles your data, or if you would like to exercise any of your privacy rights, please contact us:
            </p>
            <div
              className="rounded-xl p-4 space-y-1"
              style={{ background: "rgba(6,182,212,0.06)", border: "1px solid rgba(6,182,212,0.15)" }}
            >
              <p className="text-white font-medium">Glow Labs Privacy Team</p>
              <p>
                <a href="mailto:privacy@glowlabsplus.com" className="text-cyan-400 underline underline-offset-2">
                  privacy@glowlabsplus.com
                </a>
              </p>
              <p className="text-gray-500 text-xs">We aim to respond to all privacy requests within 5 business days.</p>
            </div>
          </Section>
        </div>

        {/* Footer note */}
        <div style={{ height: "1px", background: "linear-gradient(90deg, transparent, rgba(6,182,212,0.3), transparent)" }} />
        <p className="text-center text-gray-600 text-xs">
          Last updated: June 2026 · Glow Labs Inc. · <a href="/" className="text-gray-500 hover:text-gray-400 underline underline-offset-2">glowlabsplus.com</a>
        </p>
      </div>
    </div>
  );
}
