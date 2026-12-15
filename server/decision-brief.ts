import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import type { Decision } from "../drizzle/schema";
import type { RoundTableResult } from "./roundtable";

export type DecisionBriefDiagnosticStep =
  | "source_check"
  | "llm_request"
  | "llm_response"
  | "json_parse"
  | "schema_check"
  | "option_check"
  | "participant_check";

export type DecisionBriefDiagnostics = {
  step: DecisionBriefDiagnosticStep;
  httpStatus?: number;
  providerError?: string;
  firstZodIssue?: string;
};

const briefOptionSchema = z.object({
  optionId: z.number().int().positive().optional(),
  label: z.string().trim().min(1).max(180),
  strongestCase: z.string().trim().min(1).max(3000),
  risks: z.array(z.string().trim().min(1).max(1000)).max(12),
  conditionsForSuccess: z.array(z.string().trim().min(1).max(1000)).max(12),
}).strict();

const inputBriefOptionSchema = z.object({
  optionId: z.number().int().positive().nullable().optional(),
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

const recommendationSchema = z.object({
  optionId: z.number().int().positive().optional(),
  optionLabel: z.string().trim().min(1).max(180),
  rationale: z.string().trim().min(1).max(4000),
  confidence: z.number().min(0).max(1),
}).strict();

const inputRecommendationSchema = z.object({
  optionId: z.number().int().positive().nullable().optional(),
  optionLabel: z.string().trim().min(1).max(180),
  rationale: z.string().trim().min(1).max(4000),
  confidence: z.number().min(0).max(1),
}).strict();

export const decisionBriefSchema = z.object({
  schemaVersion: z.literal(1),
  decisionStatement: z.string().trim().min(1).max(1000),
  options: z.array(briefOptionSchema).min(2).max(6),
  keyDisagreements: z.array(disagreementSchema).max(12),
  recommendation: recommendationSchema,
  minorityOpinion: z.string().trim().max(4000).optional(),
  nextAction: z.string().trim().max(1000).optional(),
  suggestedReviewAt: z.string().datetime({ offset: true }).optional(),
}).strict();

const inputDecisionBriefSchema = z.object({
  schemaVersion: z.literal(1),
  decisionStatement: z.string().trim().min(1).max(1000),
  options: z.array(inputBriefOptionSchema).min(2).max(6),
  keyDisagreements: z.array(disagreementSchema).max(12),
  recommendation: inputRecommendationSchema,
  minorityOpinion: z.string().trim().max(4000).nullable().optional(),
  nextAction: z.string().trim().max(1000).nullable().optional(),
  suggestedReviewAt: z.string().datetime({ offset: true }).or(z.string().trim().min(1)).nullable().optional(),
}).strict();

/**
 * The provider schema intentionally lists every property as required. Optional
 * product fields are represented as nullable values because strict JSON-schema
 * providers reject optional object properties.
 */
export const decisionBriefJsonSchema = {
  type: "object",
  properties: {
    schemaVersion: { type: "integer", enum: [1] },
    decisionStatement: { type: "string", maxLength: 1000 },
    options: {
      type: "array",
      minItems: 2,
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          optionId: { type: ["integer", "null"] },
          label: { type: "string", maxLength: 180 },
          strongestCase: { type: "string", maxLength: 3000 },
          risks: { type: "array", items: { type: "string", maxLength: 1000 }, maxItems: 12 },
          conditionsForSuccess: { type: "array", items: { type: "string", maxLength: 1000 }, maxItems: 12 },
        },
        required: ["optionId", "label", "strongestCase", "risks", "conditionsForSuccess"],
        additionalProperties: false,
      },
    },
    keyDisagreements: {
      type: "array",
      maxItems: 12,
      items: {
        type: "object",
        properties: {
          topic: { type: "string", maxLength: 500 },
          positions: {
            type: "array",
            minItems: 1,
            maxItems: 6,
            items: {
              type: "object",
              properties: {
                sentinelId: { type: "integer" },
                position: { type: "string", maxLength: 2000 },
              },
              required: ["sentinelId", "position"],
              additionalProperties: false,
            },
          },
        },
        required: ["topic", "positions"],
        additionalProperties: false,
      },
    },
    recommendation: {
      type: "object",
      properties: {
        optionId: { type: ["integer", "null"] },
        optionLabel: { type: "string", maxLength: 180 },
        rationale: { type: "string", maxLength: 4000 },
        confidence: { type: "number", minimum: 0, maximum: 1 },
      },
      required: ["optionId", "optionLabel", "rationale", "confidence"],
      additionalProperties: false,
    },
    minorityOpinion: { type: ["string", "null"], maxLength: 4000 },
    nextAction: { type: ["string", "null"], maxLength: 1000 },
    suggestedReviewAt: { type: ["string", "null"], format: "date-time" },
  },
  required: [
    "schemaVersion",
    "decisionStatement",
    "options",
    "keyDisagreements",
    "recommendation",
    "minorityOpinion",
    "nextAction",
    "suggestedReviewAt",
  ],
  additionalProperties: false,
} as const;

export type DecisionBrief = z.infer<typeof decisionBriefSchema>;

function diagnosticIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "invalid brief";
  const path = issue.path.length ? issue.path.join(".") : "<root>";
  return `${path}: ${issue.message}`;
}

function diagnosticText(value: unknown): string {
  const text = value instanceof Error ? value.message : String(value);
  return text.replace(/[\r\n]+/g, " ").slice(0, 1000);
}

export class DecisionBriefValidationError extends Error {
  readonly diagnostics: DecisionBriefDiagnostics;

