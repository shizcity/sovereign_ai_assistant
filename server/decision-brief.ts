import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import type { Decision } from "../drizzle/schema";
import type { RoundTableResult } from "./roundtable";

const briefOptionSchema = z.object({
  optionId: z.number().int().positive().optional(),
  label: z.string().trim().min(1).max(180),
  strongestCase: z.string().trim().min(1).max(3000),
  risks: z.array(z.string().trim().min(1).max(1000)).max(12),
  conditionsForSuccess: z.array(z.string().trim().min(1).max(1000)).max(12),
}).strict();

const disagreementSchema = z.object({
  topic: z.string().trim().min(1).max(500),
  positions: z.array(z.object({
    sentinelId: z.number().int().positive(),
    position: z.string().trim().min(1).max(2000),
  }).strict()).min(1).max(6),
}).strict();

export const decisionBriefSchema = z.object({
  schemaVersion: z.literal(1),
  decisionStatement: z.string().trim().min(1).max(1000),
  options: z.array(briefOptionSchema).min(2).max(6),
  keyDisagreements: z.array(disagreementSchema).max(12),
  recommendation: z.object({
    optionId: z.number().int().positive().optional(),
    optionLabel: z.string().trim().min(1).max(180),
    rationale: z.string().trim().min(1).max(4000),
    confidence: z.number().min(0).max(1),
  }).strict(),
  minorityOpinion: z.string().trim().max(4000).optional(),
  nextAction: z.string().trim().max(1000).optional(),
  suggestedReviewAt: z.string().datetime({ offset: true }).optional(),
}).strict();

export type DecisionBrief = z.infer<typeof decisionBriefSchema>;

export class DecisionBriefValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecisionBriefValidationError";
  }
}

export function validateDecisionBrief(
  raw: unknown,
  allowedOptionIds: readonly number[],
  participantIds: readonly number[],
): DecisionBrief {
  const parsed = decisionBriefSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DecisionBriefValidationError(`Decision Brief failed schema validation: ${parsed.error.issues[0]?.message ?? "invalid brief"}`);
  }

  const allowedOptions = new Set(allowedOptionIds);
  const participants = new Set(participantIds);
  for (const option of parsed.data.options) {
    if (option.optionId !== undefined && !allowedOptions.has(option.optionId)) {
      throw new DecisionBriefValidationError("Decision Brief references an option outside this Decision.");
    }
  }
  if (parsed.data.recommendation.optionId !== undefined && !allowedOptions.has(parsed.data.recommendation.optionId)) {
    throw new DecisionBriefValidationError("Decision Brief recommendation references an option outside this Decision.");
  }
  for (const disagreement of parsed.data.keyDisagreements) {
    for (const position of disagreement.positions) {
      if (!participants.has(position.sentinelId)) {
        throw new DecisionBriefValidationError("Decision Brief references a Sentinel that did not participate in the Round Table.");
      }
    }
  }

  return parsed.data;
}

function buildBriefPrompt(decision: Decision, result: RoundTableResult, optionRows: Array<{ id: number; label: string; description: string | null }>) {
  const perspectives = result.reasoningChains.map((reasoning) => ({
    sentinelId: reasoning.sentinelId,
    sentinelName: reasoning.sentinelName,
    round: reasoning.round,
    conclusion: reasoning.conclusion,
    concerns: reasoning.concerns,
    dissent: reasoning.dissent,
  }));

  return `Create a structured Decision Brief from this completed private Round Table.

Decision question: ${decision.question}
Decision context: ${decision.context ?? "No additional context provided."}
User-provided options: ${JSON.stringify(optionRows)}
Sentinel perspectives: ${JSON.stringify(perspectives)}
Detected contradictions: ${JSON.stringify(result.contradictions)}
Final council answer: ${result.finalAnswer}
Consensus score: ${result.consensusScore}

Use two to six clear options. Preserve meaningful disagreement. If the user provided options, prefer them and include their optionId when discussing them. Every disagreement position must use a sentinelId from the Sentinel perspectives. Confidence must be a number from 0 to 1. Suggested review date must be an ISO-8601 datetime with timezone when one is useful. Do not make a lifecycle decision; only produce the brief.

Return only the JSON object matching the supplied schema.`;
}

export async function buildDecisionBrief(
  decision: Decision,
  result: RoundTableResult,
  optionRows: Array<{ id: number; label: string; description: string | null }>,
): Promise<DecisionBrief> {
  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: "You are Glow's Decision Brief editor. Convert a completed council deliberation into a precise, balanced, structured brief. Never invent Sentinel IDs or claim a Sentinel participated when it did not.",
      },
      { role: "user", content: buildBriefPrompt(decision, result, optionRows) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "decision_brief",
        strict: true,
        schema: {
          type: "object",
          properties: {
            schemaVersion: { type: "integer", enum: [1] },
            decisionStatement: { type: "string", maxLength: 1000 },
            options: {
              type: "array", minItems: 2, maxItems: 6,
              items: {
                type: "object",
                properties: {
                  optionId: { type: "integer" }, label: { type: "string", maxLength: 180 },
                  strongestCase: { type: "string", maxLength: 3000 },
                  risks: { type: "array", items: { type: "string", maxLength: 1000 }, maxItems: 12 },
                  conditionsForSuccess: { type: "array", items: { type: "string", maxLength: 1000 }, maxItems: 12 },
                },
                required: ["label", "strongestCase", "risks", "conditionsForSuccess"], additionalProperties: false,
              },
            },
            keyDisagreements: {
              type: "array", maxItems: 12,
              items: {
                type: "object", properties: {
                  topic: { type: "string", maxLength: 500 },
                  positions: { type: "array", minItems: 1, maxItems: 6, items: { type: "object", properties: { sentinelId: { type: "integer" }, position: { type: "string", maxLength: 2000 } }, required: ["sentinelId", "position"], additionalProperties: false } },
                }, required: ["topic", "positions"], additionalProperties: false,
              },
            },
            recommendation: {
              type: "object", properties: {
                optionId: { type: "integer" }, optionLabel: { type: "string", maxLength: 180 }, rationale: { type: "string", maxLength: 4000 }, confidence: { type: "number", minimum: 0, maximum: 1 },
              }, required: ["optionLabel", "rationale", "confidence"], additionalProperties: false,
            },
            minorityOpinion: { type: "string", maxLength: 4000 },
            nextAction: { type: "string", maxLength: 1000 },
            suggestedReviewAt: { type: "string", format: "date-time" },
          },
          required: ["schemaVersion", "decisionStatement", "options", "keyDisagreements", "recommendation"],
          additionalProperties: false,
        },
      },
    },
  });

  const content = response.choices[0]?.message?.content;
  let raw: unknown;
  try {
    raw = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));
  } catch {
    throw new DecisionBriefValidationError("Decision Brief model output was not valid JSON.");
  }

  return validateDecisionBrief(
    raw,
    optionRows.map((option) => option.id),
    result.sentinels.map((sentinel) => sentinel.id),
  );
}
