import { invokeLLM } from "../_core/llm";
import { getSentinelsForGlowAgentRun, getGlowAgentRunForWorker, updateGlowAgentRun, createGlowAgentRunStep, updateGlowAgentRunStep, createGlowAgentArtifact, parseJson } from "./db";
import { getGlowAgentTemplate } from "./templates";
import { GLOW_AGENT_MODEL } from "./policy";

type RunSnapshot = {
  sentinelIds: number[];
  enabledTools: string[];
  boundary: "no_external_actions";
};

type AgentPlan = {
  objective: string;
  assumptions: string[];
  questions: string[];
  approach: string[];
};

function contentFrom(response: Awaited<ReturnType<typeof invokeLLM>>) {
  const content = response.choices[0]?.message.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) => part.type === "text" ? part.text : "").join("\n").trim();
  return "";
}

function usageFrom(response: Awaited<ReturnType<typeof invokeLLM>>) {
  return {
    promptTokens: response.usage?.prompt_tokens ?? 0,
    completionTokens: response.usage?.completion_tokens ?? 0,
    totalTokens: response.usage?.total_tokens ?? 0,
  };
}

async function isRunActive(runId: number) {
  const run = await getGlowAgentRunForWorker(runId);
  return run && ["queued", "planning", "running"].includes(run.status);
}

/**
 * Runs entirely server-side after an authenticated user explicitly initiates it.
 * V1 never performs external writes, logins, purchases, sending, scheduling, or browsing claims.
 */
