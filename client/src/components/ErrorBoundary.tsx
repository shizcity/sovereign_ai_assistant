import { cn } from "@/lib/utils";
import { reportFrontendError } from "@/lib/monitoring";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";
import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

const ASSET_RECOVERY_KEY = "glow:asset-recovery-attempted";
const dynamicImportFailure = /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror/i;

function recoverFromRetiredAsset(error: Error) {
  if (!dynamicImportFailure.test(error.message)) return false;
  if (window.sessionStorage.getItem(ASSET_RECOVERY_KEY) === "1") return false;

  window.sessionStorage.setItem(ASSET_RECOVERY_KEY, "1");
  window.location.reload();
  return true;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (recoverFromRetiredAsset(error)) return;

    reportFrontendError(error, { source: "react-error-boundary" });

    // Structured logging for error monitoring
    console.error("[ErrorBoundary] Uncaught React error:", {
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    });
    this.setState({ errorInfo: info });
  }

  handleTryAgain = () => {
    if (this.state.error && recoverFromRetiredAsset(this.state.error)) return;
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen p-8 bg-background">
          <div className="flex flex-col items-center w-full max-w-2xl p-8">
            <AlertTriangle
              size={48}
              className="text-destructive mb-6 flex-shrink-0"
            />

            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm text-muted-foreground mb-4 text-center">
              An unexpected error occurred. You can try recovering without a full
              page reload, or reload the page if the problem persists.
            </p>

            <div className="p-4 w-full rounded bg-muted overflow-auto mb-6 max-h-48">
              <pre className="text-xs text-muted-foreground whitespace-break-spaces">
                {this.state.error?.message}
                {"\n"}
                {this.state.error?.stack}
              </pre>
            </div>

            <div className="flex gap-3">
              <button
                onClick={this.handleTryAgain}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg",
                  "bg-primary text-primary-foreground",
                  "hover:opacity-90 cursor-pointer"
                )}
              >
                <RefreshCw size={16} />
                Try Again
              </button>
              <button
                onClick={() => window.location.reload()}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg",
                  "border border-border bg-transparent text-foreground",
                  "hover:bg-muted cursor-pointer"
                )}
              >
                <RotateCcw size={16} />
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
