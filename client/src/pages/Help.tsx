import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  MessageSquare, Brain, Mic, Sparkles, Keyboard, ChevronLeft,
  Search, BookOpen, Zap, Users, Volume2, Star, Shield, TrendingUp,
} from "lucide-react";

const SECTIONS = [
  {
    id: "getting-started",
    icon: Zap,
    title: "Getting Started",
    color: "text-cyan-400",
    articles: [
      {
        title: "What is Glow?",
        content: `Glow is a multi-Sentinel AI platform. Instead of one generic AI, you command a team of specialised AI Sentinels — each with a distinct personality, expertise, and communication style. They debate, collaborate, and deliver insights no single AI can match.`,
      },
      {
        title: "Starting your first conversation",
        content: `1. Click the **+** button in the sidebar to create a new conversation.\n2. Select a Sentinel from the dropdown in the chat header — or let Glow auto-route to the best one.\n3. Type your message and press Enter (or Shift+Enter for a new line).\n4. Your Sentinel will respond in its unique style.`,
      },
      {
        title: "Choosing the right Sentinel",
        content: `Each Sentinel has a specialty:\n- **Nova** — Creative Innovator: brainstorming, design, ideation\n- **Sage** — Strategic Thinker: analysis, planning, decisions\n- **Bolt** — Rapid Executor: fast answers, action plans, productivity\n- **Lunaris.Vault** — Deep Knowledge: research, history, philosophy\n- **Rift** — Technical Expert: code, engineering, systems\n- **Mischief.EXE** — Lateral Thinker: unconventional angles, creative disruption\n\nTip: Use the **Round Table** feature to get multiple Sentinels collaborating on a single question.`,
      },
    ],
  },
  {
    id: "sentinels",
    icon: Sparkles,
    title: "Sentinels",
    color: "text-purple-400",
    articles: [
      {
        title: "What makes each Sentinel different?",
        content: `Sentinels are not just different names for the same AI. Each has a distinct system prompt, communication style, and area of expertise. Nova will challenge your assumptions. Sage will ask clarifying questions. Bolt will give you a 3-step action plan. The difference is real and intentional.`,
      },
      {
        title: "Multi-Sentinel conversations (Round Table)",
        content: `Navigate to **Round Table** from the sidebar. You can assign multiple Sentinels to a conversation. Glow will automatically rotate between them, giving each a chance to respond. This surfaces diverse perspectives on the same problem.`,
      },
      {
        title: "Creating custom Sentinels (Creator tier)",
        content: `On the Creator plan, you can build your own Sentinels with a custom name, personality, expertise, and communication style. Navigate to **My Sentinels** and click **Create New Sentinel**. Your custom Sentinel will appear in the Sentinel selector alongside the built-in ones.`,
      },
    ],
  },
  {
    id: "memory",
    icon: Brain,
    title: "Memory System",
    color: "text-green-400",
    articles: [
      {
        title: "How does Glow remember things?",
        content: `Glow maintains a persistent memory for each Sentinel. When you share important context — your goals, preferences, background — the Sentinel stores it and references it in future conversations. Navigate to **Memories** to view, edit, or delete what each Sentinel remembers about you.`,
      },
      {
        title: "Relationship depth",
        content: `The more you interact with a Sentinel, the deeper your relationship grows. Relationship levels (Acquaintance → Familiar → Trusted → Bonded → Legendary) unlock richer context injection, more personalised responses, and relationship milestone notifications.`,
      },
      {
        title: "Managing your memories",
        content: `Go to **Memories** in the sidebar. You can:\n- View memories by Sentinel\n- Delete individual memories\n- See your relationship level with each Sentinel\n- Export your memory data`,
      },
    ],
  },
  {
    id: "voice",
    icon: Mic,
    title: "Voice Mode",
    color: "text-orange-400",
    articles: [
      {
        title: "Using voice input",
        content: `Click the microphone icon in the chat input bar to record a voice message. Glow will transcribe your speech and send it as a message. Supported formats: webm, mp3, wav, ogg, m4a.`,
      },
      {
        title: "Auto-read responses (VOX)",
        content: `Toggle **Auto-read** in the sidebar to have Glow read AI responses aloud. You can control playback speed with the speed slider in Settings → Voice. While audio is playing, you can say voice commands:\n- **"Stop"** — stops playback\n- **"Repeat"** — re-reads the last response\n- **"Slower"** / **"Faster"** — adjusts speed`,
      },
      {
        title: "Wake phrase detection",
        content: `Enable background listening in the chat header. Say **"Hey Glow"** to activate the voice input dialog without touching your keyboard. The green pulsing indicator in the top-right corner shows when background listening is active.`,
      },
    ],
  },
  {
    id: "pro-features",
    icon: Star,
    title: "Pro Features",
    color: "text-yellow-400",
    articles: [
      {
        title: "What's included in Pro?",
        content: `**Pro** unlocks:\n- Unlimited conversations\n- All 6 Sentinels\n- Sentinel customisation (custom tone & focus)\n- Advanced memory & relationship depth\n- Priority response speed\n- Analytics & insights dashboard\n- Email digest summaries`,
      },
      {
        title: "What's included in Creator?",
        content: `**Creator** includes everything in Pro, plus:\n- Build unlimited custom Sentinels\n- Custom personality, expertise, and communication style\n- Custom Sentinels appear in all conversations\n- Early access to new features`,
      },
      {
        title: "Upgrading your plan",
        content: `Navigate to **Settings → Subscription** or click any **Upgrade** prompt in the app. Billing is handled securely via Stripe. You can cancel anytime from Settings.`,
      },
    ],
  },
  {
    id: "privacy",
    icon: Shield,
    title: "Privacy & Security",
    color: "text-blue-400",
    articles: [
      {
        title: "Is my conversation data private?",
        content: `Yes. Your conversations are stored securely and are only accessible to you. Glow does not use your conversations to train AI models. You can export or delete all your data at any time from Settings.`,
      },
      {
        title: "How is authentication handled?",
        content: `Glow uses Manus OAuth for secure authentication. Your session is managed with a signed JWT cookie. No passwords are stored — authentication is handled entirely by the OAuth provider.`,
      },
    ],
  },
];