  constructor(message: string, diagnostics: DecisionBriefDiagnostics, cause?: unknown) {
    super(message);
    this.name = "DecisionBriefValidationError";
    this.diagnostics = diagnostics;
    if (cause !== undefined) this.cause = cause;
  }
}

function normalizeOptionalNulls(raw: z.infer<typeof inputDecisionBriefSchema>): unknown {
  const normalized: Record<string, unknown> = { ...raw };
  normalized.options = raw.options.map((option) => {
    const next: Record<string, unknown> = { ...option };
    if (next.optionId === null) delete next.optionId;
    return next;
  });

  const recommendation: Record<string, unknown> = { ...raw.recommendation };
  if (recommendation.optionId === null) delete recommendation.optionId;
  normalized.recommendation = recommendation;

  for (const key of ["minorityOpinion", "nextAction", "suggestedReviewAt"] as const) {
    if (normalized[key] === null) delete normalized[key];
  }

  if (typeof normalized.suggestedReviewAt === "string") {
    const value = normalized.suggestedReviewAt.trim();
    // Providers occasionally return a local ISO datetime. Glow stores UTC when
    // no offset is supplied rather than rejecting an otherwise usable Brief.
    if (value && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(value)) {
      normalized.suggestedReviewAt = `${value}Z`;
    } else {
      normalized.suggestedReviewAt = value;
    }
  }

  return normalized;
}

export function validateDecisionBrief(
  raw: unknown,
  allowedOptionIds: readonly number[],
  participantIds: readonly number[],
): DecisionBrief {
  const inputParsed = inputDecisionBriefSchema.safeParse(raw);
  if (!inputParsed.success) {
    throw new DecisionBriefValidationError(
      `Decision Brief failed schema validation: ${diagnosticIssue(inputParsed.error)}`,
      { step: "schema_check", firstZodIssue: diagnosticIssue(inputParsed.error) },
    );
  }

  const parsed = decisionBriefSchema.safeParse(normalizeOptionalNulls(inputParsed.data));
  if (!parsed.success) {
    throw new DecisionBriefValidationError(
      `Decision Brief failed schema validation: ${diagnosticIssue(parsed.error)}`,
      { step: "schema_check", firstZodIssue: diagnosticIssue(parsed.error) },
    );
  }

  const allowedOptions = new Set(allowedOptionIds);
  const participants = new Set(participantIds);
  for (const option of parsed.data.options) {
    if (option.optionId !== undefined && !allowedOptions.has(option.optionId)) {
      throw new DecisionBriefValidationError(
        "Decision Brief references an option outside this Decision.",
        { step: "option_check" },
      );
    }
  }
  if (parsed.data.recommendation.optionId !== undefined && !allowedOptions.has(parsed.data.recommendation.optionId)) {
    throw new DecisionBriefValidationError(
      "Decision Brief recommendation references an option outside this Decision.",
      { step: "option_check" },
    );
  }
  for (const disagreement of parsed.data.keyDisagreements) {
    for (const position of disagreement.positions) {
      if (!participants.has(position.sentinelId)) {
        throw new DecisionBriefValidationError(
          "Decision Brief references a Sentinel that did not participate in the Round Table.",
          { step: "participant_check" },
        );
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

Use two to six clear options. Preserve meaningful disagreement. If the user provided options, prefer them and include their optionId when discussing them. Every disagreement position must use a sentinelId from the Sentinel perspectives. Confidence must be a number from 0 to 1. Suggested review date must be an ISO-8601 datetime with timezone when one is useful. Use null for optionId, minorityOpinion, nextAction, or suggestedReviewAt when unavailable. Do not make a lifecycle decision; only produce the brief.

Return only the JSON object matching the supplied schema.`;
}

function parseProviderFailure(error: unknown): { httpStatus?: number; providerError?: string } {
  const message = diagnosticText(error);
  const statusMatch = message.match(/LLM invoke failed:\s*(\d+)/i);
  const separator = message.indexOf(" – ");
  return {
    httpStatus: statusMatch ? Number(statusMatch[1]) : undefined,
    providerError: separator >= 0 ? message.slice(separator + 3) : message,
  };
}

export async function buildDecisionBrief(
  decision: Decision,
  result: RoundTableResult,
  optionRows: Array<{ id: number; label: string; description: string | null }>,
): Promise<DecisionBrief> {
  if (!result || !Array.isArray(result.reasoningChains) || !Array.isArray(result.sentinels)) {
    throw new DecisionBriefValidationError(
      "Decision Brief source data was incomplete; the stored Round Table has no usable reasoning result.",
      { step: "source_check" },
    );
  }

  let response: Awaited<ReturnType<typeof invokeLLM>>;
  try {
    response = await invokeLLM({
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
          schema: decisionBriefJsonSchema,
        },
      },
    });
  } catch (error) {
    const provider = parseProviderFailure(error);
    throw new DecisionBriefValidationError(
      `Decision Brief LLM request failed${provider.httpStatus ? ` with HTTP ${provider.httpStatus}` : ""}.`,
      { step: "llm_request", ...provider },
      error,
    );
  }

  const content = response?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new DecisionBriefValidationError(
      "Decision Brief model response was missing choices[0].message.content.",
      { step: "llm_response" },
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch (error) {
    throw new DecisionBriefValidationError(
      "Decision Brief model output was not valid JSON.",
      { step: "json_parse", providerError: diagnosticText(error) },
      error,
    );
  }

  return validateDecisionBrief(
    raw,
    optionRows.map((option) => option.id),
    result.sentinels.map((sentinel) => sentinel.id),
  );
}
