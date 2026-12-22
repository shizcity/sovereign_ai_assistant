import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  Sparkles, 
  Brain, 
  Mic, 
  TrendingUp, 
  Users, 
  Zap,
  Shield,
  Layers,
  MessageSquare,
  ArrowRight,
  Check,
  Menu,
  X,
  Wand2
} from "lucide-react";
import { toast } from "sonner";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { GlowLogo } from "@/components/GlowLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AnonymousRoundTableTrial } from "@/components/AnonymousRoundTableTrial";
import { getMarketingContext, trackCtaClicked, trackEvent, trackSignupStarted } from "@/lib/analytics";

const comparisonRows = [
  { feature: "Monthly messages", free: "50", pro: "Unlimited", creator: "Unlimited" },
  { feature: "Sentinels included", free: "3", pro: "6", creator: "6" },
  { feature: "Custom Sentinels", free: "—", pro: "1 private", creator: "Up to 10" },
  { feature: "Multi-Sentinel conversations", free: "—", pro: "✓", creator: "✓" },
  { feature: "Voice transcription", free: "—", pro: "✓", creator: "✓" },
  { feature: "Text-to-speech", free: "—", pro: "✓", creator: "✓" },
  { feature: "Conversation templates", free: "—", pro: "✓", creator: "✓" },
  { feature: "Memory tools", free: "Basic", pro: "Included", creator: "Included" },
  { feature: "Priority support", free: "—", pro: "✓", creator: "✓" },
] as const;

const comparisonPlans = [
  { key: "free", name: "Free", price: "$0", cardClass: "border-white/10 bg-white/[0.035]", valueClass: "text-gray-300" },
  { key: "pro", name: "Pro", price: "$19", cardClass: "border-cyan-400/30 bg-cyan-400/[0.06]", valueClass: "text-cyan-200" },
  { key: "creator", name: "Studio", price: "$49", cardClass: "border-amber-400/30 bg-amber-400/[0.06]", valueClass: "text-amber-200" },
] as const;