export async function executeGlowAgentRun(runId: number) {
  const run = await getGlowAgentRunForWorker(runId);
  if (!run || !["queued", "planning", "running"].includes(run.status)) return;

  const template = getGlowAgentTemplate(run.templateId);
  if (!template) {
    await updateGlowAgentRun(runId, { status: "failed", currentStep: "Template unavailable", errorMessage: "This Agent template is no longer available.", completedAt: new Date() });
    return;
  }

  const snapshot = parseJson<RunSnapshot>(run.inputSnapshot, { sentinelIds: [], enabledTools: [], boundary: "no_external_actions" });

  try {
    await updateGlowAgentRun(runId, { status: "planning", currentStep: "Clarifying the objective", startedAt: new Date() });
    const planningStep = await createGlowAgentRunStep({
      runId,
      stepNumber: 1,
      type: "planning",
      title: "Frame the objective",
      status: "running",
      input: JSON.stringify({ goal: run.goal, context: run.context ?? "" }),
      model: GLOW_AGENT_MODEL,
      startedAt: new Date(),
    });

    const planningResponse = await invokeLLM({
      model: GLOW_AGENT_MODEL,
      messages: [
        { role: "system", content: `${template.systemPrompt}\nReturn a strict JSON planning object. Do not perform research or external actions.` },
        { role: "user", content: `Goal: ${run.goal}\n\nAdditional context: ${run.context || "None provided"}\n\nReturn JSON with objective, assumptions (array), questions (array), and approach (array).` },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "agent_plan",
          strict: true,
          schema: {
            type: "object",
            properties: {
              objective: { type: "string" },
              assumptions: { type: "array", items: { type: "string" } },
              questions: { type: "array", items: { type: "string" } },
              approach: { type: "array", items: { type: "string" } },
            },
            required: ["objective", "assumptions", "questions", "approach"],
            additionalProperties: false,
          },
        },
      },
    });
    const rawPlan = contentFrom(planningResponse);
    let plan: AgentPlan;
    try {
      plan = JSON.parse(rawPlan) as AgentPlan;
    } catch {
      plan = { objective: run.goal, assumptions: [], questions: [], approach: ["Analyze the goal", "Review Sentinel perspectives", "Produce a reviewable report"] };
    }
    await updateGlowAgentRunStep(planningStep.id, {
      status: "completed",
      output: JSON.stringify(plan),
      completedAt: new Date(),
      ...usageFrom(planningResponse),
    });

    if (!(await isRunActive(runId))) return;
    await updateGlowAgentRun(runId, { status: "running", currentStep: "Gathering Sentinel perspectives" });
    const sentinels = await getSentinelsForGlowAgentRun(snapshot.sentinelIds);
    const contributions: Array<{ name: string; emoji: string; analysis: string }> = [];

    for (let index = 0; index < sentinels.length; index += 1) {
      const sentinel = sentinels[index];
      if (!sentinel) continue;
      if (!(await isRunActive(runId))) return;
      const step = await createGlowAgentRunStep({
        runId,
        stepNumber: index + 2,
        type: "sentinel_analysis",
        title: `${sentinel.name} perspective`,
        status: "running",
        input: JSON.stringify({ objective: plan.objective, questions: plan.questions }),
        sentinelId: sentinel.id,
        sentinelName: sentinel.name,
        model: GLOW_AGENT_MODEL,
        startedAt: new Date(),
      });
      const response = await invokeLLM({
        model: GLOW_AGENT_MODEL,
        messages: [
          { role: "system", content: `${sentinel.systemPrompt}\n\n${template.systemPrompt}\nYou are contributing one bounded perspective to a customer-controlled Agent run. Do not claim external research or perform actions. Be concise, concrete, and challenge unsupported assumptions.` },
          { role: "user", content: `Objective: ${plan.objective}\n\nUser context: ${run.context || "None provided"}\n\nQuestions to pressure-test:\n${plan.questions.map((question) => `- ${question}`).join("\n")}\n\nGive your perspective with: key insight, risks/caveats, and recommended next actions.` },
        ],
      });
      const analysis = contentFrom(response) || "No perspective was returned.";
      contributions.push({ name: sentinel.name, emoji: sentinel.symbolEmoji || "✦", analysis });
      await updateGlowAgentRunStep(step.id, {
        status: "completed",
        output: analysis,
        completedAt: new Date(),
        ...usageFrom(response),
      });
    }

    if (!(await isRunActive(runId))) return;
    await updateGlowAgentRun(runId, { currentStep: "Synthesizing your reviewable report" });
    const synthesisStep = await createGlowAgentRunStep({
      runId,
      stepNumber: sentinels.length + 2,
      type: "synthesis",
      title: "Synthesize a reviewable report",
      status: "running",
      input: JSON.stringify({ plan, contributions: contributions.map(({ name, analysis }) => ({ name, analysis })) }),
      model: GLOW_AGENT_MODEL,
      startedAt: new Date(),
    });

    const synthesisResponse = await invokeLLM({
      model: GLOW_AGENT_MODEL,
      messages: [
        { role: "system", content: `${template.systemPrompt}\nSynthesize a polished markdown report. Clearly label assumptions, open questions, and where the user should validate evidence. Do not make claims of completed web research, external execution, or citations you do not have.` },
        { role: "user", content: `Goal: ${run.goal}\n\nContext: ${run.context || "None provided"}\n\nPlanning frame:\n${JSON.stringify(plan, null, 2)}\n\nSentinel perspectives:\n${contributions.map((item) => `## ${item.name}\n${item.analysis}`).join("\n\n")}\n\nWrite a report with: Executive summary, Key considerations, Sentinel perspectives, Recommendation, Risks & assumptions, and Next actions.` },
      ],
    });
    const report = contentFrom(synthesisResponse) || "The Agent could not generate a final report. Review the completed Sentinel steps instead.";
    const result = JSON.stringify({ report, plan, contributions, boundary: "No external actions or web claims were made by this V1 run." });

    await updateGlowAgentRunStep(synthesisStep.id, {
      status: "completed",
      output: report,
      completedAt: new Date(),
      ...usageFrom(synthesisResponse),
    });
    await createGlowAgentArtifact({ runId, type: "report", title: run.title, content: report, mimeType: "text/markdown" });
    await updateGlowAgentRun(runId, {
      status: "awaiting_review",
      currentStep: "Your report is ready to review",
      result,
      completedAt: new Date(),
    });
  } catch (error) {
    console.error("[GlowAgents] Agent run failed", { runId, error });
    await updateGlowAgentRun(runId, {
      status: "failed",
      currentStep: "The run could not be completed",
      errorMessage: "The Agent encountered a temporary problem. You can safely start a new run.",
      completedAt: new Date(),
    });
  }
}
