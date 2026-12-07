export type PublicRouteMeta = {
  path: string;
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: "website" | "article";
  structuredData?: Record<string, unknown>;
};

export const SITE_NAME = "Glow";
export const SITE_ORIGIN = "https://glowlabsplus.com";
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/brand/og-image.jpg`;
export const DEFAULT_ICON = `${SITE_ORIGIN}/brand/icon-512.png`;

const softwareApplication = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: SITE_ORIGIN,
  image: DEFAULT_OG_IMAGE,
  logo: DEFAULT_ICON,
  description:
    "A multi-perspective AI workspace where specialized Sentinels help people examine decisions from more than one angle.",
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro", price: "19", priceCurrency: "USD" },
    { "@type": "Offer", name: "Creator", price: "29", priceCurrency: "USD" },
  ],
};

export const PUBLIC_ROUTES: Record<string, PublicRouteMeta> = {
  "/": {
    path: "/",
    title: "Glow | Multi-Perspective AI for Deliberate Thinking",
    description:
      "Explore decisions with a council of specialized AI Sentinels. Glow brings multiple perspectives, voice, memory, and practical controls into one workspace.",
    canonicalPath: "/",
    structuredData: softwareApplication,
  },
  "/pricing": {
    path: "/pricing",
    title: "Pricing & Plans | Glow",
    description:
      "Compare Glow Free, Pro, and Creator plans. Start free, then add unlimited conversations, all Sentinels, voice, Round Table, and custom Sentinel capacity when needed.",
    canonicalPath: "/pricing",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Glow plans",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Glow Free" },
        { "@type": "ListItem", position: 2, name: "Glow Pro" },
        { "@type": "ListItem", position: 3, name: "Glow Creator" },
      ],
    },
  },
  "/about": {
    path: "/about",
    title: "About Glow | Multi-Perspective AI",
    description:
      "Learn why Glow is building an AI workspace that gives people multiple useful perspectives while preserving their judgment and control.",
    canonicalPath: "/about",
  },
  "/blog": {
    path: "/blog",
    title: "The Glow Journal | Deliberate AI Thinking",
    description:
      "Notes from Glow on multi-perspective AI, deliberate decision-making, privacy, and better questions.",
    canonicalPath: "/blog",
  },
  "/careers": {
    path: "/careers",
    title: "Careers | Glow",
    description:
      "See Glow's hiring status and the principles that guide how we build responsible, privacy-minded AI products.",
    canonicalPath: "/careers",
  },
  "/security": {
    path: "/security",
    title: "Security & Privacy | Glow",
    description:
      "Read Glow's current product security controls, privacy practices, and contact paths for privacy and security questions.",
    canonicalPath: "/security",
  },
  "/terms": {
    path: "/terms",
    title: "Terms of Service | Glow",
    description:
      "Review the current terms governing access to the Glow service and the responsible use of its AI features.",
    canonicalPath: "/terms",
  },
};

export const PUBLIC_ROUTE_PATHS = Object.keys(PUBLIC_ROUTES);

export function getPublicRouteMeta(pathname: string): PublicRouteMeta | undefined {
  return PUBLIC_ROUTES[pathname];
}

export function isPublicRoute(pathname: string): boolean {
  return pathname in PUBLIC_ROUTES;
}