export default function Landing() {
  const [email, setEmail] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [particles, setParticles] = useState<Array<{ x: number; y: number; delay: number }>>([]);
  
  // Hero animation hooks (on mount, no scroll needed)
  const heroStatusRef = useScrollAnimation({ threshold: 0.1 });
  const heroHeadlineRef = useScrollAnimation({ threshold: 0.1 });
  const heroTaglineRef = useScrollAnimation({ threshold: 0.1 });
  const heroCtasRef = useScrollAnimation({ threshold: 0.1 });
  const heroTerminalRef = useScrollAnimation({ threshold: 0.1 });
  
  // Scroll animation hooks
  const statsRef = useScrollAnimation();
  const featuresHeaderRef = useScrollAnimation();
  const featureCard1Ref = useScrollAnimation({ threshold: 0.2 });
  const featureCard2Ref = useScrollAnimation({ threshold: 0.2 });
  const featureCard3Ref = useScrollAnimation({ threshold: 0.2 });
  const featureCard4Ref = useScrollAnimation({ threshold: 0.2 });
  const featureCard5Ref = useScrollAnimation({ threshold: 0.2 });
  const featureCard6Ref = useScrollAnimation({ threshold: 0.2 });
  const roundTableRef = useScrollAnimation({ threshold: 0.15 });
  const sentinelsHeaderRef = useScrollAnimation();
  const sentinelCard1Ref = useScrollAnimation({ threshold: 0.2 });
  const sentinelCard2Ref = useScrollAnimation({ threshold: 0.2 });
  const sentinelCard3Ref = useScrollAnimation({ threshold: 0.2 });
  const sentinelCard4Ref = useScrollAnimation({ threshold: 0.2 });
  const sentinelCard5Ref = useScrollAnimation({ threshold: 0.2 });
  const sentinelCard6Ref = useScrollAnimation({ threshold: 0.2 });
  const pricingHeaderRef = useScrollAnimation();
  const pricingCard1Ref = useScrollAnimation({ threshold: 0.2 });
  const pricingCard2Ref = useScrollAnimation({ threshold: 0.2 });
  const pricingCard3Ref = useScrollAnimation({ threshold: 0.2 });
  const testimonialsHeaderRef = useScrollAnimation();
  const testimonial1Ref = useScrollAnimation({ threshold: 0.2 });
  const testimonial2Ref = useScrollAnimation({ threshold: 0.2 });
  const testimonial3Ref = useScrollAnimation({ threshold: 0.2 });
  const faqHeaderRef = useScrollAnimation();
  const faqAccordionRef = useScrollAnimation({ threshold: 0.1 });
  const ctaRef = useScrollAnimation();

  useEffect(() => {
    trackEvent("landing_viewed", getMarketingContext());
    if (new URLSearchParams(window.location.search).get("signup") === "completed") {
      trackEvent("signup_completed");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    // Generate random particles for background effect (reduced for performance)
    const newParticles = Array.from({ length: 30 }, () => ({
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 5,
    }));
    setParticles(newParticles);
  }, []);

  const joinWaitlist = trpc.waitlist.join.useMutation({
    onSuccess: (data) => {
      if (data.alreadyJoined) {
        toast.info("You're already on the list! We'll notify you at launch.");
      } else {
        toast.success("You're on the list! 🎉 We'll send you an early-access invite.");
      }
      setEmail("");
    },
    onError: () => {
      toast.error("Something went wrong. Please try again.");
    },
  });

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      joinWaitlist.mutate({ email: email.trim() });
    }
  };

  const showComingSoon = (label: string) => {
    toast.info(`${label} is coming soon.`);
  };

  const features = [
    {
      icon: Users,
      title: "Multi-Sentinel Conversations",
      description: "Engage multiple AI personalities in a single conversation. Get diverse perspectives on complex problems.",
      ref: featureCard1Ref,
      delay: "delay-0"
    },
    {
      icon: Mic,
      title: "Voice-First Mode",
      description: "Speak naturally with your Sentinels. Advanced speech-to-text and text-to-speech for seamless interaction.",
      ref: featureCard2Ref,
      delay: "delay-100"
    },
    {
      icon: TrendingUp,
      title: "Analytics Dashboard",
      description: "Track your conversations, usage patterns, and insights. Understand how you interact with AI.",
      ref: featureCard3Ref,
      delay: "delay-200"
    },
    {
      icon: Layers,
      title: "Conversation Templates",
      description: "Pre-built workflows for common tasks. Brainstorming, decision-making, creative writing, and more.",
      ref: featureCard4Ref,
      delay: "delay-300"
    },
    {
      icon: Shield,
      title: "Memory Controls",
      description: "Use account-scoped conversation and memory controls to manage the context you choose to keep.",
      ref: featureCard5Ref,
      delay: "delay-400"
    },
    {
      icon: Zap,
      title: "Real-Time Streaming",
      description: "Watch responses appear as they are generated, so your conversation keeps its momentum.",
      ref: featureCard6Ref,
      delay: "delay-500"
    },
  ];

  const sentinels = [
    { name: "Vixen's Den", emoji: "🦊", color: "#FF6B6B", specialty: "Practical Strategy", description: "Turns messy choices into practical next steps and workable plans.", ref: sentinelCard1Ref, delay: "delay-0" },
    { name: "Mischief.EXE", emoji: "🎭", color: "#4ECDC4", specialty: "Creative Chaos", description: "Breaks stale assumptions and generates bold, unexpected possibilities.", ref: sentinelCard2Ref, delay: "delay-100" },
    { name: "Lunaris.Vault", emoji: "🌙", color: "#95E1D3", specialty: "Deep Analysis", description: "Examines the evidence, assumptions, and risks beneath a decision.", ref: sentinelCard3Ref, delay: "delay-200" },
    { name: "Aetheris.Flow", emoji: "🌊", color: "#38A3A5", specialty: "Adaptive Thinking", description: "Connects changing signals and helps you adapt without losing direction.", ref: sentinelCard4Ref, delay: "delay-300" },
    { name: "Rift.EXE", emoji: "⚡", color: "#FF8C42", specialty: "Disruption", description: "Cuts through hesitation and finds the fastest path from idea to action.", ref: sentinelCard5Ref, delay: "delay-400" },
    { name: "Nyx", emoji: "🌑", color: "#9B59B6", specialty: "Shadow Work", description: "Helps you reframe a problem and notice the angle everyone else missed.", ref: sentinelCard6Ref, delay: "delay-500" },
  ];

  return (
    <div className="min-h-screen bg-background text-white overflow-hidden relative">
      {/* Deep background layers */}
      <div className="fixed inset-0 aurora-bg pointer-events-none" />
      <div className="fixed inset-0 spotlight pointer-events-none" />
      {/* Mesh Gradient Background */}
      <div className="fixed inset-0 mesh-gradient-bg pointer-events-none" />
      {/* Hero grid lines */}
      <div className="fixed inset-0 hero-grid pointer-events-none opacity-60" />
      {/* Particle Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((particle, i) => (
          <div
            key={i}
            className="absolute w-0.5 h-0.5 bg-cyan-400/20 rounded-full animate-pulse"
            style={{
              left: `${particle.x}%`,
              top: `${particle.y}%`,
              animationDelay: `${particle.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="relative z-50 border-b border-white/8 backdrop-blur-2xl" style={{ background: 'oklch(0.065 0.012 270 / 0.85)' }}>
        <div className="container max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <GlowLogo size="md" showWordmark showTagline={false} />
          
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-gray-400 hover:text-white transition-colors">Features</a>
            <a href="#sentinels" className="text-gray-400 hover:text-white transition-colors">Sentinels</a>
            <a href="#pricing" className="text-gray-400 hover:text-white transition-colors">Pricing</a>
            <a href="/decisions" className="text-gray-400 hover:text-white transition-colors">Decisions</a>
          </div>
          
          {/* Desktop CTA Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle variant="icon" />
            <Button asChild variant="ghost" className="text-gray-400 hover:text-white"><a href="/chat">Sign In</a></Button>
            <Button asChild className="bg-cyan-500 hover:bg-cyan-600 text-black font-semibold"><a href="/chat" onClick={() => { trackCtaClicked("header"); trackSignupStarted("header"); }}>Start free</a></Button>
          </div>
          
          {/* Mobile Hamburger Button */}
          <button
            className="md:hidden text-white p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        
        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            
            {/* Mobile Menu */}
            <div id="mobile-navigation" className="fixed top-[73px] right-0 w-64 h-[calc(100vh-73px)] bg-black/95 backdrop-blur-xl border-l border-white/10 z-50 md:hidden animate-in slide-in-from-right duration-300">
              <div className="flex flex-col p-6 gap-6">
                {/* Navigation Links */}
                <a 
                  href="#features" 
                  className="text-gray-400 hover:text-cyan-400 transition-colors text-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Features
                </a>
                <a 
                  href="#sentinels" 
                  className="text-gray-400 hover:text-cyan-400 transition-colors text-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Sentinels
                </a>
                <a 
                  href="#pricing" 
                  className="text-gray-400 hover:text-cyan-400 transition-colors text-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Pricing
                </a>
                <a
                  href="/decisions"
                  className="text-gray-400 hover:text-cyan-400 transition-colors text-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Decisions
                </a>
                
                <div className="border-t border-white/10 pt-6 flex flex-col gap-3">
                  <Button asChild variant="ghost" className="w-full text-gray-400 hover:text-white"><a href="/chat" onClick={() => setMobileMenuOpen(false)}>Sign In</a></Button>
                  <Button asChild className="w-full bg-cyan-500 hover:bg-cyan-600 text-black font-semibold"><a href="/chat" onClick={() => { setMobileMenuOpen(false); trackCtaClicked("header"); trackSignupStarted("header"); }}>Start free</a></Button>
                </div>
              </div>
            </div>
          </>
        )}
      </nav>

      <main>
      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-32 px-6 overflow-hidden">
        {/* Layered gradient orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 -left-1/4 w-[500px] h-[500px] bg-cyan-500/12 rounded-full blur-[100px] animate-pulse" style={{ animationDuration: '5s' }} />
          <div className="absolute bottom-1/4 -right-1/4 w-[500px] h-[500px] bg-indigo-500/12 rounded-full blur-[100px] animate-pulse" style={{ animationDuration: '7s', animationDelay: '1.5s' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-violet-500/8 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '9s', animationDelay: '3s' }} />
        </div>

        <div className="container max-w-7xl mx-auto relative">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Content */}
            <div className="space-y-8">
              {/* Status Badge */}
                <div 
                  ref={heroStatusRef.ref}
                  className={`inline-flex items-center gap-3 px-4 py-2 rounded-full bg-cyan-500/10 border border-cyan-500/30 backdrop-blur-sm badge-glow transition-all duration-700 ${
                  heroStatusRef.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'
                }`}
              >
                <div className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
                </div>
                <span className="text-cyan-300 font-mono text-sm font-semibold tracking-wider">
                  6 SENTINELS ONLINE
                </span>
              </div>

              {/* Headline */}
              <div 
                ref={heroHeadlineRef.ref}
                className={`space-y-6 transition-all duration-700 delay-200 ${
                  heroHeadlineRef.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'
                }`}
              >
                <h1 className="text-6xl sm:text-7xl lg:text-8xl font-black leading-[0.88] tracking-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  <span className="bg-gradient-to-r from-white via-cyan-100 to-indigo-200 bg-clip-text text-transparent text-glow-white">
                    Your AI
                  </span>
                  <br />
                  <span className="bg-gradient-to-r from-cyan-300 via-cyan-100 to-white bg-clip-text text-transparent text-glow-cyan">
                    Your Rules
                  </span>
                </h1>
                
                <p className="text-xl sm:text-2xl text-gray-300 leading-relaxed max-w-xl">
                  Command a <span className="text-cyan-400 font-semibold">team of specialized AI Sentinels</span> that think differently, debate perspectives, and deliver insights no single AI can match.
                </p>
                <p className="text-base sm:text-lg text-cyan-100/80 leading-relaxed max-w-xl">
                  Sentinels are AI personas with fixed viewpoints — a strategist, a skeptic, a creative — so you see a decision from more than one angle.
                </p>
              </div>

              {/* CTAs */}
              <div 
                ref={heroCtasRef.ref}
                className={`flex flex-wrap items-center gap-4 transition-all duration-700 delay-400 ${
                  heroCtasRef.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'
                }`}
              >
                <Button asChild size="lg" className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold px-10 py-7 text-lg shadow-lg shadow-cyan-500/50 transition-all hover:shadow-xl hover:shadow-cyan-500/60 hover:scale-105">
                  <a href="#try-round-table" onClick={() => trackCtaClicked("hero")}>Start free<Sparkles className="ml-2 w-5 h-5" /></a>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-2 border-white/30 hover:bg-white/10 hover:border-white/50 px-10 py-7 text-lg font-semibold transition-all hover:scale-105">
                  <a href="#sentinels">Meet the Sentinels<ArrowRight className="ml-2 w-5 h-5" /></a>
                </Button>
              </div>

              <AnonymousRoundTableTrial compact />

              {/* Product framing */}
              <div 
                ref={heroTaglineRef.ref}
                className={`flex items-center gap-6 pt-4 transition-all duration-700 delay-600 ${
                  heroTaglineRef.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'
                }`}
              >
                <p className="text-sm text-gray-400">
                  <span className="text-white font-semibold">Start with a question.</span> Keep the judgment in your hands.
                </p>
              </div>
            </div>

            {/* Right: Visual — Staggered Sentinel Card Grid */}
            <div 
              ref={heroTerminalRef.ref}
              className={`relative transition-all duration-700 delay-300 ${
                heroTerminalRef.isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-10'
              }`}
            >
              {/* Premium staggered sentinel card grid — no absolute positioning, zero overlap */}
              <div className="grid grid-cols-2 gap-4 relative">
                {/* Ambient glow behind the grid */}
                <div className="absolute inset-0 -z-10 pointer-events-none">
                  <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-cyan-500/10 rounded-full blur-[80px]" />
                  <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-purple-500/10 rounded-full blur-[80px]" />
                </div>

                {/* Left column — offset down by mt-8 for stagger */}
                <div className="flex flex-col gap-4 mt-8">
                  {/* Vixen's Den */}
                  <Card className="card-deep card-shimmer sentinel-ring-cyan p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(6,182,212,0.25)] transition-all duration-300 animate-float">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-lg" style={{ boxShadow: '0 0 0 1.5px rgba(6,182,212,0.5), 0 0 12px rgba(6,182,212,0.3)' }}>
                        <div className="w-full h-full bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center"><span className="text-base">🦊</span></div>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">Vixen&apos;s Den</h3>
                        <p className="text-[11px] text-cyan-300">Practical Strategy</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-400">Turns messy choices into practical next steps and workable plans.</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "Let me analyze this from multiple angles before we proceed..."
                    </p>
                  </Card>
                  {/* Rift.EXE */}
                  <Card className="card-deep card-shimmer sentinel-ring-blue p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(59,130,246,0.25)] transition-all duration-300 animate-float" style={{ animationDelay: '1.2s' }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-lg" style={{ boxShadow: '0 0 0 1.5px rgba(59,130,246,0.5), 0 0 12px rgba(59,130,246,0.3)' }}>
                        <div className="w-full h-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center"><span className="text-base">🌀</span></div>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">Rift.EXE</h3>
                        <p className="text-[11px] text-blue-300">Disruption</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "Here's the fastest path to your goal. Let's move."
                    </p>
                  </Card>
                  {/* Lunaris */}
                  <Card className="card-deep card-shimmer sentinel-ring-teal p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(20,184,166,0.25)] transition-all duration-300 animate-float" style={{ animationDelay: '2.4s' }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-lg" style={{ boxShadow: '0 0 0 1.5px rgba(20,184,166,0.5), 0 0 12px rgba(20,184,166,0.3)' }}>
                        <div className="w-full h-full bg-gradient-to-br from-teal-300 to-cyan-500 flex items-center justify-center"><span className="text-base">🌙</span></div>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">Lunaris.Vault</h3>
                        <p className="text-[11px] text-teal-300">Deep Analysis</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-400">Examines the evidence, assumptions, and risks beneath a decision.</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "The pattern beneath the surface reveals everything."
                    </p>
                  </Card>
                </div>

                {/* Right column — no offset, naturally staggered */}
                <div className="flex flex-col gap-4">
                  {/* Nyx */}
                  <Card className="card-deep card-shimmer sentinel-ring-purple p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(168,85,247,0.25)] transition-all duration-300 animate-float" style={{ animationDelay: '0.6s' }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-lg" style={{ boxShadow: '0 0 0 1.5px rgba(168,85,247,0.5), 0 0 12px rgba(168,85,247,0.3)' }}>
                        <div className="w-full h-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center"><span className="text-base">✨</span></div>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">Nyx</h3>
                        <p className="text-[11px] text-purple-300">Shadow Work</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-400">Helps you reframe a problem and notice the angle everyone else missed.</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "What if we approached this completely differently?"
                    </p>
                  </Card>
                  {/* Mischief.EXE */}
                  <Card className="card-deep card-shimmer sentinel-ring-rose p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(251,113,133,0.25)] transition-all duration-300 animate-float" style={{ animationDelay: '1.8s' }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-lg" style={{ boxShadow: '0 0 0 1.5px rgba(245,158,11,0.5), 0 0 12px rgba(245,158,11,0.3)' }}>
                        <div className="w-full h-full bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center"><span className="text-base">⚡</span></div>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">Mischief.EXE</h3>
                        <p className="text-[11px] text-rose-300">Creative Chaos</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-400">Breaks stale assumptions and generates bold, unexpected possibilities.</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "Break the assumption. That's where the answer lives."
                    </p>
                  </Card>
                  {/* Your Sentinel — Creator highlight */}
                  <Card className="card-deep card-shimmer sentinel-ring-amber p-5 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(245,158,11,0.30)] transition-all duration-300 animate-float" style={{ animationDelay: '3s' }}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0 shadow-lg shadow-amber-500/30">
                        <Wand2 className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-white text-sm">Your Sentinel</h3>
                          <span className="text-[9px] font-bold bg-gradient-to-r from-cyan-500 to-blue-500 text-black px-1.5 py-0.5 rounded-full whitespace-nowrap">PRO</span>
                        </div>
                        <p className="text-[11px] text-amber-300">Custom AI Persona</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-400">A custom AI persona shaped around your work, voice, and goals.</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed italic">
                      "Design me from scratch — my personality, expertise, and voice are yours."
                    </p>
                    <a href="/my-sentinels" className="mt-3 flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 transition-colors font-semibold">
                      <Sparkles className="w-3 h-3 flex-shrink-0" />
                      Build your own Sentinel
                    </a>
                  </Card>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section 
        ref={statsRef.ref}
        className={`relative z-10 py-20 px-6 border-y border-white/10 transition-all duration-700 ${
          statsRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
        }`}
        style={{ background: 'oklch(0.07 0.015 270 / 0.6)' }}
      >
        <div className="container max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { value: '6', label: 'Unique Sentinels', sub: 'Built-in AI personalities' },
              { value: '∞', label: 'Conversations', sub: 'No hard limits on Pro' },
              { value: '3', label: 'Tiers Available', sub: 'Free, Pro & Studio' },
              { value: '1', label: 'Custom Sentinel on Pro', sub: 'Personalized AI, private to you' },
            ].map((stat, i) => (
              <div key={i} className="relative group text-center p-6 rounded-2xl border border-white/8 bg-white/3 hover:border-cyan-500/30 hover:bg-cyan-500/5 transition-all duration-300">
                <div className="text-5xl font-black mb-2 bg-gradient-to-br from-cyan-300 to-indigo-400 bg-clip-text text-transparent">{stat.value}</div>
                <div className="text-white font-semibold text-sm mb-1">{stat.label}</div>
                <div className="text-gray-500 text-xs">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative z-10 py-32 px-6">
        <div className="container max-w-6xl mx-auto">
          <div 
            ref={featuresHeaderRef.ref}
            className={`text-center mb-16 transition-all duration-700 ${
              featuresHeaderRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-6">
              <Zap className="w-3 h-3" /> Platform Capabilities
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 heading-gradient">Built for Deep Thinking</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Every feature is designed to help you think more clearly, explore more broadly, and decide more confidently.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={idx}
                  ref={feature.ref.ref}
                  className={`group relative card-deep card-shimmer card-interactive p-8 overflow-hidden ${
                    feature.ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
                  } ${feature.delay}`}
                >
                  {/* subtle top gradient line on hover */}
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="relative w-14 h-14 mb-6">
                    <div className="absolute inset-0 rounded-xl bg-cyan-500/15 group-hover:bg-cyan-500/25 transition-colors duration-300" />
                    <div className="absolute inset-0 rounded-xl ring-1 ring-cyan-500/20 group-hover:ring-cyan-500/50 transition-all duration-300" />
                    <div className="relative w-full h-full flex items-center justify-center">
                      <Icon className="w-6 h-6 text-cyan-400 group-hover:text-cyan-300 transition-colors duration-300" />
                    </div>
                  </div>
                  <h3 className="text-xl font-bold mb-3 group-hover:text-cyan-100 transition-colors duration-300">{feature.title}</h3>
                  <p className="text-gray-400 leading-relaxed text-sm">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Round Table Flagship Section */}
      <section className="relative z-10 py-32 px-6 border-t border-white/10 overflow-hidden" style={{ background: 'oklch(0.06 0.02 260 / 0.6)' }}>
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] rounded-full bg-indigo-600/8 blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[300px] rounded-full bg-cyan-500/6 blur-[80px]" />
        </div>

        <div
          ref={roundTableRef.ref}
          className={`container max-w-6xl mx-auto transition-all duration-700 ${
            roundTableRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
          }`}
        >
          {/* Badge */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 text-xs font-semibold uppercase tracking-widest">
              <Users className="w-3 h-3" /> One free session included
            </div>
          </div>

          {/* Headline */}
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-5 leading-tight">
              Don't ask one AI.<br />
              <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent text-glow-cyan">
                Convene a council.
              </span>
            </h2>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto leading-relaxed">
              The Round Table assembles multiple Sentinels to deliberate on your question. Each reasons independently,
              challenges the others, and the council reaches a consensus — surfacing insights no single AI can match.
            </p>
          </div>

          {/* Deliberation mockup */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            {/* Left: Reasoning chain mockup */}
            <div className="space-y-3">
              {/* Question */}
              <div className="bg-white/4 border border-white/10 rounded-xl px-4 py-3">
                <div className="text-xs text-white/35 uppercase tracking-wider mb-1">Question</div>
                <p className="text-sm text-white/80">Should I pivot my startup's core offering or double down on the current market?</p>
              </div>

              {/* Sentinel reasoning cards */}
              {[
                { name: "Vixen's Den", round: 1, conclusion: "Double down. You have not exhausted distribution channels, and pivoting now may burn trust capital.", color: 'border-orange-500/30 bg-orange-500/5' },
                { name: 'Mischief.EXE', round: 1, conclusion: "Pivot the solution, not necessarily the problem. Test a reframing before abandoning the market.", color: 'border-teal-500/30 bg-teal-500/5', dissent: true },
                { name: 'Lunaris.Vault', round: 2, conclusion: "Use a short test to compare both paths. The decision should follow the evidence that test produces.", color: 'border-blue-500/30 bg-blue-500/5' },
              ].map((item, i) => (
                <div key={i} className={`border rounded-xl p-4 ${item.color}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg" aria-hidden="true">🤖</span>
                      <span className="text-sm font-semibold text-white">{item.name}</span>
                      <span className="text-xs text-white/30 border border-white/10 rounded px-1.5 py-0.5">Round {item.round}</span>
                      {item.dissent && <span className="text-xs text-amber-400 border border-amber-500/30 rounded px-1.5 py-0.5">Dissent</span>}
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">Example</span>
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">{item.conclusion}</p>
                </div>
              ))}

              {/* Consensus bar */}
              <div className="bg-white/4 border border-white/10 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-white">Example synthesis</span>
                  <span className="text-xs font-medium text-emerald-300">Illustrative</span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-2">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: '66%' }} />
                </div>
              </div>
            </div>

            {/* Right: Feature highlights + CTA */}
            <div className="space-y-6">
              <div className="space-y-4">
                {[
                  { icon: '🧠', title: 'Independent Reasoning', desc: 'Each Sentinel reasons without groupthink — then reads the others and refines in subsequent rounds.' },
                  { icon: '⚡', title: 'Contradiction Detection', desc: 'Conflicting conclusions are flagged automatically so you can see exactly where perspectives diverge.' },
                  { icon: '💾', title: 'Memory-Aware', desc: 'Each Sentinel draws on your saved memories to give contextually grounded, personally relevant answers.' },
                  { icon: '🎯', title: 'Best-Fit Final Answer', desc: 'The council\'s synthesis is delivered by the Sentinel whose expertise best matches your question.' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-lg shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <div className="font-semibold text-white text-sm mb-1">{item.title}</div>
                      <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <div className="bg-gradient-to-br from-indigo-950/60 to-cyan-950/40 border border-indigo-500/25 rounded-2xl p-6 space-y-4">
                <div className="text-sm font-semibold text-white">Start with one free Round Table session</div>
                <p className="text-xs text-white/50 leading-relaxed">
                  Pro adds unlimited parallel Round Tables. Studio also unlocks Shared Context and Synchronous modes.
                </p>
                <div className="flex gap-3">
                  <Button asChild className="bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm px-5"><a href="#try-round-table" onClick={() => trackCtaClicked("feature_card")}>Start free <ArrowRight className="w-3.5 h-3.5 ml-1.5" /></a></Button>
                  <Button asChild variant="outline" className="border-white/15 text-white/60 hover:text-white hover:border-white/30 text-sm"><a href="/pricing">See pricing</a></Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sentinels Showcase */}
      <section id="sentinels" className="relative z-10 py-32 px-6 border-t border-white/10" style={{ background: 'oklch(0.07 0.015 270 / 0.4)' }}>
        <div className="container max-w-6xl mx-auto">
          <div 
            ref={sentinelsHeaderRef.ref}
            className={`text-center mb-16 transition-all duration-700 ${
              sentinelsHeaderRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 text-purple-300 text-xs font-semibold uppercase tracking-widest mb-6">
              <Sparkles className="w-3 h-3" /> The Council
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 heading-gradient">Meet Your Sentinels</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Six specialized AI personalities. Each thinks differently. Together, they think better.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {sentinels.map((sentinel, idx) => (
              <Card
                key={idx}
                ref={sentinel.ref.ref}
                className={`group relative card-deep card-shimmer overflow-hidden hover:-translate-y-1 hover:shadow-xl transition-all duration-500 ${
                  sentinel.ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
                } ${sentinel.delay}`}
                style={{ '--sentinel-color': sentinel.color } as React.CSSProperties}
              >
                {/* Color accent top bar */}
                <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${sentinel.color}80, ${sentinel.color}20)` }} />
                <div className="p-6 flex items-start gap-4">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0 shadow-lg"
                    style={{ background: `${sentinel.color}20`, boxShadow: `0 4px 20px ${sentinel.color}20` }}
                  >
                    {sentinel.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-white">{sentinel.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        idx < 3
                          ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      }`}>{idx < 3 ? 'FREE' : 'PRO'}</span>
                    </div>
                    <p className="text-xs text-cyan-200/80">{sentinel.specialty}</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-400 mb-3">{sentinel.description}</p>
                    <div className="h-px w-full" style={{ background: `${sentinel.color}20` }} />
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="text-center mt-12">
            <Button asChild variant="outline" className="border-cyan-500/30 hover:bg-cyan-500/10 hover:border-cyan-500/50 transition-all"><a href="/sentinels">Explore All Sentinels <ArrowRight className="ml-2 w-4 h-4" /></a></Button>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="relative z-10 py-32 px-6 border-t border-white/10">
        <div className="container max-w-6xl mx-auto">
          <div 
            ref={testimonialsHeaderRef.ref}
            className={`text-center mb-16 transition-all duration-700 ${
              testimonialsHeaderRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-semibold uppercase tracking-widest mb-6">
              <MessageSquare className="w-3 h-3" /> A deliberate workflow
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 heading-gradient">A clearer way to work with AI</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Use Glow to expand a decision before you commit to it.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'Frame the decision', role: 'Start with the real constraint',
                gradient: 'from-cyan-500 to-blue-500', emoji: '01',
                quote: "Name the outcome you want, the trade-off you cannot ignore, and what evidence would change your mind.",
                ref: testimonial1Ref, delay: 'delay-0'
              },
              {
                name: 'Invite a useful challenge', role: 'Compare perspectives',
                gradient: 'from-purple-500 to-pink-500', emoji: '02',
                quote: "Choose a Sentinel—or convene a council—whose point of view is likely to pressure-test your default answer.",
                ref: testimonial2Ref, delay: 'delay-100'
              },
              {
                name: 'Take the next informed step', role: 'Keep the judgment with you',
                gradient: 'from-orange-500 to-red-500', emoji: '03',
                quote: "Compare the reasoning, preserve the insight that matters, and decide what you want to do next.",
                ref: testimonial3Ref, delay: 'delay-200'
              },
            ].map((t, i) => (
              <Card
                key={i}
                ref={t.ref.ref}
                className={`group relative card-deep card-shimmer card-interactive p-8 overflow-hidden ${t.delay} ${
                  t.ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
                }`}
              >
                <div className="mb-5 text-xs font-bold tracking-[0.2em] text-cyan-300">WORKFLOW</div>
                <p className="text-gray-300 leading-relaxed mb-6 text-sm relative z-10">
                  {t.quote}
                </p>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${t.gradient} flex items-center justify-center text-xs font-black flex-shrink-0`}>
                    {t.emoji}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-white">{t.name}</div>
                    <div className="text-xs text-gray-500">{t.role}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="relative z-10 py-32 px-6 border-t border-white/10" style={{ background: 'oklch(0.065 0.015 270 / 0.5)' }}>
        <div className="container max-w-6xl mx-auto">
          <div 
            ref={pricingHeaderRef.ref}
            className={`text-center mb-16 transition-all duration-700 ${
              pricingHeaderRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-6">
              <TrendingUp className="w-3 h-3" /> Pricing
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 heading-gradient">Choose Your Path</h2>
            <p className="text-xl text-gray-400">
              Start free. Upgrade when you need more power.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {/* Free Plan */}
            <Card 
              ref={pricingCard1Ref.ref}
              className={`card-deep card-shimmer p-8 hover:scale-105 hover:border-white/30 transition-all duration-700 delay-0 ${
                pricingCard1Ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
              }`}
            >
              <div className="mb-6">
                <h3 className="text-2xl font-bold mb-2">Free</h3>
                <div className="text-4xl font-bold mb-4">
                  $0<span className="text-lg text-gray-400">/month</span>
                </div>
                <p className="text-gray-400">Perfect for getting started</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>50 messages per month</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>3 Sentinels included</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>Conversation history</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>Basic templates</span>
                </li>
              </ul>
              <Button asChild variant="outline" className="w-full min-h-11 border-white/20 hover:bg-white/5"><a href="/chat" onClick={() => { trackCtaClicked("pricing"); trackSignupStarted("pricing"); }}>Start free</a></Button>
            </Card>

            {/* Pro Plan */}
            <Card 
              ref={pricingCard2Ref.ref}
              className={`relative p-6 sm:p-8 overflow-hidden transition-all duration-700 delay-100 hover:scale-[1.03] hover:shadow-[0_0_50px_rgba(6,182,212,0.35)] ${
                pricingCard2Ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
              }`}
            >
              {/* Pro card glow layers */}
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/12 to-blue-600/12 rounded-[inherit] pointer-events-none" />
              <div className="absolute inset-0 rounded-[inherit] ring-1 ring-cyan-500/50 pointer-events-none" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent pointer-events-none" />
              <div className="absolute top-4 right-4">
                <span className="bg-gradient-to-r from-cyan-400 to-blue-500 text-black text-xs font-bold px-3 py-1 rounded-full shadow-lg shadow-cyan-500/30">
                  MOST POPULAR
                </span>
              </div>
              <div className="relative mb-6">
                <h3 className="text-2xl font-bold mb-2">Pro</h3>
                <div className="text-4xl font-bold mb-4">
                  $19<span className="text-lg text-gray-400">/month</span>
                </div>
                <p className="text-gray-400">For power users</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span className="font-semibold">Unlimited messages</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span className="font-semibold">All 6 Sentinels</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span className="font-semibold">Multi-Sentinel conversations</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span className="font-semibold">Voice-First Mode</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>1 custom Sentinel</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>Analytics Dashboard</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-cyan-400" />
                  <span>Priority support</span>
                </li>
              </ul>
              <Button asChild className="relative w-full min-h-11 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-black font-bold shadow-lg shadow-cyan-500/25">
                <a href="/pricing">Compare plans</a>
              </Button>
            </Card>

            {/* Creator Plan */}
            <Card
              ref={pricingCard3Ref.ref}
              className={`card-shimmer bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/40 backdrop-blur-xl p-6 sm:p-8 relative hover:scale-105 hover:shadow-[0_0_40px_rgba(245,158,11,0.30)] transition-all duration-700 delay-200 ${
                pricingCard3Ref.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
              }`}
            >
              <div className="absolute top-4 right-4">
                <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-black text-xs font-bold px-3 py-1 rounded-full">
                  PRO
                </span>
              </div>
              <div className="mb-6">
                <h3 className="text-2xl font-bold mb-2">Studio</h3>
                <div className="text-4xl font-bold mb-4">
                  $49<span className="text-lg text-gray-400">/month</span>
                </div>
                <p className="text-gray-400">Build your own AI Sentinels</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span className="font-semibold text-amber-200">Create up to 10 custom Sentinels</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span className="font-semibold text-amber-200">Full personality &amp; prompt control</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span>Everything in Pro</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span>Unlimited messages</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span>Voice-First Mode</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-amber-400" />
                  <span>Priority support</span>
                </li>
              </ul>
              <Button asChild className="w-full min-h-11 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-semibold">
                <a href="/pricing">Compare plans</a>
              </Button>
            </Card>
          </div>

          {/* Feature Comparison — stacked cards on narrow screens, table on desktop */}
          <div className="mt-10 space-y-4 sm:hidden" aria-label="Glow plan comparison">
            {comparisonPlans.map((plan) => (
              <article key={plan.key} className={`rounded-2xl border p-4 ${plan.cardClass}`}>
                <div className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-3">
                  <h3 className={`text-lg font-bold ${plan.valueClass}`}>{plan.name}</h3>
                  <span className="shrink-0 text-sm font-semibold text-white/80">{plan.price}<span className="ml-1 text-xs font-normal text-gray-500">/month</span></span>
                </div>
                <dl className="divide-y divide-white/5">
                  {comparisonRows.map((row) => (
                    <div key={row.feature} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3 first:pt-4 last:pb-0">
                      <dt className="min-w-0 break-words text-left text-sm leading-5 text-gray-300">{row.feature}</dt>
                      <dd className={`max-w-[7rem] text-right text-sm leading-5 ${plan.valueClass}`}>{row[plan.key]}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>

          <div className="mt-16 hidden overflow-hidden sm:block">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left py-4 pr-8 text-gray-400 font-medium w-1/3">Feature</th>
                  <th className="text-center py-4 px-4 text-gray-300 font-semibold">Free</th>
                  <th className="text-center py-4 px-4 text-cyan-300 font-semibold">Pro</th>
                  <th className="text-center py-4 px-4 text-amber-300 font-semibold">Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {comparisonRows.map(({ feature, free, pro, creator }) => (
                  <tr key={feature} className="transition-colors hover:bg-white/2">
                    <td className="py-3.5 pr-8 text-gray-300">{feature}</td>
                    <td className="py-3.5 px-4 text-center text-gray-400">{free}</td>
                    <td className="py-3.5 px-4 text-center text-cyan-300">{pro}</td>
                    <td className="py-3.5 px-4 text-center text-amber-300">{creator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Real Round Table Example */}
      <section className="relative z-10 py-28 px-6 border-t border-white/10 overflow-hidden" style={{ background: 'oklch(0.055 0.02 260 / 0.7)' }}>
        <div className="container max-w-6xl mx-auto">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-12">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-xs font-semibold uppercase tracking-widest mb-5">
                <MessageSquare className="w-3 h-3" /> Real example · Round Table exchange
              </div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold heading-gradient">One question. Three useful angles.</h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-gray-400">See how a practical strategist, a deep analyst, and a creative challenger respond to the same decision.</p>
          </div>

          <div className="rounded-2xl border border-cyan-500/20 bg-white/[0.035] p-5 sm:p-7 mb-6">
            <div className="text-xs font-semibold uppercase tracking-widest text-cyan-300 mb-2">Question</div>
            <p className="text-lg sm:text-xl text-white">Should I pivot my startup&apos;s core offering or double down on the current market?</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { name: "Vixen's Den", role: 'Practical Strategy', avatar: '🦊', color: 'border-orange-500/30 bg-orange-500/5', answer: 'Double down first. You have not exhausted your distribution channels, and a focused test can reveal whether the market or the message is the real constraint.' },
              { name: 'Lunaris.Vault', role: 'Deep Analysis', avatar: '🌙', color: 'border-cyan-500/30 bg-cyan-500/5', answer: 'Run a short, controlled comparison of both paths. Define the evidence that would change your mind before you commit resources to either one.' },
              { name: 'Mischief.EXE', role: 'Creative Chaos', avatar: '🎭', color: 'border-rose-500/30 bg-rose-500/5', answer: 'Pivot the solution, not necessarily the problem. Reframe the offer for a new use case and see whether the same audience responds differently.' },
            ].map((item) => (
              <article key={item.name} className={`rounded-2xl border p-5 ${item.color}`}>
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-2xl" aria-hidden="true">{item.avatar}</span>
                  <div>
                    <h3 className="font-semibold text-white">{item.name}</h3>
                    <p className="text-xs text-gray-400">{item.role}</p>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-gray-300">{item.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="relative z-10 py-32 px-6 border-t border-white/10">
        <div className="container max-w-4xl mx-auto">
          <div 
            ref={faqHeaderRef.ref}
            className={`text-center mb-16 transition-all duration-700 ${
              faqHeaderRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/15 bg-white/5 text-gray-300 text-xs font-semibold uppercase tracking-widest mb-6">
              <Brain className="w-3 h-3" /> FAQ
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 heading-gradient">Frequently Asked Questions</h2>
            <p className="text-xl text-gray-400">
              Everything you need to know about Glow.
            </p>
          </div>

          <div 
            ref={faqAccordionRef.ref}
            className={`transition-all duration-700 delay-200 ${
              faqAccordionRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
            }`}
          >
            <Accordion type="single" collapsible className="space-y-3">
              <AccordionItem value="item-1" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  What are Sentinels and how do they work?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Sentinels are specialized AI personalities, each with unique expertise and perspectives. Think of them as a council of advisors—Vixen's Den for practical strategy, Mischief.EXE for creative chaos, Lunaris.Vault for deep analysis, and more. You can chat with them individually or engage multiple Sentinels in the same conversation for diverse viewpoints.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-2" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  What's the difference between Free and Pro?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Free gives you 50 messages per month with access to 3 Sentinels. Pro ($19/month) adds unlimited messages, all 6 Sentinels, Round Table and multi-Sentinel conversations, Voice-First Mode, analytics, and one private custom Sentinel. Studio ($49/month) includes everything in Pro plus capacity for up to 10 custom Sentinels and eligible publishing tools.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  How does Multi-Sentinel conversation work?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  With Pro, you can add multiple Sentinels to a single conversation thread. They'll respond in round-robin fashion, each offering their unique perspective on your question. It's like having a brainstorming session with experts from different fields—perfect for complex problems that benefit from diverse thinking.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-4" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  Is my data private and secure?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Glow uses HTTPS delivery, account-scoped access checks, signed HttpOnly session cookies, and API safeguards such as rate limiting and input validation. Read the Security &amp; Privacy page for an accurate summary of current controls and data-request paths.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-5" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  Can I cancel my Pro subscription anytime?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  You can manage your subscription from account settings. Any plan and cancellation details are shown in the Stripe billing portal and in the applicable Terms before you purchase.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-6" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  What is Voice-First Mode?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Voice-First Mode lets you speak naturally to Sentinels instead of typing. Perfect for brainstorming on the go, driving, or when you think faster than you type. Sentinels respond with text, but you can keep the conversation flowing entirely by voice. Available exclusively for Pro users.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-7" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  Do Sentinels remember past conversations?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Yes, within the same conversation thread. Each conversation maintains its own context, so Sentinels can reference earlier messages. However, conversations are isolated from each other for privacy. If you want to continue a previous discussion, you can reference it manually or start a new conversation.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-8" className="card-deep rounded-xl px-6 data-[state=open]:border-cyan-500/30 data-[state=open]:bg-cyan-500/5 transition-colors">
                <AccordionTrigger className="text-base font-semibold hover:text-cyan-400 transition-colors py-5">
                  How do I get started?
                </AccordionTrigger>
                <AccordionContent className="text-gray-300 leading-relaxed">
                  Start with the free Round Table above — no account is needed for your first question. When you want to keep the conversation, click the account prompt to create your free Glow account and continue with your question. No credit card required for the Free plan.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </section>

      {/* Email Capture CTA */}
      <section className="relative z-10 py-40 px-6 border-t border-white/10 overflow-hidden">
        {/* Radial glow behind headline */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[800px] h-[500px] rounded-full" style={{ background: 'radial-gradient(ellipse, oklch(0.55 0.18 200 / 0.18) 0%, oklch(0.48 0.20 260 / 0.08) 50%, transparent 70%)' }} />
        </div>
        <div 
          ref={ctaRef.ref}
          className={`container max-w-4xl mx-auto text-center relative z-10 transition-all duration-700 ${
            ctaRef.isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-8">
            <Sparkles className="w-3 h-3" /> Get Started Free
          </div>
          <h2 className="text-5xl sm:text-6xl font-black mb-6 leading-[1.05] tracking-tight">
            <span className="heading-gradient">Ready to illuminate</span><br />
            <span className="bg-gradient-to-r from-cyan-300 via-cyan-200 to-white bg-clip-text text-transparent text-glow-cyan">your thinking?</span>
          </h2>
          <p className="text-xl text-gray-400 mb-4 max-w-xl mx-auto">
            Bring a real question. Leave with more than one useful perspective.
          </p>
          <p className="text-sm text-gray-500 mb-12">No credit card required. Start free today.</p>

          <form onSubmit={handleEmailSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto mb-8">
            <label htmlFor="waitlist-email" className="sr-only">Email address</label>
            <Input
              id="waitlist-email"
              type="email"
              placeholder="enter_your_email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-black/60 border-white/15 text-white placeholder:text-gray-600 font-mono flex-1 focus:border-cyan-500/50"
              required
            />
            <Button type="submit" disabled={joinWaitlist.isPending} className="bg-cyan-500 hover:bg-cyan-400 text-black font-bold px-6 shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-60">
               {joinWaitlist.isPending ? "Joining…" : "Start free"}
            </Button>
          </form>

          <div className="flex items-center justify-center gap-6 text-xs text-gray-400">
            <span className="flex items-center gap-1.5"><Shield className="w-3 h-3" /> Secure account access</span>
            <span className="w-px h-3 bg-white/10" />
            <span className="flex items-center gap-1.5"><Layers className="w-3 h-3" /> Manage your workspace data</span>
            <span className="w-px h-3 bg-white/10" />
            <span className="flex items-center gap-1.5"><Zap className="w-3 h-3" /> Start on the Free plan</span>
          </div>
        </div>
      </section>

      </main>
      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 pt-16 pb-10 px-6" style={{ background: 'oklch(0.055 0.01 270)' }}>
        {/* Gradient top divider */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-500/30 to-transparent" />
        <div className="container max-w-6xl mx-auto">
          {/* Top row: brand + nav columns */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
            {/* Brand column */}
            <div className="col-span-2 md:col-span-2">
              <div className="mb-4">
                <GlowLogo size="md" showWordmark showTagline={false} />
              </div>
              <p className="text-sm text-gray-500 leading-relaxed max-w-xs mb-6">
                Your AI. Your Identity. Your Sovereignty.<br />
                Multi-perspective intelligence for the modern mind.
              </p>
              {/* Social links */}
              <div className="flex items-center gap-3">
                {[
                  { label: 'Twitter / X', path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
                  { label: 'GitHub', path: 'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z' },
                  { label: 'Discord', path: 'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.031.053a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z' },
                ].map((social) => (
                  <button key={social.label} type="button" aria-label={social.label}
                    onClick={() => showComingSoon(`${social.label} updates`)}
                    className="w-8 h-8 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-gray-500 hover:text-white hover:border-white/20 hover:bg-white/10 transition-all">
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d={social.path} />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* Nav columns */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Product</h4>
              <ul className="space-y-2.5 text-sm text-gray-400">
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="/sentinels" className="hover:text-white transition-colors">Sentinels</a></li>
                <li><a href="/pricing" className="hover:text-white transition-colors">Pricing</a></li>
                <li><a href="/decisions" className="hover:text-white transition-colors">Decisions</a></li>
                <li><a href="/my-sentinels" className="hover:text-white transition-colors">Studio</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Company</h4>
              <ul className="space-y-2.5 text-sm text-gray-400">
                <li><a href="/about" className="hover:text-white transition-colors">About</a></li>
                <li><a href="/blog" className="hover:text-white transition-colors">Blog</a></li>
                <li><a href="/careers" className="hover:text-white transition-colors">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Legal</h4>
              <ul className="space-y-2.5 text-sm text-gray-400">
                <li><a href="/security" className="hover:text-white transition-colors">Privacy &amp; Security</a></li>
                <li><a href="/terms" className="hover:text-white transition-colors">Terms</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="border-t border-white/8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-gray-600">
              © 2026 Glow. All rights reserved.
            </p>
            <p className="text-xs text-gray-700 italic">
              Your AI. Your Identity. Your Sovereignty.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
