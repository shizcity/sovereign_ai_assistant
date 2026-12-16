import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { showAchievementToasts } from "@/hooks/useAchievementToast";
import { trpc } from "@/lib/trpc";
import { useState, useEffect, lazy, Suspense, useCallback } from "react";
import { CommandPalette } from "@/components/CommandPalette";
import { SupportBot } from "@/components/SupportBot";
import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal";
import { UsageWarningBanner } from "@/components/UsageWarningBanner";
import { UsageWarningModal } from "@/components/UsageWarningModal";
import { LimitReachedOverlay } from "@/components/LimitReachedOverlay";
import { OnboardingModal } from "@/components/OnboardingModal";
import { WhatsNewModal, shouldShowWhatsNew } from "@/components/WhatsNewModal";
import { PUBLIC_ROUTE_PATHS } from "@/publicRoutes";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import OfflineBanner from "./components/OfflineBanner";
import { ThemeProvider } from "./contexts/ThemeContext";
// Route modules are lazy-loaded so public and authenticated visitors only fetch
// the code necessary for the route they actually open.
const Chat = lazy(() => import("./pages/Chat"));
const Landing = lazy(() => import("@/pages/Landing"));
const Settings = lazy(() => import("./pages/Settings"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Templates = lazy(() => import("@/pages/Templates"));
const TemplateGallery = lazy(() => import("@/pages/TemplateGallery"));
const CategoryGallery = lazy(() => import("@/pages/CategoryGallery"));
const Sentinels = lazy(() => import("@/pages/Sentinels"));
const Memories = lazy(() => import("@/pages/Memories"));
const Insights = lazy(() => import("@/pages/Insights"));
const VoiceChat = lazy(() => import("@/pages/VoiceChat"));
const MySentinels = lazy(() => import("@/pages/MySentinels"));
const RoundTable = lazy(() => import("@/pages/RoundTable"));
const Decisions = lazy(() => import("@/pages/Decisions"));
const NewDecision = lazy(() => import("@/pages/NewDecision"));
const DecisionBrief = lazy(() => import("@/pages/DecisionBrief"));
const DecisionShareAccept = lazy(() => import("@/pages/DecisionShareAccept"));
const Achievements = lazy(() => import("@/pages/Achievements"));
const Referrals = lazy(() => import("@/pages/Referrals"));
const SharedSession = lazy(() => import("@/pages/SharedSession"));
const AgentBuilder = lazy(() => import("@/pages/AgentBuilder"));
const Agents = lazy(() => import("@/pages/Agents"));
const AgentTemplates = lazy(() => import("@/pages/AgentTemplates"));
const CodePlayground = lazy(() => import("@/pages/CodePlayground"));
const BlueprintView = lazy(() => import("@/pages/BlueprintView"));
const MyBlueprints = lazy(() => import("@/pages/MyBlueprints"));
const AgentProgress = lazy(() => import("@/pages/AgentProgress"));
const Marketplace = lazy(() => import("@/pages/Marketplace"));
const OrchestrationBuilder = lazy(() => import("@/pages/OrchestrationBuilder"));
const Help = lazy(() => import("@/pages/Help"));
const AdminAnalytics = lazy(() => import("@/pages/AdminAnalytics"));
const AdminWaitlist = lazy(() => import("@/pages/AdminWaitlist"));
const SuggestionHistory = lazy(() => import("@/pages/SuggestionHistory"));
const SentinelStore = lazy(() => import("@/pages/SentinelStore"));
const SentinelStoreListing = lazy(() => import("@/pages/SentinelStoreListing"));
const SentinelStorePublish = lazy(() => import("@/pages/SentinelStorePublish"));
const AdminStoreModeration = lazy(() => import("@/pages/AdminStoreModeration"));
const SecurityPrivacy = lazy(() => import("@/pages/SecurityPrivacy"));
const About = lazy(() => import("@/pages/About"));
const Blog = lazy(() => import("@/pages/Blog"));
const Careers = lazy(() => import("@/pages/Careers"));
const Terms = lazy(() => import("@/pages/Terms"));
const Pricing = lazy(() => import("@/pages/Pricing"));

const PUBLIC_INFORMATION_PATHS = new Set(PUBLIC_ROUTE_PATHS);

function Router() {
  return (
    <Suspense fallback={
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
      </div>
    }>
    <Switch>
      <Route path={"/"} component={Landing} />
      <Route path={"/chat"} component={Chat} />
      <Route path="/settings" component={Settings} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/templates" component={Templates} />
      <Route path="/template-gallery" component={TemplateGallery} />
      <Route path="/category-gallery" component={CategoryGallery} />
      <Route path="/sentinels" component={Sentinels} />
      <Route path="/memories" component={Memories} />
      <Route path="/insights" component={Insights} />
      <Route path="/voice" component={VoiceChat} />
      <Route path="/my-sentinels" component={MySentinels} />
      <Route path="/round-table" component={RoundTable} />
      <Route path="/decisions" component={Decisions} />
      <Route path="/new-decision" component={NewDecision} />
      <Route path="/decision/:uuid" component={DecisionBrief} />
      <Route path="/decision-share/:token" component={DecisionShareAccept} />
      <Route path="/agent-builder" component={AgentBuilder} />
      <Route path="/agents" component={Agents} />
      <Route path="/agent-templates" component={AgentTemplates} />
      <Route path="/code-playground" component={CodePlayground} />
      <Route path="/blueprint/:token" component={BlueprintView} />
      <Route path="/my-blueprints" component={MyBlueprints} />
      <Route path="/marketplace" component={Marketplace} />
      <Route path="/agent-progress" component={AgentProgress} />
      <Route path="/orchestration" component={OrchestrationBuilder} />
      <Route path="/achievements" component={Achievements} />
      <Route path="/referrals" component={Referrals} />
      <Route path="/help" component={Help} />
      <Route path="/admin/analytics" component={AdminAnalytics} />
      <Route path="/admin/waitlist" component={AdminWaitlist} />
      <Route path="/suggestions" component={SuggestionHistory} />
      <Route path="/session/:shareId" component={SharedSession} />
      <Route path="/store" component={SentinelStore} />
      <Route path="/store/publish" component={SentinelStorePublish} />
      <Route path="/store/:id" component={SentinelStoreListing} />
      <Route path="/admin/store" component={AdminStoreModeration} />
      <Route path="/security" component={SecurityPrivacy} />
      <Route path="/about" component={About} />
      <Route path="/blog" component={Blog} />
      <Route path="/careers" component={Careers} />
      <Route path="/terms" component={Terms} />
      <Route path="/pricing" component={Pricing} />

      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  const { data: user } = trpc.auth.me.useQuery();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [location] = useLocation();
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const isPublicInformationPage = PUBLIC_INFORMATION_PATHS.has(location);

  // Global ⌘K / Ctrl+K shortcut to open command palette
  const handleGlobalKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      setCmdPaletteOpen(prev => !prev);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleGlobalKeyDown]);

  // Referral claim logic — store ?ref= code on landing, claim once user is authenticated
  const claimReferral = trpc.referral.claim.useMutation();
  useEffect(() => {
    // Capture ?ref= from URL and persist to localStorage
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref");
    if (refCode) {
      localStorage.setItem("pendingReferralCode", refCode.toUpperCase());
    }
  }, []);
  useEffect(() => {
    // Once the user is logged in, claim any pending referral code
    if (!user) return;
    const code = localStorage.getItem("pendingReferralCode");
    if (!code) return;
    localStorage.removeItem("pendingReferralCode");
    claimReferral.mutate({ code }, {
      onSuccess: (result) => {
        if (result.success && 'refereeXp' in result) {
          toast.success(`🎁 Welcome bonus! +${result.refereeXp} XP added to your account.`);
        }
        // Show achievement toasts for the referee (if they unlocked any)
        if ('newAchievements' in result && result.newAchievements?.length) {
          showAchievementToasts(result.newAchievements);
        }
      },
    });
  }, [user]);

  useEffect(() => {
    // Keep public marketing and legal pages free of product overlays.
    if (user && !user.onboardingCompleted && !isPublicInformationPage) {
      setShowOnboarding(true);
    } else {
      setShowOnboarding(false);
    }
  }, [user, isPublicInformationPage]);

  useEffect(() => {
    // Product release notes belong in the workspace, not on public content pages.
    if (user && user.onboardingCompleted && !isPublicInformationPage && shouldShowWhatsNew()) {
      // Small delay so the page renders first before the modal pops
      const timer = setTimeout(() => setShowWhatsNew(true), 800);
      return () => clearTimeout(timer);
    }
    setShowWhatsNew(false);
  }, [user, isPublicInformationPage]);

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
  };

  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
        switchable
      >
        <TooltipProvider>
          <Toaster />
          {!isPublicInformationPage && <>
            <UsageWarningBanner />
            <UsageWarningModal />
            <LimitReachedOverlay />
            <OnboardingModal open={showOnboarding} onComplete={handleOnboardingComplete} />
            <WhatsNewModal open={showWhatsNew} onClose={() => setShowWhatsNew(false)} />
            <OfflineBanner />
            <CommandPalette open={cmdPaletteOpen} onClose={() => setCmdPaletteOpen(false)} />
            <KeyboardShortcutsModal />
          </>}
          <Router />
          {!isPublicInformationPage && <SupportBot />}
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