const FAQ = [
  {
    q: "Why does my Sentinel seem different from last time?",
    a: "Sentinels adapt based on your relationship depth and stored memories. As your relationship grows, responses become more personalised. You can view and manage memories in the Memories section.",
  },
  {
    q: "Can I use Glow on mobile?",
    a: "Yes. Glow is fully responsive and works on mobile browsers. The sidebar collapses into a hamburger menu on small screens. Voice input and TTS playback are supported on mobile Chrome and Safari.",
  },
  {
    q: "Why is voice input not working?",
    a: "Voice input requires microphone permission. Check that your browser has microphone access enabled for glowlabsplus.com. Voice features use the Web Speech API, which is supported in Chrome, Edge, and Safari.",
  },
  {
    q: "How do I delete my account?",
    a: "Go to Settings and scroll to the Danger Zone section. You can delete your account and all associated data there. This action is irreversible.",
  },
  {
    q: "What AI model does Glow use?",
    a: "Glow uses the Manus built-in LLM by default. Pro users can select from additional models in the chat header model selector.",
  },
  {
    q: "Can I export my conversations?",
    a: "Yes. Click the Export All button in the chat sidebar to download all your conversations as a JSON file. Individual conversations can also be exported from the conversation options menu.",
  },
  {
    q: "How do I cancel my subscription?",
    a: "Go to Settings → Subscription and click Manage Billing. You can cancel your subscription from the Stripe billing portal. Your Pro access continues until the end of the billing period.",
  },
];

const SHORTCUTS = [
  { keys: ["Enter"], action: "Send message" },
  { keys: ["Shift", "Enter"], action: "New line in message" },
  { keys: ["⌘/Ctrl", "K"], action: "Focus search" },
  { keys: ["⌘/Ctrl", "N"], action: "New conversation" },
  { keys: ["?"], action: "Open keyboard shortcuts" },
  { keys: ["Esc"], action: "Close dialog / deselect" },
];

