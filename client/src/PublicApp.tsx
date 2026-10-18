import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { getPublicRouteMeta } from "@/publicRoutes";
import { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import About from "./pages/About";
import Blog from "./pages/Blog";
import Careers from "./pages/Careers";
import Landing from "./pages/Landing";
import Pricing from "./pages/Pricing";
import SecurityPrivacy from "./pages/SecurityPrivacy";
import Terms from "./pages/Terms";

function usePublicDocumentHead() {
  const [location] = useLocation();
  useEffect(() => {
    const metadata = getPublicRouteMeta(location);
    if (!metadata) return;

    document.title = metadata.title;

    const description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = metadata.description;

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = `https://glowlabsplus.com${metadata.canonicalPath}`;
  }, [location]);
}

function PublicRouter() {
  usePublicDocumentHead();

  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/about" component={About} />
      <Route path="/blog" component={Blog} />
      <Route path="/careers" component={Careers} />
      <Route path="/security" component={SecurityPrivacy} />
      <Route path="/terms" component={Terms} />
    </Switch>
  );
}

export default function PublicApp() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <PublicRouter />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
