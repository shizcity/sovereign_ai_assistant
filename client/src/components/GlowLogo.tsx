import { cn } from "@/lib/utils";

// CDN URLs for the Glow Neural Constellation logo assets
const SIGIL_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/86706373/gERCUFGQw3Z2D55fZfBbym/glow-sigil-only_fe1d788b.png";

interface GlowLogoProps {
  /** Size variant — controls icon and text scale */
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Whether to show the wordmark next to the icon.
   * When false, only the sigil is shown.
   */
  showWordmark?: boolean;
  /** Whether to show the tagline below the wordmark */
  showTagline?: boolean;
  /** Extra class names for the wrapper */
  className?: string;
}

const sizeMap = {
  sm: {
    sigil: "w-7 h-7",
    text: "text-base",
    tagline: "text-[10px]",
    gap: "gap-2",
  },
  md: {
    sigil: "w-9 h-9",
    text: "text-xl",
    tagline: "text-[11px]",
    gap: "gap-2.5",
  },
  lg: {
    sigil: "w-12 h-12",
    text: "text-2xl",
    tagline: "text-xs",
    gap: "gap-3",
  },
  xl: {
    sigil: "w-16 h-16",
    text: "text-4xl",
    tagline: "text-sm",
    gap: "gap-4",
  },
};

export function GlowLogo({
  size = "md",
  showWordmark = true,
  showTagline = false,
  className,
}: GlowLogoProps) {
  const s = sizeMap[size];

  if (!showWordmark) {
    // Sigil-only mode: show just the constellation G mark
    return (
      <div className={cn("flex items-center justify-center flex-shrink-0", className)}>
        <img
          src={SIGIL_URL}
          alt="Glow sigil"
          className={cn(s.sigil, "object-contain drop-shadow-[0_0_8px_rgba(79,195,247,0.6)]")}
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div className={cn("flex items-center", s.gap, className)}>
      {/* Sigil icon */}
      <div className="relative flex items-center justify-center flex-shrink-0">
        <img
          src={SIGIL_URL}
          alt="Glow sigil"
          className={cn(
            s.sigil,
            "object-contain drop-shadow-[0_0_10px_rgba(79,195,247,0.55)]"
          )}
          draggable={false}
        />
      </div>

      {/* Wordmark + optional tagline */}
      <div className="min-w-0 leading-none">
        <span
          className={cn(
            "font-black tracking-tight bg-clip-text text-transparent block",
            s.text
          )}
          style={{
            backgroundImage:
              "linear-gradient(90deg, #4FC3F7 0%, #81D4FA 40%, #CE93D8 100%)",
            WebkitBackgroundClip: "text",
            filter: "drop-shadow(0 0 10px rgba(79,195,247,0.45))",
          }}
        >
          Glow
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-white/40 font-medium mt-0.5 block truncate",
              s.tagline
            )}
          >
            Your AI. Your Rules.
          </span>
        )}
      </div>
    </div>
  );
}