export default function Help() {
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const filteredSections = SECTIONS.map((section) => ({
    ...section,
    articles: section.articles.filter(
      (a) =>
        !search ||
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        a.content.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter((s) => !search || s.articles.length > 0);

  const filteredFaq = FAQ.filter(
    (f) =>
      !search ||
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#0a0a14] text-white">
      {/* Header */}
      <div className="border-b border-white/8 bg-[#0d0d1a]/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="text-white/60 hover:text-white gap-2">
              <ChevronLeft className="w-4 h-4" />
              Back to Glow
            </Button>
          </Link>
          <div className="flex items-center gap-2 text-white/40 text-sm">
            <BookOpen className="w-4 h-4" />
            Help & Documentation
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Hero */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-3 bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
            How can we help?
          </h1>
          <p className="text-white/50 text-lg mb-8">
            Everything you need to get the most out of Glow.
          </p>
          <div className="relative max-w-lg mx-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documentation…"
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-cyan-500/50"
            />
          </div>
        </div>

        {/* Section cards */}
        {!search && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-12">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                onClick={() => {
                  setActiveSection(section.id);
                  document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth" });
                }}
                className="flex flex-col items-start gap-2 p-4 rounded-xl bg-white/4 border border-white/8 hover:border-white/20 hover:bg-white/6 transition-all text-left"
              >
                <section.icon className={`w-5 h-5 ${section.color}`} />
                <span className="text-sm font-medium text-white/80">{section.title}</span>
                <span className="text-xs text-white/35">{section.articles.length} articles</span>
              </button>
            ))}
          </div>
        )}

        {/* Articles */}
        <div className="space-y-10">
          {filteredSections.map((section) => (
            <div key={section.id} id={section.id}>
              <div className="flex items-center gap-2 mb-4">
                <section.icon className={`w-5 h-5 ${section.color}`} />
                <h2 className="text-lg font-semibold text-white">{section.title}</h2>
              </div>
              <Accordion type="single" collapsible className="space-y-2">
                {section.articles.map((article, i) => (
                  <AccordionItem
                    key={i}
                    value={`${section.id}-${i}`}
                    className="bg-white/4 border border-white/8 rounded-xl px-4 data-[state=open]:border-white/15"
                  >
                    <AccordionTrigger className="text-white/80 hover:text-white text-sm font-medium py-3 hover:no-underline">
                      {article.title}
                    </AccordionTrigger>
                    <AccordionContent className="text-white/55 text-sm leading-relaxed pb-4 whitespace-pre-line">
                      {article.content.replace(/\*\*(.*?)\*\*/g, '$1')}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))}
        </div>

        {/* FAQ */}
        {filteredFaq.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="w-5 h-5 text-pink-400" />
              <h2 className="text-lg font-semibold text-white">Frequently Asked Questions</h2>
            </div>
            <Accordion type="single" collapsible className="space-y-2">
              {filteredFaq.map((faq, i) => (
                <AccordionItem
                  key={i}
                  value={`faq-${i}`}
                  className="bg-white/4 border border-white/8 rounded-xl px-4 data-[state=open]:border-white/15"
                >
                  <AccordionTrigger className="text-white/80 hover:text-white text-sm font-medium py-3 hover:no-underline text-left">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-white/55 text-sm leading-relaxed pb-4">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        )}

        {/* Keyboard shortcuts */}
        {!search && (
          <div className="mt-12">
            <div className="flex items-center gap-2 mb-4">
              <Keyboard className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-semibold text-white">Keyboard Shortcuts</h2>
            </div>
            <div className="bg-white/4 border border-white/8 rounded-xl overflow-hidden">
              {SHORTCUTS.map((shortcut, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-between px-4 py-3 ${
                    i < SHORTCUTS.length - 1 ? "border-b border-white/6" : ""
                  }`}
                >
                  <span className="text-sm text-white/60">{shortcut.action}</span>
                  <div className="flex items-center gap-1">
                    {shortcut.keys.map((key, ki) => (
                      <span key={ki}>
                        <kbd className="px-2 py-0.5 text-xs bg-white/10 border border-white/15 rounded text-white/70 font-mono">
                          {key}
                        </kbd>
                        {ki < shortcut.keys.length - 1 && (
                          <span className="text-white/30 text-xs mx-1">+</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contact footer */}
        <div className="mt-16 text-center py-8 border-t border-white/8">
          <p className="text-white/40 text-sm mb-3">Still need help?</p>
          <p className="text-white/25 text-xs">
            Reach out via the feedback button in Settings or visit{" "}
            <a href="https://help.manus.im" target="_blank" rel="noopener noreferrer" className="text-cyan-400/70 hover:text-cyan-400 underline">
              help.manus.im
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
