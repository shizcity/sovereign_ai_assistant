import { cn } from "@/lib/utils";

// CDN URL for the Glow Neural Constellation sigil — transparent PNG, no background box
const SIGIL_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/86706373/gERCUFGQw3Z2D55fZfBbym/glow_sigil_v2_transparent_7208362f.png";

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
    gap: "gap-1.5",
    fontSize: "16px",
  },
  md: {
    sigil: "w-9 h-9",
    text: "text-xl",
    tagline: "text-[11px]",
    gap: "gap-2",
    fontSize: "20px",
  },
  lg: {
    sigil: "w-12 h-12",
    text: "text-2xl",
    tagline: "text-xs",
    gap: "gap-2.5",
    fontSize: "26px",
  },
  xl: {
    sigil: "w-16 h-16",
    text: "text-4xl",
    tagline: "text-sm",
    gap: "gap-3",
    fontSize: "40px",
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
    // Sigil-only mode: transparent constellation G, no background box
    return (
      <div className={cn("flex items-center justify-center flex-shrink-0", className)}>
        <img
          src={SIGIL_URL}
          alt="Glow sigil"
          className={cn(s.sigil, "object-contain")}
          style={{ filter: "drop-shadow(0 0 8px rgba(79,195,247,0.7)) drop-shadow(0 0 16px rgba(79,195,247,0.4))" }}
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div className={cn("flex items-center", s.gap, className)}>
      {/* Transparent constellation sigil — no box, no background */}
      <div className="relative flex items-center justify-center flex-shrink-0">
        <img
          src={SIGIL_URL}
          alt="Glow sigil"
          className={cn(s.sigil, "object-contain")}
          style={{
            filter:
              "drop-shadow(0 0 8px rgba(79,195,247,0.65)) drop-shadow(0 0 18px rgba(79,195,247,0.35))",
          }}
          draggable={false}
        />
      </div>

      {/* Wordmark + optional tagline — Poppins Black to match original concept */}
      <div className="min-w-0 leading-none">
        <span
          className={cn("block bg-clip-text text-transparent")}
          style={{
            fontFamily: "'Poppins', 'Plus Jakarta Sans', sans-serif",
            fontWeight: 900,
            fontSize: s.fontSize,
            lineHeight: 1,
            letterSpacing: "-0.01em",
            backgroundImage:
              "linear-gradient(90deg, #4FC3F7 0%, #7C9EFF 50%, #CE93D8 100%)",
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
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            Your AI. Your Rules.
          </span>
        )}
      </div>
    </div>
  );
}
