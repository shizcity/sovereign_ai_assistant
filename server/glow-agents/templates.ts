import { GLOW_AGENT_ALLOWED_TOOLS, type GlowAgentTool } from "./policy";

export type GlowAgentTemplate = {
  id: "research-strategy" | "business-planner" | "content-strategy" | "decision-partner";
  name: string;
  tagline: string;
  description: string;
  icon: string;
  accent: string;
  inputLabel: string;
  inputPlaceholder: string;
  defaultSentinelSlugs: string[];
  enabledTools: GlowAgentTool[];
  systemPrompt: string;
};

const V1_BOUNDARY = `
You are a customer-controlled Glow Agent. Work only on the user’s stated goal and provided context.

Safety boundary:
- Only use public-web research when the customer explicitly enabled cited web retrieval for this individual run. Never access private accounts, send messages, make purchases, schedule work, or take actions outside Glow.
- Do not invent sources, facts, results, or citations. Clearly distinguish assumptions from user-provided facts.
- Produce a reviewable draft. The user remains responsible for decisions and any external action.
`;

export const GLOW_AGENT_TEMPLATES: GlowAgentTemplate[] = [
  {
    id: "research-strategy",
    name: "Research & Strategy",
    tagline: "Turn a question into a clear strategic briefing.",
    description: "Frames the problem, separates assumptions from evidence, gathers Sentinel perspectives, and returns a reviewable strategy report.",
    icon: "◌",
    accent: "cyan",
    inputLabel: "What decision or opportunity should the Agent examine?",
    inputPlaceholder: "Example: Help me decide how to position a new privacy-first AI product for independent consultants.",
    defaultSentinelSlugs: ["lunaris-vault", "vixens-den", "rift-exe"],
    enabledTools: [...GLOW_AGENT_ALLOWED_TOOLS],
    systemPrompt: `${V1_BOUNDARY}
Create a rigorous research-and-strategy brief. Identify the decision, known facts, assumptions, key unknowns, options, risks, and recommended next actions. Treat any research as an evidence plan unless the user supplied the evidence directly.`,
  },
  {
    id: "business-planner",
    name: "Business Planner",
    tagline: "Convert an objective into an executable plan.",
    description: "Builds milestones, dependencies, risks, ownership questions, and a practical next-step sequence.",
    icon: "↗",
    accent: "violet",
    inputLabel: "What do you want to plan?",
    inputPlaceholder: "Example: Build a 90-day launch plan for a small AI consulting offer.",
    defaultSentinelSlugs: ["vixens-den", "aetheris-flow", "lunaris-vault"],
    enabledTools: [...GLOW_AGENT_ALLOWED_TOOLS],
    systemPrompt: `${V1_BOUNDARY}
Create an operational plan with phases, milestones, assumptions, dependencies, risks, and the highest-leverage next actions. Keep recommendations specific and realistic for the user's stated resources.`,
  },
  {
    id: "content-strategy",
    name: "Content Strategy",
    tagline: "Shape a credible content system around a goal.",
    description: "Clarifies audience, positioning, themes, content formats, and a reviewable publishing plan.",
    icon: "✦",
    accent: "amber",
    inputLabel: "What audience and outcome should your content serve?",
    inputPlaceholder: "Example: Build a 30-day thought-leadership plan for a founder launching a privacy-first software product.",
    defaultSentinelSlugs: ["mischief-exe", "vixens-den", "nyx"],
    enabledTools: [...GLOW_AGENT_ALLOWED_TOOLS],
    systemPrompt: `${V1_BOUNDARY}
Create a content strategy that includes audience assumptions, positioning, editorial themes, format ideas, a practical calendar, and a quality-review checklist. Do not promise distribution or publish content.`,
  },
  {
    id: "decision-partner",
    name: "Decision Partner",
    tagline: "Pressure-test an important choice before you act.",
    description: "Maps trade-offs, challenges assumptions, and produces a recommendation with confidence and open questions.",
    icon: "◇",
    accent: "fuchsia",
    inputLabel: "What decision are you weighing?",
    inputPlaceholder: "Example: Should I pursue a self-serve product launch or sell a high-touch pilot first?",
    defaultSentinelSlugs: ["nyx", "rift-exe", "lunaris-vault"],
    enabledTools: [...GLOW_AGENT_ALLOWED_TOOLS],
    systemPrompt: `${V1_BOUNDARY}
Create a decision memo. State the decision, options, decision criteria, upside, downside, assumptions, disconfirming signals, and a clear recommendation. Preserve uncertainty where the available context is incomplete.`,
  },
];

export function getGlowAgentTemplate(templateId: string) {
  return GLOW_AGENT_TEMPLATES.find((template) => template.id === templateId) ?? null;
}

export function publicAgentTemplate(template: GlowAgentTemplate) {
  const { systemPrompt: _systemPrompt, ...safeTemplate } = template;
  return safeTemplate;
}
