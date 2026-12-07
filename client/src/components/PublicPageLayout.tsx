import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { GlowLogo } from "@/components/GlowLogo";
import { trackCtaClicked, trackSignupStarted } from "@/lib/analytics";

interface PublicPageLayoutProps {
  eyebrow: string;
  title: React.ReactNode;
  description: string;
  children: React.ReactNode;
}

const footerLinks = [
  { label: "About", href: "/about" },
  { label: "Journal", href: "/blog" },
  { label: "Careers", href: "/careers" },
  { label: "Privacy & Security", href: "/security" },
  { label: "Terms", href: "/terms" },
];

export function PublicPageLayout({ eyebrow, title, description, children }: PublicPageLayoutProps) {
  return (
    <div className="min-h-screen overflow-hidden bg-[#070b14] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_10%_-10%,rgba(6,182,212,0.16),transparent_28%),radial-gradient(circle_at_88%_15%,rgba(139,92,246,0.14),transparent_25%)]" />

      <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#070b14]/85 px-5 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" aria-label="Go to Glow homepage" className="shrink-0">
            <GlowLogo size="sm" />
          </Link>
          <div className="hidden items-center gap-6 text-sm text-slate-400 md:flex">
            <Link href="/about" className="transition-colors hover:text-white">About</Link>
            <Link href="/blog" className="transition-colors hover:text-white">Journal</Link>
            <Link href="/careers" className="transition-colors hover:text-white">Careers</Link>
            <Link href="/security" className="transition-colors hover:text-white">Privacy</Link>
          </div>
          <a
            href="/chat"
            onClick={() => { trackCtaClicked("header"); trackSignupStarted("public_header"); }}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-cyan-400 px-3.5 py-2 text-sm font-bold text-slate-950 transition-transform duration-150 hover:bg-cyan-300 active:scale-[0.97]"
          >
            Start free <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </nav>

      <main className="relative">
        <section className="mx-auto max-w-6xl px-6 pb-12 pt-16 sm:pb-16 sm:pt-24">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-cyan-300">
            <ArrowLeft className="h-4 w-4" /> Back to Glow
          </Link>
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> {eyebrow}
            </div>
            <h1 className="text-4xl font-black leading-[1.03] tracking-tight text-white sm:text-5xl md:text-6xl">{title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">{description}</p>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-6 pb-20 sm:pb-28">{children}</div>
      </main>

      <footer className="relative border-t border-white/10 bg-[#05080f] px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <GlowLogo size="sm" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">Multi-perspective intelligence for more deliberate thinking.</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-400 sm:justify-end">
            {footerLinks.map((link) => (
              <Link key={link.href} href={link.href} className="transition-colors hover:text-white">{link.label}</Link>
            ))}
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl border-t border-white/5 pt-5 text-xs text-slate-600">© 2026 Glow Labs. All rights reserved.</p>
      </footer>
    </div>
  );
}

export function PublicSection({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-white/[0.035] p-6 shadow-2xl shadow-black/10 sm:p-8 ${className}`}>
      <h2 className="text-xl font-bold text-white sm:text-2xl">{title}</h2>
      <div className="mt-4 space-y-4 text-sm leading-7 text-slate-300 sm:text-base">{children}</div>
    </section>
  );
}
