import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { awardXp } from "./gamification";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router, TRPCError, usageAdminProcedure } from "./_core/trpc";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { storeRouter } from "./routers/store";
import { glowAgentsRouter } from "./routers/glowAgents";
import { decisionsRouter } from "./routers/decisions";
import { trackServerEvent } from "./analytics";
import { getAdminUsageReport } from "./roundtable-usage";
import { FREE_ROUND_TABLE_LIMIT_MESSAGE, FREE_ROUND_TABLE_LIMIT_SURFACE } from "@shared/roundTableLimits";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  /** Customer-facing, human-controlled Agent runs (separate from developer Agent Builder tools). */
  glowAgents: glowAgentsRouter,
  decisions: decisionsRouter,
  nudges: router({
    /** Claims one eligible in-app card immediately after a verified action. */
    getForAction: protectedProcedure
      .input(z.object({
        actionType: z.enum(["round_table_complete", "sentinel_saved", "publish_complete", "billing_saved"]),
        actionId: z.number().int().positive().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { claimNudge } = await import("./nudges");
        return claimNudge(ctx.user.id, input.actionType, input.actionId);
      }),
    dismiss: protectedProcedure
      .input(z.object({ reasonKey: z.enum(["return_to_round_table", "sentinel_slot", "publish", "annual_switch"]) }))
      .mutation(async ({ ctx, input }) => {
        const { dismissNudge } = await import("./nudges");
        await dismissNudge(ctx.user.id, input.reasonKey);
        return { success: true };
      }),
    click: protectedProcedure
      .input(z.object({ reasonKey: z.enum(["return_to_round_table", "sentinel_slot", "publish", "annual_switch"]) }))
      .mutation(async ({ ctx, input }) => {
        const { recordNudgeClick } = await import("./nudges");
        await recordNudgeClick(ctx.user.id, input.reasonKey);
        return { success: true };
      }),
  }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const { users } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      
      await db.update(users)
        .set({ onboardingCompleted: true, onboardingStep: 6 })
        .where(eq(users.id, ctx.user.id));
      
      return { success: true };
    }),
    updateOnboardingStep: protectedProcedure
      .input(z.object({ step: z.number().min(0).max(6) }))
      .mutation(async ({ ctx, input }) => {
        const { getDb } = await import("./db");
        const { users } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
        
        await db.update(users)
          .set({ onboardingStep: input.step })
          .where(eq(users.id, ctx.user.id));
        
        return { success: true };
      }),
    resetOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const { users } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      
      await db.update(users)
        .set({ onboardingCompleted: false, onboardingStep: 0 })
        .where(eq(users.id, ctx.user.id));
      
      return { success: true };
    }),
    // Quick test message during onboarding — creates a temp conversation, sends message, returns reply
    testMessage: protectedProcedure
      .input(z.object({
        sentinelId: z.number(),
        message: z.string().min(1).max(2000),
      }))
      .mutation(async ({ ctx, input }) => {
        const { createConversation, createMessage } = await import("./db");
        const { getSentinelById } = await import("./sentinels-db");
        const { invokeLLM } = await import("./_core/llm");
        const { DEFAULT_SYSTEM_PROMPT } = await import("./default-system-prompt");

        // Create a temporary conversation for the test
        const { id: conversationId } = await createConversation({
          userId: ctx.user.id,
          title: "Onboarding Test",
          defaultModel: "manus",
        });

        // Save user message
        await createMessage({
          conversationId,
          role: "user",
          content: input.message,
          model: "manus",
          provider: "manus",
        });

        // Get sentinel system prompt
        const sentinel = await getSentinelById(input.sentinelId);
        const systemPrompt = sentinel?.systemPrompt || DEFAULT_SYSTEM_PROMPT;

        // Get LLM reply
        const llmMessages = [
          { role: "system" as const, content: systemPrompt },
          { role: "user" as const, content: input.message },
        ];

        const llmResponse = await invokeLLM({ messages: llmMessages });
        const rawContent = llmResponse?.choices?.[0]?.message?.content;
        const replyContent = typeof rawContent === "string" ? rawContent : (Array.isArray(rawContent) ? rawContent.map((c: any) => c.text ?? "").join("") : "Hello! I'm ready to help you.");

        // Save assistant message
        await createMessage({
          conversationId,
          role: "assistant",
          content: replyContent,
          model: "manus",
          provider: "manus",
          sentinelId: input.sentinelId,
        });

        return { content: replyContent, conversationId };
      }),
  }),

  // Conversation management
  conversations: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const { getUserConversations } = await import("./db");
      return getUserConversations(ctx.user.id);
    }),
    
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(255),
        defaultModel: z.string().default("manus"),
      }))
      .mutation(async ({ ctx, input }) => {
        const { createConversation } = await import("./db");
        const { id: conversationId, uuid } = await createConversation({
          userId: ctx.user.id,
          title: input.title,
          defaultModel: input.defaultModel,
        });
        return { id: conversationId, uuid };
      }),
    
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { deleteConversation } = await import("./db");
        await deleteConversation(input.id, ctx.user.id);
        return { success: true };
      }),
    
    search: protectedProcedure
      .input(z.object({ query: z.string().min(1).max(200) }))
      .query(async ({ ctx, input }) => {
        const db = await (await import("./db")).getDb();
        if (!db) return [];
        const { conversations, messages } = await import("../drizzle/schema");
        const { eq, like, and, desc } = await import("drizzle-orm");
        const term = `%${input.query}%`;
        // Find messages matching the query, joined to their conversation
        const rows = await db
          .select({
            conversationId: conversations.id,
            conversationTitle: conversations.title,
            messageContent: messages.content,
            messageRole: messages.role,
            messageCreatedAt: messages.createdAt,
            conversationUpdatedAt: conversations.updatedAt,
          })
          .from(messages)
          .innerJoin(conversations, eq(messages.conversationId, conversations.id))
          .where(
            and(
              eq(conversations.userId, ctx.user.id),
              like(messages.content, term)
            )
          )
          .orderBy(desc(messages.createdAt))
          .limit(30);
        // Deduplicate by conversationId, keeping the most recent matching message as snippet
        const seen = new Map<number, { conversationId: number; conversationTitle: string; snippet: string; updatedAt: Date }>();
        for (const row of rows) {
          if (!seen.has(row.conversationId)) {
            // Truncate snippet to ~120 chars around the match
            const content = row.messageContent;
            const idx = content.toLowerCase().indexOf(input.query.toLowerCase());
            const start = Math.max(0, idx - 40);
            const end = Math.min(content.length, idx + 80);
            const snippet = (start > 0 ? "…" : "") + content.slice(start, end) + (end < content.length ? "…" : "");
            seen.set(row.conversationId, {
              conversationId: row.conversationId,
              conversationTitle: row.conversationTitle,
              snippet,
              updatedAt: row.conversationUpdatedAt,
            });
          }
        }
        return Array.from(seen.values());
      }),

    cleanupEmpty: protectedProcedure.mutation(async ({ ctx }) => {
      const { deleteEmptyConversations } = await import("./db");
      const deletedCount = await deleteEmptyConversations(ctx.user.id);
      return { deletedCount };
    }),
    
    updateTitle: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateConversation } = await import("./db");
        await updateConversation(input.id, ctx.user.id, { title: input.title });
        return { success: true };
      }),
    
    assignFolder: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        folderId: z.number().nullable(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { assignFolderToConversation } = await import("./folders-tags-db");
        await assignFolderToConversation(input.conversationId, ctx.user.id, input.folderId);
        return { success: true };
      }),
    
    exportJSON: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { exportConversationAsJSON } = await import("./conversation-export-db");
        return exportConversationAsJSON(input.conversationId, ctx.user.id);
      }),

    exportMarkdown: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { exportConversationAsMarkdown } = await import("./conversation-export-db");
        return exportConversationAsMarkdown(input.conversationId, ctx.user.id);
      }),

    exportPDF: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getConversationById, getConversationMessages } = await import("./db");
        const { getConversationSentinels, getSentinelById } = await import("./sentinels-db");
        const { generateConversationPDF } = await import("./pdf-export");
        
        // Fetch conversation data
        const conversation = await getConversationById(input.conversationId, ctx.user.id);
        if (!conversation) throw new Error("Conversation not found");
        
        // Fetch messages
        const messages = await getConversationMessages(input.conversationId, ctx.user.id);
        
        // Fetch primary sentinel name if assigned
        let sentinelName: string | undefined;
        const sentinels = await getConversationSentinels(input.conversationId);
        const primarySentinel = sentinels.find(s => s.role === "primary");
        if (primarySentinel) {
          const sentinel = await getSentinelById(primarySentinel.sentinelId);
          sentinelName = sentinel?.name;
        }
        
        // Calculate total tokens and cost from messages
        const totalTokens = messages.reduce((sum, m) => sum + (m.totalTokens || 0), 0);
        const totalCost = messages.reduce((sum, m) => {
          const cost = m.costUsd ? parseFloat(m.costUsd) : 0;
          return sum + cost;
        }, 0);
        
        // Generate PDF
        const pdfBuffer = await generateConversationPDF({
          title: conversation.title,
          createdAt: conversation.createdAt,
          sentinelName,
          modelName: conversation.defaultModel,
          totalTokens,
          totalCost,
          messages,
        });
        
        // Return PDF as base64 string
        return {
          filename: `${conversation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${Date.now()}.pdf`,
          data: pdfBuffer.toString('base64'),
        };
      }),

    exportAll: protectedProcedure.query(async ({ ctx }) => {
      const { exportAllConversations } = await import("./conversation-export-db");
      return exportAllConversations(ctx.user.id);
    }),

    import: protectedProcedure
      .input(z.object({
        data: z.object({
          title: z.string().min(1).max(255),
          defaultModel: z.string().max(100).optional(),
          messages: z.array(z.object({
            role: z.enum(["user", "assistant", "system"]),
            content: z.string().min(1).max(20000),
            sentinelId: z.number().optional(),
            model: z.string().max(100).optional(),
          })).max(1000),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const { importConversation } = await import("./conversation-export-db");
        const conversationId = await importConversation(input.data, ctx.user.id);
        return { id: conversationId };
      }),

    // Multi-Sentinel management (Pro feature)
    listSentinels: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getConversationSentinels } = await import("./sentinels-db");
        return getConversationSentinels(input.conversationId);
      }),

    addSentinel: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        sentinelId: z.number(),
      }))
      .mutation(async ({ ctx, input }) => {
        // SECURITY: Verify conversation ownership before modifying sentinels (IDOR prevention)
        const { getConversationById } = await import("./db");
        const db = await (await import("./db")).getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { conversations } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const [conv] = await db.select({ id: conversations.id }).from(conversations)
          .where(and(eq(conversations.id, input.conversationId), eq(conversations.userId, ctx.user.id))).limit(1);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND", message: "Conversation not found" });

        // Pro-tier gating: Free users can only have 1 Sentinel per conversation
        const { isProOrAbove: isProOrAbove_addSentinel } = await import("./products");
        if (!isProOrAbove_addSentinel(ctx.user.subscriptionTier ?? "free")) {
          const { getConversationSentinels } = await import("./sentinels-db");
          const existingSentinels = await getConversationSentinels(input.conversationId);
          if (existingSentinels.length >= 1) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Multi-Sentinel conversations are a Pro feature. Upgrade to add multiple Sentinels to your conversations.",
            });
          }
        }

        const { addSentinelToConversation } = await import("./sentinels-db");
        await addSentinelToConversation(input.conversationId, input.sentinelId, "collaborator");
        return { success: true };
      }),

    removeSentinel: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        sentinelId: z.number(),
      }))
      .mutation(async ({ ctx, input }) => {
        // SECURITY: Verify conversation ownership before removing sentinels (IDOR prevention)
        const db = await (await import("./db")).getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { conversations } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const [conv] = await db.select({ id: conversations.id }).from(conversations)
          .where(and(eq(conversations.id, input.conversationId), eq(conversations.userId, ctx.user.id))).limit(1);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND", message: "Conversation not found" });

        const { removeSentinelFromConversation } = await import("./sentinels-db");
        await removeSentinelFromConversation(input.conversationId, input.sentinelId);
        return { success: true };
      }),
  }),
  
  // Message management
  messages: router({
    list: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getConversationMessages } = await import("./db");
        return getConversationMessages(input.conversationId, ctx.user.id);
      }),
    
    send: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        content: z.string().min(1).max(20000),
        model: z.string().max(100).default("manus"),
        targetSentinelId: z.number().optional(), // Optional: manually select which Sentinel responds
      }))
      .mutation(async ({ ctx, input }) => {
        const { createMessage, getConversationById, updateConversation, getUserSettings, getConversationMessages, getDb } = await import("./db");
        const { routeLLMRequest } = await import("./llm-router");
        const { calculateCost, formatCost } = await import("./cost-calculator");
        const { DEFAULT_SYSTEM_PROMPT } = await import("./default-system-prompt");
        const { injectUpInstruction } = await import("./up-prompt-injection");
        const { extractUtterancePlan, mapEmotionToProsody } = await import("./utterance-plan");
        const { resolvePreset, sentinelNameToSlug } = await import("./style-bank");
        
        // Check usage limits for free tier users
        const { checkMessageLimit } = await import("./usage-tracking");
        const usageCheck = await checkMessageLimit(ctx.user.id);
        
        if (!usageCheck.allowed) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: `You've reached your monthly limit of ${usageCheck.limit} messages. Upgrade to Pro for unlimited messages at $19/month.`,
          });
        }
        
        // Verify conversation ownership
        const conversation = await getConversationById(input.conversationId, ctx.user.id);
        if (!conversation) {
          throw new Error("Conversation not found");
        }
        
        // Get Sentinel system prompt if one is selected for this conversation
        const { getConversationSentinels, updateSentinelMessageCount } = await import("./sentinels-db");
        const conversationSentinels = await getConversationSentinels(input.conversationId);
        
        // Sentinel selection: manual override or automatic rotation
        let activeSentinel;
        if (input.targetSentinelId) {
          // Manual selection: use the specified Sentinel
          activeSentinel = conversationSentinels.find((cs: any) => cs.sentinelId === input.targetSentinelId);
          if (!activeSentinel) {
            throw new Error("Selected Sentinel is not assigned to this conversation");
          }
        } else if (conversationSentinels.length > 1) {
          // Automatic rotation: select Sentinel with lowest message count
          const sortedSentinels = [...conversationSentinels].sort((a: any, b: any) => 
            (a.messageCount || 0) - (b.messageCount || 0)
          );
          activeSentinel = sortedSentinels[0];
        } else {
          // Single Sentinel or no Sentinels - use primary or first available
          activeSentinel = conversationSentinels.find((cs: any) => cs.role === 'primary') || conversationSentinels[0];
        }
        
        const primarySentinel = activeSentinel;
        
        let systemPrompt;
        if (primarySentinel && primarySentinel.systemPrompt) {
          // Use Sentinel's system prompt if one is selected
          systemPrompt = primarySentinel.systemPrompt;
          
          // Inject relevant memories into system prompt
          const { getTopMemories } = await import("./memory-db");
          const memories = await getTopMemories(ctx.user.id, primarySentinel.sentinelId, 5);
          
          if (memories.length > 0) {
            const memItemsSend = memories.map((m: any, i: number) => `${i + 1}. **${m.category.toUpperCase()}**: ${m.content}${m.context ? ` (${m.context})` : ""}`).join("\n");
            const memoryContext = `\n\n## Your Memories of This User\n\nYou have worked with this user before. Here are key things you remember:\n\n${memItemsSend}\n\nReference these memories naturally when relevant.`;
            systemPrompt = systemPrompt + memoryContext;
          }

          // Inject adaptive relationship context (makes Sentinel feel like it knows the user)
          try {
            const { buildRelationshipContext } = await import("./relationship-engine");
            const relContext = await buildRelationshipContext(ctx.user.id, primarySentinel.sentinelId, primarySentinel.sentinelName || "Sentinel");
            if (relContext) systemPrompt = systemPrompt + relContext;
          } catch (relErr) {
            console.error("[RelationshipEngine] context injection error:", relErr);
          }
          // Inject Pro Sentinel customisation (tone + focus)
          try {
            const tier = (ctx.user as any).subscriptionTier ?? "free";
            if (tier !== "free") {
              const { getSentinelCustomisation } = await import("./db");
              const custom = await getSentinelCustomisation(ctx.user.id, primarySentinel.sentinelId);
              if (custom?.customTone || custom?.customFocus) {
                const customBlock = [
                  custom.customTone ? `\n\n## Communication Style\n${custom.customTone}` : "",
                  custom.customFocus ? `\n\n## Focus Areas\n${custom.customFocus}` : "",
                ].join("");
                systemPrompt = systemPrompt + customBlock;
              }
            }
          } catch (customErr) {
            console.error("[SentinelCustomisation] injection error:", customErr);
          }
          // Inject VOX UP instruction so LLM emits prosody metadata
          systemPrompt = injectUpInstruction(systemPrompt);
        } else {
          // Fall back to user's custom system prompt or default
          const userSettings = await getUserSettings(ctx.user.id);
          systemPrompt = injectUpInstruction(userSettings?.systemPrompt || DEFAULT_SYSTEM_PROMPT);
        }
        
        // Save user message
        await createMessage({
          conversationId: input.conversationId,
          role: "user",
          content: input.content,
          model: null,
        });
        
        // Get conversation history
        const messages = await getConversationMessages(input.conversationId, ctx.user.id);
        
        // Format messages for LLM with system prompt at the beginning
        const llmMessages = [
          {
            role: "system" as const,
            content: systemPrompt,
          },
          ...messages.map((msg: any) => ({
            role: msg.role as "user" | "assistant" | "system",
            content: msg.content,
          })),
        ];
        
        // Route to appropriate LLM provider based on selected model
        const response = await routeLLMRequest(llmMessages, input.model);

        // ── VOX Phase 1: Extract Utterance Plan from LLM response ──────────────
        const { plan: utterancePlan, cleanText } = extractUtterancePlan(response.content);
        const sentinelSlugForVox = primarySentinel ? sentinelNameToSlug(primarySentinel.sentinelName || "") : undefined;
        const stylePreset = resolvePreset(utterancePlan?.stylePreset, sentinelSlugForVox);
        const resolvedEmotion = utterancePlan?.emotion ?? stylePreset.defaultEmotion;
        const resolvedIntent = utterancePlan?.intent ?? stylePreset.defaultIntent;
        const resolvedProsody = mapEmotionToProsody(resolvedEmotion, resolvedIntent, stylePreset.base);
        // ───────────────────────────────────────────────────────────────────────
        
        // Calculate cost
        const costBreakdown = calculateCost(input.model, response.usage || {
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
        });
        
        // Save assistant message — store cleanText (UP tag stripped) so users never see the metadata
        const messageId = await createMessage({
          conversationId: input.conversationId,
          role: "assistant",
          content: cleanText,
          model: response.model,
          provider: response.provider,
          sentinelId: activeSentinel?.sentinelId || null, // Track which Sentinel responded
          promptTokens: response.usage?.promptTokens || 0,
          completionTokens: response.usage?.completionTokens || 0,
          totalTokens: response.usage?.totalTokens || 0,
          tokenSource: response.tokenSource,
          costUsd: costBreakdown.totalCost.toString(),
        });
        
        // Update conversation timestamp
        await updateConversation(input.conversationId, ctx.user.id, {});

        // Claim this event once per account, only after the model response and
        // assistant message have succeeded. The NULL predicate makes this
        // safe across conversations, devices, retries, and concurrent sends.
        const db = await getDb();
        const { users } = await import("../drizzle/schema");
        const { and, eq, isNull } = await import("drizzle-orm");
        const claim = await db?.update(users)
          .set({ firstMessageSentAt: new Date() })
          .where(and(eq(users.id, ctx.user.id), isNull(users.firstMessageSentAt)));
        if (claim && Number((claim as any).affectedRows ?? 0) === 1) {
          await trackServerEvent("first_message_sent", ctx.user.id, { model: input.model });
        }

        // Auto-generate a title from the first user message (async, non-blocking)
        // Only fires when the conversation still has the default placeholder title
        if (conversation.title === "New Conversation" && messages.filter((m: any) => m.role === "user").length <= 1) {
          (async () => {
            try {
              const { invokeLLM } = await import("./_core/llm");
              const titleResponse = await invokeLLM({
                messages: [
                  {
                    role: "system",
                    content: "You are a conversation title generator. Given the user's first message, produce a concise, descriptive title of 3–6 words that captures the topic. Return ONLY the title text — no quotes, no punctuation at the end, no explanation.",
                  },
                  { role: "user", content: input.content.slice(0, 500) },
                ],
              });
              const titleContent = titleResponse.choices?.[0]?.message?.content;
              const generatedTitle = typeof titleContent === "string" ? titleContent.trim() : "";
              if (generatedTitle && generatedTitle.length > 0 && generatedTitle.length <= 255) {
                await updateConversation(input.conversationId, ctx.user.id, { title: generatedTitle });
              }
            } catch (titleErr) {
              console.error("[AutoTitle] Failed to generate title:", titleErr);
            }
          })();
        }
        
        // Update message count for the active Sentinel (for rotation tracking)
        if (activeSentinel && activeSentinel.sentinelId) {
          await updateSentinelMessageCount(input.conversationId, activeSentinel.sentinelId);
        }
        
        // Extract and save memories (async, don't block response)
        if (primarySentinel) {
          (async () => {
            try {
              const { extractMemoriesFromConversation, deduplicateMemories } = await import("./memory-extraction");
              const { createMemory, getUserSentinelMemories } = await import("./memory-db");
              
              // Extract memories from conversation
              const extracted = await extractMemoriesFromConversation(
                messages.map((m: any) => ({ role: m.role, content: m.content })),
                primarySentinel.sentinelName || "Sentinel"
              );
              
              if (extracted.length > 0) {
                // Get existing memories to deduplicate
                const existing = await getUserSentinelMemories(ctx.user.id, primarySentinel.sentinelId);
                const uniqueMemories = deduplicateMemories(extracted, existing);
                
                // Save unique memories
                for (const memory of uniqueMemories) {
                  await createMemory({
                    userId: ctx.user.id,
                    sentinelId: primarySentinel.sentinelId,
                    conversationId: input.conversationId,
                    category: memory.category,
                    content: memory.content,
                    context: memory.context,
                    importance: memory.importance,
                    tags: memory.tags,
                  });
                }
              }
            } catch (error) {
              console.error("Error extracting memories:", error);
            }
          })();

          // Generate memory suggestions (async, don't block response)
          (async () => {
            try {
              const { detectMemorySuggestions } = await import("./memory-suggestions");
              const { createMemorySuggestion } = await import("./suggestions-db");

              // Get user message and AI response
              const userMessage = messages[messages.length - 2]?.content || "";
              const aiResponse = response.content;

              // Detect suggestions
              const suggestions = await detectMemorySuggestions(
                userMessage,
                aiResponse,
                messages.slice(0, -2).map((m: any) => ({ role: m.role, content: m.content })),
                primarySentinel.sentinelName || "Sentinel"
              );

              // Save suggestions
              for (const suggestion of suggestions) {
                await createMemorySuggestion({
                  userId: ctx.user.id,
                  conversationId: input.conversationId,
                  messageId: messageId,
                  sentinelId: primarySentinel.sentinelId,
                  content: suggestion.content,
                  category: suggestion.category,
                  importance: suggestion.importance,
                  tags: suggestion.tags,
                  reasoning: suggestion.reasoning,
                });
              }
            } catch (error) {
              console.error("Error generating suggestions:", error);
            }
          })();
        }
        
        // Award XP for sending a message — await so we can surface new achievements
        const xpResult = await awardXp(ctx.user.id, "message_sent").catch(() => ({ xpAwarded: 0, newAchievements: [] }));

        // Update Sentinel relationship depth (async, non-blocking)
        let relationshipLeveledUp = false;
        let newRelationshipLevel: string | undefined;
        if (primarySentinel) {
          try {
            const { updateRelationship } = await import("./relationship-engine");
            const relResult = await updateRelationship(
              ctx.user.id,
              primarySentinel.sentinelId,
              messages.map((m: any) => ({ role: m.role, content: m.content })),
              primarySentinel.sentinelName || "Sentinel"
            );
            relationshipLeveledUp = relResult.leveledUp;
            newRelationshipLevel = relResult.newLevel;
          } catch (relErr) {
            console.error("[RelationshipEngine] updateRelationship error:", relErr);
          }
        }

        return {
          id: messageId,
          content: cleanText,
          model: response.model,
          provider: response.provider,
          usage: response.usage,
          cost: {
            total: costBreakdown.totalCost,
            formatted: formatCost(costBreakdown.totalCost),
            breakdown: costBreakdown,
          },
          newAchievements: xpResult.newAchievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })),
          relationshipLeveledUp,
          newRelationshipLevel,
          // VOX Phase 1: resolved prosody for TTS
          vox: {
            intent: resolvedIntent,
            emotion: resolvedEmotion,
            prosody: resolvedProsody,
            stylePresetId: stylePreset.id,
          },
        };
      }),

    edit: protectedProcedure
      .input(z.object({
        messageId: z.number(),
        content: z.string().min(1).max(20000),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateMessage, getMessageById, getConversationById } = await import("./db");
        
        // Verify message exists and belongs to the calling user's conversation
        const message = await getMessageById(input.messageId);
        if (!message) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Message not found" });
        }
        const conversation = await getConversationById(message.conversationId, ctx.user.id);
        if (!conversation) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
        }
        
        // Update the message content
        await updateMessage(input.messageId, input.content);
        
        return { success: true };
      }),

    editAndRegenerate: protectedProcedure
      .input(z.object({
        messageId: z.number(),
        content: z.string().min(1).max(20000),
        model: z.string().max(100).default("manus"),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateMessage, getMessageById, deleteMessagesAfter, getConversationMessages, createMessage, getUserSettings } = await import("./db");
        const { routeLLMRequest } = await import("./llm-router");
        const { calculateCost, formatCost } = await import("./cost-calculator");
        const { DEFAULT_SYSTEM_PROMPT } = await import("./default-system-prompt");
        
        // Get the message to edit
        const message = await getMessageById(input.messageId);
        if (!message) {
          throw new Error("Message not found");
        }
        
        // Update the user message
        await updateMessage(input.messageId, input.content);
        
        // Delete all messages after this one (including the old AI response)
        await deleteMessagesAfter(input.messageId);
        
        // Get Sentinel system prompt if one is selected for this conversation
        const { getConversationSentinels } = await import("./sentinels-db");
        const conversationSentinels = await getConversationSentinels(message.conversationId);
        const primarySentinel = conversationSentinels.find((cs: any) => cs.role === 'primary');
        
        let systemPrompt;
        if (primarySentinel && primarySentinel.systemPrompt) {
          // Use Sentinel's system prompt if one is selected
          systemPrompt = primarySentinel.systemPrompt;
          
          // Inject relevant memories into system prompt
          const { getTopMemories } = await import("./memory-db");
          const memories = await getTopMemories(ctx.user.id, primarySentinel.sentinelId, 5);
          
          if (memories.length > 0) {
            const memItems = memories.map((m: any, i: number) => `${i + 1}. **${m.category.toUpperCase()}**: ${m.content}${m.context ? ` (${m.context})` : ""}`).join("\n");
            const memoryContext = `\n\n## Your Memories of This User\n\nYou have worked with this user before. Here are key things you remember:\n\n${memItems}\n\nReference these memories naturally when relevant.`;
            systemPrompt = systemPrompt + memoryContext;
          }

          // Inject adaptive relationship context
          try {
            const { buildRelationshipContext } = await import("./relationship-engine");
            const relCtx = await buildRelationshipContext(ctx.user.id, primarySentinel.sentinelId, primarySentinel.sentinelName || "Sentinel");
            if (relCtx) systemPrompt = systemPrompt + relCtx;
          } catch (relErr) {
            console.error("[RelationshipEngine] edit context injection error:", relErr);
          }
        } else {
          // Fall back to user's custom system prompt or default
          const userSettings = await getUserSettings(ctx.user.id);
          systemPrompt = userSettings?.systemPrompt || DEFAULT_SYSTEM_PROMPT;
        }
        
        // Get updated conversation history
        const messages = await getConversationMessages(message.conversationId, ctx.user.id);
        
        // Format messages for LLM
        const llmMessages = [
          {
            role: "system" as const,
            content: systemPrompt,
          },
          ...messages.map((msg: any) => ({
            role: msg.role as "user" | "assistant" | "system",
            content: msg.content,
          })),
        ];
        
        // Generate new response
        const response = await routeLLMRequest(llmMessages, input.model);
        
        // Calculate cost
        const costBreakdown = calculateCost(input.model, response.usage || {
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
        });
        
        // Save new assistant message
        const messageId = await createMessage({
          conversationId: message.conversationId,
          role: "assistant",
          content: response.content,
          model: response.model,
          provider: response.provider,
          promptTokens: response.usage?.promptTokens || 0,
          completionTokens: response.usage?.completionTokens || 0,
          totalTokens: response.usage?.totalTokens || 0,
          tokenSource: response.tokenSource,
          costUsd: costBreakdown.totalCost.toString(),
        });
        
        // Award XP for sending a message — await so we can surface new achievements
        const xpResult2 = await awardXp(ctx.user.id, "message_sent").catch(() => ({ xpAwarded: 0, newAchievements: [] }));

        return {
          id: messageId,
          content: response.content,
          model: response.model,
          provider: response.provider,
          usage: response.usage,
          cost: {
            total: costBreakdown.totalCost,
            formatted: formatCost(costBreakdown.totalCost),
            breakdown: costBreakdown,
          },
          newAchievements: xpResult2.newAchievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })),
        };
      }),
  }),
  
  // User settings
  settings: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const { getUserSettings } = await import("./db");
      const { DEFAULT_SYSTEM_PROMPT } = await import("./default-system-prompt");
      const settings = await getUserSettings(ctx.user.id);
      
      // Return default settings if none exist
      if (!settings) {
        return {
          id: 0,
          userId: ctx.user.id,
          defaultModel: "manus",
          theme: "dark",
          systemPrompt: DEFAULT_SYSTEM_PROMPT,
          emailDigestFrequency: "weekly" as const,
          lastDigestSent: null,
          ttsEnabled: false,
          voxSpeed: 1.0,
          voxMuted: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      
      return {
        ...settings,
        systemPrompt: settings.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      };
    }),
    
    update: protectedProcedure
      .input(z.object({
        defaultModel: z.string().optional(),
        theme: z.string().optional(),
        systemPrompt: z.string().max(10000).optional(),
        emailDigestFrequency: z.enum(["weekly", "monthly", "both", "off"]).optional(),
        ttsEnabled: z.boolean().optional(),
        voxSpeed: z.number().min(0.5).max(2.0).optional(),
        voxMuted: z.boolean().optional(),
        monthlySpendingLimitCents: z.number().int().min(0).max(100000).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { upsertUserSettings } = await import("./db");
        await upsertUserSettings(ctx.user.id, input);
        return { success: true };
      }),
    
    sendTestDigest: protectedProcedure
      .input(z.object({ type: z.enum(["weekly", "monthly"]) }))
      .mutation(async ({ ctx, input }) => {
        if (input.type === "weekly") {
          return { success: false };
        }
        const { sendDigestEmail } = await import("./email-digest");
        const success = await sendDigestEmail(ctx.user.id, input.type);
        return { success };
      }),
  }),
  
  // Usage analytics and cost tracking
  costs: router({
    conversationCost: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getConversationMessages } = await import("./db");
        const messages = await getConversationMessages(input.conversationId, ctx.user.id);
        
        let totalCost = 0;
        let totalTokens = 0;
        const costsByModel: Record<string, number> = {};
        
        for (const msg of messages) {
          if (msg.role === "assistant" && msg.costUsd) {
            const cost = parseFloat(msg.costUsd);
            totalCost += cost;
            totalTokens += msg.totalTokens || 0;
            
            if (msg.model) {
              costsByModel[msg.model] = (costsByModel[msg.model] || 0) + cost;
            }
          }
        }
        
        return {
          totalCost,
          totalTokens,
          messageCount: messages.filter(m => m.role === "assistant").length,
          costsByModel,
        };
      }),
    
    userTotalCost: protectedProcedure.query(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const { messages, conversations } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      
      const db = await getDb();
      if (!db) {
        return { totalCost: 0, totalTokens: 0, messageCount: 0 };
      }
      
      // Get all user's conversations
      const userConversations = await db
        .select()
        .from(conversations)
        .where(eq(conversations.userId, ctx.user.id));
      
      const conversationIds = userConversations.map(c => c.id);
      
      if (conversationIds.length === 0) {
        return { totalCost: 0, totalTokens: 0, messageCount: 0 };
      }
      
      // Get all messages from user's conversations
      const { inArray } = await import("drizzle-orm");
      const userMessages = await db
        .select()
        .from(messages)
        .where(inArray(messages.conversationId, conversationIds));
      
      let totalCost = 0;
      let totalTokens = 0;
      let messageCount = 0;
      
      for (const msg of userMessages) {
        if (msg.role === "assistant" && msg.costUsd) {
          totalCost += parseFloat(msg.costUsd);
          totalTokens += msg.totalTokens || 0;
          messageCount++;
        }
      }
      
      return {
        totalCost,
        totalTokens,
        messageCount,
      };
    }),
  }),
  
  // Folders router
  folders: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const { getUserFolders } = await import("./folders-tags-db");
      return getUserFolders(ctx.user.id);
    }),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        color: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { createFolder } = await import("./folders-tags-db");
        return createFolder({
          userId: ctx.user.id,
          name: input.name,
          color: input.color || "#3B82F6",
        });
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        color: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateFolder } = await import("./folders-tags-db");
        await updateFolder(input.id, ctx.user.id, {
          name: input.name,
          color: input.color,
        });
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { deleteFolder } = await import("./folders-tags-db");
        await deleteFolder(input.id, ctx.user.id);
        return { success: true };
      }),
  }),

  // Tags router
  tags: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const { getUserTags } = await import("./folders-tags-db");
      return getUserTags(ctx.user.id);
    }),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(100),
        color: z.string().regex(/^#[0-9A-F]{6}$/i),
      }))
      .mutation(async ({ ctx, input }) => {
        const { createTag } = await import("./folders-tags-db");
        return createTag({
          userId: ctx.user.id,
          name: input.name,
          color: input.color,
        });
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(100).optional(),
        color: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateTag } = await import("./folders-tags-db");
        await updateTag(input.id, ctx.user.id, {
          name: input.name,
          color: input.color,
        });
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { deleteTag } = await import("./folders-tags-db");
        await deleteTag(input.id, ctx.user.id);
        return { success: true };
      }),
    getForConversation: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ input }) => {
        const { getConversationTags } = await import("./folders-tags-db");
        return getConversationTags(input.conversationId);
      }),
    assign: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        tagId: z.number(),
      }))
      .mutation(async ({ input }) => {
        const { assignTagToConversation } = await import("./folders-tags-db");
        await assignTagToConversation(input.conversationId, input.tagId);
        return { success: true };
      }),
    remove: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        tagId: z.number(),
      }))
      .mutation(async ({ input }) => {
        const { removeTagFromConversation } = await import("./folders-tags-db");
        await removeTagFromConversation(input.conversationId, input.tagId);
        return { success: true };
      }),
  }),

  // Prompt templates
  templates: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const { getTemplatesByUser } = await import("./templates-db");
      return getTemplatesByUser(ctx.user.id);
    }),
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const { getTemplateById } = await import("./templates-db");
        return getTemplateById(input.id, ctx.user.id);
      }),
    create: protectedProcedure
      .input(
        z.object({
          name: z.string(),
          description: z.string().optional(),
          prompt: z.string(),
          categoryId: z.number().nullable().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { createTemplate } = await import("./templates-db");
        const templateResult = await createTemplate({
          ...input,
          userId: ctx.user.id,
          isDefault: 0,
          isPublic: 0,
        }, ctx.user.name || "Anonymous");
        // Award XP for creating a template — await to surface new achievements
        const tmplXp = await awardXp(ctx.user.id, "template_created").catch(() => ({ xpAwarded: 0, newAchievements: [] }));
        return { ...templateResult, newAchievements: tmplXp.newAchievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })) };
      }),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().optional(),
          description: z.string().optional(),
          prompt: z.string().optional(),
          categoryId: z.number().nullable().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { id, ...updates } = input;
        const { updateTemplate } = await import("./templates-db");
        await updateTemplate(id, ctx.user.id, updates);
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { deleteTemplate } = await import("./templates-db");
        await deleteTemplate(input.id, ctx.user.id);
        return { success: true };
      }),
    createDefaults: protectedProcedure.mutation(async ({ ctx }) => {
      const { createDefaultTemplates } = await import("./templates-db");
      await createDefaultTemplates(ctx.user.id);
      return { success: true };
    }),
    seedConversationTemplates: protectedProcedure.mutation(async ({ ctx }) => {
      const { seedConversationTemplates } = await import("./seed-templates");
      const count = await seedConversationTemplates(ctx.user.id);
      return { success: true, count };
    }),
    togglePublic: protectedProcedure
      .input(z.object({ id: z.number(), isPublic: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const { toggleTemplatePublic } = await import("./templates-db");
        await toggleTemplatePublic(input.id, ctx.user.id, input.isPublic);
        return { success: true };
      }),
    listPublic: protectedProcedure.query(async () => {
      const { getPublicTemplates } = await import("./templates-db");
      return getPublicTemplates();
    }),
    import: protectedProcedure
      .input(z.object({ templateId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { importTemplate } = await import("./templates-db");
        return importTemplate(input.templateId, ctx.user.id, ctx.user.name || "Anonymous");
      }),
    
    // Review operations
    submitReview: protectedProcedure
      .input(
        z.object({
          templateId: z.number(),
          rating: z.number().min(1).max(5),
          reviewText: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { upsertReview } = await import("./template-reviews-db");
        return upsertReview({
          templateId: input.templateId,
          userId: ctx.user.id,
          userName: ctx.user.name || "Anonymous",
          rating: input.rating,
          reviewText: input.reviewText,
        });
      }),
    
    getReviews: protectedProcedure
      .input(z.object({ templateId: z.number() }))
      .query(async ({ input }) => {
        const { getReviewsByTemplate } = await import("./template-reviews-db");
        return getReviewsByTemplate(input.templateId);
      }),
    
    getUserReview: protectedProcedure
      .input(z.object({ templateId: z.number() }))
      .query(async ({ input, ctx }) => {
        const { getUserReview } = await import("./template-reviews-db");
        return getUserReview(input.templateId, ctx.user.id);
      }),
    
    deleteReview: protectedProcedure
      .input(z.object({ reviewId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { deleteReview } = await import("./template-reviews-db");
        return deleteReview(input.reviewId, ctx.user.id);
      }),
    
    getRating: protectedProcedure
      .input(z.object({ templateId: z.number() }))
      .query(async ({ input }) => {
        const { getTemplateRating } = await import("./template-reviews-db");
        return getTemplateRating(input.templateId);
      }),
    
    getRatings: protectedProcedure
      .input(z.object({ templateIds: z.array(z.number()) }))
      .query(async ({ input }) => {
        const { getTemplateRatings } = await import("./template-reviews-db");
        return getTemplateRatings(input.templateIds);
      }),
    
    getFeatured: protectedProcedure
      .input(z.object({ limit: z.number().optional() }).optional())
      .query(async ({ input }) => {
        const { getFeaturedTemplates } = await import("./template-reviews-db");
        const { getPublicTemplates } = await import("./templates-db");
        
        // Get featured template IDs with ratings
        const featured = await getFeaturedTemplates(input?.limit);
        
        // Fetch full template data for featured templates
        const allPublicTemplates = await getPublicTemplates();
        const featuredTemplates = allPublicTemplates.filter(t => 
          featured.some(f => f.templateId === t.id)
        );
        
        // Return templates with their rating data
        return featuredTemplates.map(template => {
          const rating = featured.find(f => f.templateId === template.id);
          return {
            ...template,
            averageRating: rating?.averageRating || 0,
            reviewCount: rating?.reviewCount || 0,
          };
        });
      }),
    
    // Category management procedures
    listCategories: protectedProcedure.query(async ({ ctx }) => {
      const { listCategories } = await import("./template-categories-db");
      return listCategories(ctx.user.id);
    }),
    
    createCategory: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(100),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      }))
      .mutation(async ({ input, ctx }) => {
        const { createCategory } = await import("./template-categories-db");
        return createCategory({
          userId: ctx.user.id,
          name: input.name,
          color: input.color,
        });
      }),
    
    updateCategory: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(100).optional(),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { updateCategory } = await import("./template-categories-db");
        const { id, ...data } = input;
        await updateCategory(id, ctx.user.id, data);
        return { success: true };
      }),
    
    deleteCategory: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { deleteCategory } = await import("./template-categories-db");
        await deleteCategory(input.id, ctx.user.id);
        return { success: true };
      }),
    
    createDefaultCategories: protectedProcedure.mutation(async ({ ctx }) => {
      const { createDefaultCategories } = await import("./template-categories-db");
      return createDefaultCategories(ctx.user.id);
    }),
    
    toggleCategoryPublic: protectedProcedure
      .input(z.object({ id: z.number(), isPublic: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const { toggleCategoryPublic } = await import("./template-categories-db");
        await toggleCategoryPublic(input.id, ctx.user.id, input.isPublic);
        return { success: true };
      }),
    
    listPublicCategories: protectedProcedure.query(async () => {
      const { listPublicCategories } = await import("./template-categories-db");
      return listPublicCategories();
    }),
    
    importCategory: protectedProcedure
      .input(z.object({ categoryId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const { importCategory } = await import("./template-categories-db");
        const newCategoryId = await importCategory(
          input.categoryId,
          ctx.user.id,
          ctx.user.name || "Anonymous"
        );
        return { categoryId: newCategoryId };
      }),
    
    // Template activation - apply variables and prepare for use
    activate: protectedProcedure
      .input(z.object({
        templateId: z.number(),
        variables: z.record(z.string(), z.string()).optional(), // Key-value pairs for variable substitution
      }))
      .mutation(async ({ input, ctx }) => {
        const { getTemplateById, getTemplateByIdAny } = await import("./templates-db");
        let template = await getTemplateById(input.templateId, ctx.user.id);
        
        // If not found in user's templates, try to get it as a public template
        if (!template) {
          template = await getTemplateByIdAny(input.templateId);
          // Verify it's actually public
          if (template && template.isPublic !== 1) {
            throw new Error("Template not found");
          }
        }
        
        if (!template) {
          throw new Error("Template not found");
        }
        
        // Apply variable substitution
        let processedPrompt = template.prompt;
        if (input.variables) {
          Object.entries(input.variables).forEach(([key, value]) => {
            const placeholder = `[${key.toUpperCase()}]`;
            processedPrompt = processedPrompt.replaceAll(placeholder, String(value));
          });
        }
        
        // Parse follow-up prompts if they exist
        let followUpPrompts: string[] = [];
        if (template.followUpPrompts) {
          try {
            followUpPrompts = JSON.parse(template.followUpPrompts);
          } catch (e) {
            // If parsing fails, treat as empty array
          }
        }
        
        // Parse memory tags if they exist
        let memoryTags: string[] = [];
        if (template.memoryTags) {
          try {
            memoryTags = JSON.parse(template.memoryTags);
          } catch (e) {
            // If parsing fails, treat as empty array
          }
        }
        
        return {
          prompt: processedPrompt,
          recommendedSentinelId: template.recommendedSentinelId,
          followUpPrompts,
          memoryTags,
        };
      }),
    
    // Search templates by name, description, or category
    search: protectedProcedure
      .input(z.object({
        query: z.string(),
        categoryId: z.number().optional(),
        includePublic: z.boolean().default(false),
      }))
      .query(async ({ input, ctx }) => {
        const { getTemplatesByUser, getPublicTemplates } = await import("./templates-db");
        
        // Get user's templates
        let templates = await getTemplatesByUser(ctx.user.id);
        
        // Optionally include public templates
        if (input.includePublic) {
          const publicTemplates = await getPublicTemplates();
          templates = [...templates, ...publicTemplates];
        }
        
        // Filter by search query
        const query = input.query.toLowerCase();
        let filtered = templates.filter(t => 
          t.name.toLowerCase().includes(query) ||
          (t.description && t.description.toLowerCase().includes(query))
        );
        
        // Filter by category if specified
        if (input.categoryId !== undefined) {
          filtered = filtered.filter(t => t.categoryId === input.categoryId);
        }
        
        return filtered;
      }),
    
    // Track template usage
    trackUsage: protectedProcedure
      .input(z.object({ templateId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        return { success: true, templateId: input.templateId };
      }),

    // Agent template saves & ratings (Feature 3)
    saveAgentTemplate: protectedProcedure
      .input(z.object({ templateId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const { saveTemplate, incrementAgentProgress } = await import("./db");
        await saveTemplate(ctx.user.id, input.templateId);
        await incrementAgentProgress(ctx.user.id, "templates_explored");
        return { success: true };
      }),
    unsaveAgentTemplate: protectedProcedure
      .input(z.object({ templateId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const { unsaveTemplate } = await import("./db");
        await unsaveTemplate(ctx.user.id, input.templateId);
        return { success: true };
      }),
    rateAgentTemplate: protectedProcedure
      .input(z.object({ templateId: z.string(), rating: z.number().min(1).max(5) }))
      .mutation(async ({ ctx, input }) => {
        const { rateTemplate } = await import("./db");
        await rateTemplate(ctx.user.id, input.templateId, input.rating);
        return { success: true };
      }),
    getAgentTemplateInteractions: protectedProcedure.query(async ({ ctx }) => {
      const { getUserTemplateInteractions } = await import("./db");
      return getUserTemplateInteractions(ctx.user.id);
    }),
    getAgentTemplateStats: publicProcedure.query(async () => {
      const { getTemplateStats } = await import("./db");
      return getTemplateStats();
    }),
  }),



  // Sentinel management
  sentinels: router({
    list: publicProcedure.query(async ({ ctx }) => {
      const { getAllSentinels, parseSentinelStringArray } = await import("./sentinels-db");
      const { FREE_TIER_SENTINEL_SLUGS } = await import("./products");
      const allSentinels = await getAllSentinels();

      const tier = (ctx.user?.subscriptionTier ?? "free").toLowerCase();

      // Pro and Studio tiers: include custom Sentinels owned by this user
      const { isProOrAbove: isProOrAboveList } = await import("./products");
      if (isProOrAboveList(tier) && ctx.user) {
        const { getDb } = await import("./db");
        const { customSentinels } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        const custom = db
          ? await db.select().from(customSentinels).where(eq(customSentinels.userId, ctx.user.id))
          : [];
        // Map custom Sentinels to the same shape as built-in ones
        const customMapped = custom.map((c) => ({
          specialties: parseSentinelStringArray(c.specializationDomains),
          id: c.id + 100000, // offset to avoid ID collision with built-in Sentinels
          slug: c.slug,
          name: c.name,
          archetype: c.archetype,
          primaryFunction: c.primaryFunction,
          energySignature: null,
          personalityTraits: parseSentinelStringArray(c.personalityTraits),
          communicationStyle: c.communicationStyle,
          specializationDomains: c.specializationDomains,
          idealUseCases: null,
          primaryColor: c.primaryColor,
          secondaryColor: c.primaryColor,
          accentColor: c.primaryColor,
          symbolEmoji: c.symbolEmoji,
          systemPrompt: c.systemPrompt,
          displayOrder: 999,
          isActive: c.isActive,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
          isCustom: true,
          customId: c.id,
        }));
        return [...allSentinels, ...customMapped];
      }

      // Free-tier users only see the 3 included Sentinels
      const { isProOrAbove: isProOrAbove_list } = await import("./products");
      if (!isProOrAbove_list(tier)) {
        return allSentinels.filter((s) =>
          (FREE_TIER_SENTINEL_SLUGS as readonly string[]).includes(s.slug)
        );
      }

      return allSentinels;
    }),

    /** Per-Sentinel performance stats across all user Round Table sessions */
    stats: protectedProcedure.query(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const { roundTableReasoning, roundTableSessions } = await import("../drizzle/schema");
      const { eq, avg, count, sql } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) return [];

      // Get all session IDs for this user
      const userSessions = await db
        .select({ id: roundTableSessions.id })
        .from(roundTableSessions)
        .where(eq(roundTableSessions.userId, ctx.user.id));
      if (userSessions.length === 0) return [];

      const sessionIds = userSessions.map(s => s.id);

      // Aggregate per sentinel name across all user sessions
      const rows = await db
        .select({
          sentinelName: roundTableReasoning.sentinelName,
          sentinelEmoji: roundTableReasoning.sentinelEmoji,
          totalRounds: count(roundTableReasoning.id),
          avgConfidence: avg(sql<number>`CAST(${roundTableReasoning.confidence} AS DECIMAL(5,4))`),
          avgLatencyMs: avg(roundTableReasoning.latencyMs),
          dissentCount: sql<number>`SUM(CASE WHEN ${roundTableReasoning.dissent} IS NOT NULL THEN 1 ELSE 0 END)`,
          outlierCount: sql<number>`SUM(${roundTableReasoning.isOutlier})`,
        })
        .from(roundTableReasoning)
        .where(sql`${roundTableReasoning.sessionId} IN (${sql.join(sessionIds.map(id => sql`${id}`), sql`, `)})`)
        .groupBy(roundTableReasoning.sentinelName, roundTableReasoning.sentinelEmoji);

      return rows.map(r => ({
        sentinelName: r.sentinelName,
        sentinelEmoji: r.sentinelEmoji ?? "🤖",
        totalRounds: Number(r.totalRounds),
        avgConfidence: r.avgConfidence ? Math.round(Number(r.avgConfidence) * 100) : 0,
        avgLatencyMs: r.avgLatencyMs ? Math.round(Number(r.avgLatencyMs)) : 0,
        dissentRate: r.totalRounds > 0 ? Math.round((Number(r.dissentCount) / Number(r.totalRounds)) * 100) : 0,
        outlierRate: r.totalRounds > 0 ? Math.round((Number(r.outlierCount) / Number(r.totalRounds)) * 100) : 0,
      }));
    }),

    // Custom Sentinel CRUD (Studio tier only)
    /** Get relationship depth data for a specific Sentinel */
    getRelationship: protectedProcedure
      .input(z.object({ sentinelId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getRelationshipData } = await import("./relationship-engine");
        return getRelationshipData(ctx.user.id, input.sentinelId);
      }),

    /** Get all relationship data for the current user */
    getAllRelationships: protectedProcedure.query(async ({ ctx }) => {
      const { getAllRelationships } = await import("./relationship-engine");
      return getAllRelationships(ctx.user.id);
    }),

    custom: router({
      list: protectedProcedure.query(async ({ ctx }) => {
        const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
        const { isProOrAbove } = await import("./products");
        if (!isProOrAbove(tier)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinels require a Pro or Studio subscription." });
        }
        const { getDb } = await import("./db");
        const { customSentinels } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
        return db.select().from(customSentinels).where(eq(customSentinels.userId, ctx.user.id));
      }),

      create: protectedProcedure
        .input(z.object({
          name: z.string().min(2).max(100),
          archetype: z.string().min(2).max(255),
          primaryFunction: z.string().min(10),
          personalityTraits: z.array(z.string()).min(1).max(10),
          communicationStyle: z.string().min(5),
          specializationDomains: z.array(z.string()).min(1).max(10),
          primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#8b5cf6"),
          symbolEmoji: z.string().max(10).default("✨"),
          systemPrompt: z.string().min(20),
        }))
        .mutation(async ({ ctx, input }) => {
          const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
          const { isProOrAbove: isProOrAboveCreate } = await import("./products");
          if (!isProOrAboveCreate(tier)) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinel creation requires a Pro or Studio subscription." });
          }
          const { getDb } = await import("./db");
          const { customSentinels } = await import("../drizzle/schema");
          const { eq, count } = await import("drizzle-orm");
          const { getMaxCustomSentinels } = await import("./products");
          const db = await getDb();
          if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

          // Enforce max custom Sentinels limit
          const [countResult] = await db.select({ count: count() }).from(customSentinels).where(eq(customSentinels.userId, ctx.user.id));
          const maxAllowed = getMaxCustomSentinels(tier);
          if ((countResult?.count ?? 0) >= maxAllowed) {
            throw new TRPCError({ code: "FORBIDDEN", message: `You have reached the maximum of ${maxAllowed} custom Sentinels.` });
          }

          // Generate a unique slug from the name
          const baseSlug = `custom-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${ctx.user.id}`;

          const [result] = await db.insert(customSentinels).values({
            userId: ctx.user.id,
            name: input.name,
            slug: baseSlug,
            archetype: input.archetype,
            primaryFunction: input.primaryFunction,
            personalityTraits: JSON.stringify(input.personalityTraits),
            communicationStyle: input.communicationStyle,
            specializationDomains: JSON.stringify(input.specializationDomains),
            primaryColor: input.primaryColor,
            symbolEmoji: input.symbolEmoji,
            systemPrompt: input.systemPrompt,
          }).$returningId();

          // Award XP for creating a custom Sentinel — await to surface new achievements
          const sentXp = await awardXp(ctx.user.id, "custom_sentinel_created").catch(() => ({ xpAwarded: 0, newAchievements: [] }));
          return { id: result.id, slug: baseSlug, newAchievements: sentXp.newAchievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })) };
        }),

      update: protectedProcedure
        .input(z.object({
          id: z.number(),
          name: z.string().min(2).max(100).optional(),
          archetype: z.string().min(2).max(255).optional(),
          primaryFunction: z.string().min(10).optional(),
          personalityTraits: z.array(z.string()).min(1).max(10).optional(),
          communicationStyle: z.string().min(5).optional(),
          specializationDomains: z.array(z.string()).min(1).max(10).optional(),
          primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          symbolEmoji: z.string().max(10).optional(),
          systemPrompt: z.string().min(20).optional(),
        }))
        .mutation(async ({ ctx, input }) => {
          const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
          const { isProOrAbove: isProOrAboveEdit } = await import("./products");
          if (!isProOrAboveEdit(tier)) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinel editing requires a Pro or Studio subscription." });
          }
          const { getDb } = await import("./db");
          const { customSentinels } = await import("../drizzle/schema");
          const { eq, and } = await import("drizzle-orm");
          const db = await getDb();
          if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

          const updateData: Record<string, unknown> = {};
          if (input.name !== undefined) updateData.name = input.name;
          if (input.archetype !== undefined) updateData.archetype = input.archetype;
          if (input.primaryFunction !== undefined) updateData.primaryFunction = input.primaryFunction;
          if (input.personalityTraits !== undefined) updateData.personalityTraits = JSON.stringify(input.personalityTraits);
          if (input.communicationStyle !== undefined) updateData.communicationStyle = input.communicationStyle;
          if (input.specializationDomains !== undefined) updateData.specializationDomains = JSON.stringify(input.specializationDomains);
          if (input.primaryColor !== undefined) updateData.primaryColor = input.primaryColor;
          if (input.symbolEmoji !== undefined) updateData.symbolEmoji = input.symbolEmoji;
          if (input.systemPrompt !== undefined) updateData.systemPrompt = input.systemPrompt;

          await db.update(customSentinels)
            .set(updateData)
            .where(and(eq(customSentinels.id, input.id), eq(customSentinels.userId, ctx.user.id)));

          return { success: true };
        }),

      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ ctx, input }) => {
          const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
          const { isProOrAbove: isProOrAboveDelete } = await import("./products");
          if (!isProOrAboveDelete(tier)) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinel deletion requires a Pro or Studio subscription." });
          }
          const { getDb } = await import("./db");
          const { customSentinels } = await import("../drizzle/schema");
          const { eq, and } = await import("drizzle-orm");
          const db = await getDb();
          if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

          await db.delete(customSentinels)
            .where(and(eq(customSentinels.id, input.id), eq(customSentinels.userId, ctx.user.id)));

          return { success: true };
        }),

      generatePrompt: protectedProcedure
        .input(
          z.object({
            name: z.string().min(1),
            archetype: z.string().min(1),
            primaryFunction: z.string().min(5),
            personalityTraits: z.array(z.string()),
            communicationStyle: z.string(),
            specializationDomains: z.array(z.string()),
          })
        )
        .mutation(async ({ ctx, input }) => {
          const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
          const { isProOrAbove: isProOrAbovePrompt } = await import("./products");
          if (!isProOrAbovePrompt(tier)) {
            throw new TRPCError({ code: "FORBIDDEN", message: "AI prompt generation requires a Pro or Studio subscription." });
          }
          const { invokeLLM } = await import("./_core/llm");
          const traitsStr = input.personalityTraits.join(", ") || "thoughtful, precise";
          const domainsStr = input.specializationDomains.join(", ") || "general knowledge";
          const result = await invokeLLM({
            messages: [
              {
                role: "system",
                content:
                  "You are an expert AI persona designer. Write a concise, powerful system prompt for a custom AI assistant. " +
                  "The prompt should be 3-5 sentences, written in second person (\"You are...\"), and capture the essence of the persona. " +
                  "Make it specific, vivid, and immediately actionable. Do not add any preamble or explanation — output only the system prompt text.",
              },
              {
                role: "user",
                content:
                  `Create a system prompt for an AI named "${input.name}" with the following profile:\n` +
                  `- Archetype: ${input.archetype}\n` +
                  `- Primary Function: ${input.primaryFunction}\n` +
                  `- Personality Traits: ${traitsStr}\n` +
                  `- Communication Style: ${input.communicationStyle || "clear and direct"}\n` +
                  `- Specialization Domains: ${domainsStr}`,
              },
            ],
          });
          const prompt = result?.choices?.[0]?.message?.content ?? "";
          if (!prompt) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to generate prompt." });
          return { prompt };
        }),
    }),

    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const { getSentinelById } = await import("./sentinels-db");
        return getSentinelById(input.id);
      }),

    getBySlug: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(async ({ input }) => {
        const { getSentinelBySlug } = await import("./sentinels-db");
        return getSentinelBySlug(input.slug);
      }),

    /**
     * Intelligent auto-routing: given a user query, return the best-fit Sentinel
     * from the set the user can actually access (tier-gated).
     * Returns null when confidence is low or classification fails.
     */
    suggestForQuery: protectedProcedure
      .input(z.object({ query: z.string().min(1).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        const { suggestSentinel, ROUTING_PROFILES } = await import("./sentinel-routing");
        const { FREE_TIER_SENTINEL_SLUGS, isProOrAbove } = await import("./products");

        const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
        const allSlugs = ROUTING_PROFILES.map((p) => p.slug) as string[];

        // Tier gating: Free users only see 3 Sentinels
        const allowedSlugs = isProOrAbove(tier)
          ? allSlugs
          : allSlugs.filter((s) => (FREE_TIER_SENTINEL_SLUGS as readonly string[]).includes(s));

        const result = await suggestSentinel(input.query, allowedSlugs);
        return result; // null = no confident suggestion
      }),

    getMemory: protectedProcedure
      .input(z.object({ sentinelId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getSentinelMemory } = await import("./sentinels-db");
        return getSentinelMemory(ctx.user.id, input.sentinelId);
      }),

    getAllMemories: protectedProcedure.query(async ({ ctx }) => {
      const { getAllSentinelMemories } = await import("./sentinels-db");
      return getAllSentinelMemories(ctx.user.id);
    }),

    updateMemory: protectedProcedure
      .input(z.object({
        sentinelId: z.number(),
        interactionCount: z.number().optional(),
        lastInteraction: z.date().optional(),
        collaborationAreas: z.array(z.string()).optional(),
        keyInsights: z.array(z.string()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { updateSentinelMemory } = await import("./sentinels-db");
        return updateSentinelMemory(ctx.user.id, input.sentinelId, input);
      }),

    addToConversation: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        sentinelId: z.number(),
        role: z.enum(["primary", "collaborator"]),
      }))
      .mutation(async ({ ctx, input }) => {
        // Pro-tier gating: free users can only have 1 Sentinel per conversation
        const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
        const { isProOrAbove: isProOrAbove_collab } = await import("./products");
        if (!isProOrAbove_collab(tier) && input.role === "collaborator") {
          const { getConversationSentinels } = await import("./sentinels-db");
          const existing = await getConversationSentinels(input.conversationId);
          if (existing.length >= 1) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Multi-Sentinel conversations are a Pro feature. Upgrade to add multiple Sentinels to your conversations.",
            });
          }
        }
        const { addSentinelToConversation } = await import("./sentinels-db");
        return addSentinelToConversation(input.conversationId, input.sentinelId, input.role);
      }),

    getConversationSentinels: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        // Verify the conversation belongs to the calling user
        const { getConversationById } = await import("./db");
        const conversation = await getConversationById(input.conversationId, ctx.user.id);
        if (!conversation) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
        }
        const { getConversationSentinels } = await import("./sentinels-db");
        return getConversationSentinels(input.conversationId);
      }),

    removeFromConversation: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        sentinelId: z.number(),
      }))
      .mutation(async ({ input }) => {
        const { removeSentinelFromConversation } = await import("./sentinels-db");
        return removeSentinelFromConversation(input.conversationId, input.sentinelId);
      }),

    // Memory management
    memories: router({
      // Analytics procedures
      timeline: protectedProcedure
        .input(
          z.object({
            startDate: z.string().optional(),
            endDate: z.string().optional(),
            granularity: z.enum(["day", "week", "month"]).default("day"),
          })
        )
        .query(async ({ ctx, input }) => {
          const { getMemoryTimeline } = await import("./memory-analytics");
          return getMemoryTimeline(
            ctx.user.id,
            input.startDate ? new Date(input.startDate) : undefined,
            input.endDate ? new Date(input.endDate) : undefined,
            input.granularity
          );
        }),

      categoryStats: protectedProcedure
        .input(z.object({ sentinelId: z.number().optional() }))
        .query(async ({ ctx, input }) => {
          const { getCategoryStats } = await import("./memory-analytics");
          return getCategoryStats(ctx.user.id, input.sentinelId);
        }),

      sentinelStats: protectedProcedure
        .query(async ({ ctx }) => {
          const { getSentinelCollaborationStats } = await import("./memory-analytics");
          return getSentinelCollaborationStats(ctx.user.id);
        }),

      evolutionPaths: protectedProcedure
        .input(z.object({ minMemories: z.number().default(2) }))
        .query(async ({ ctx, input }) => {
          const { getEvolutionPaths } = await import("./memory-analytics");
          return getEvolutionPaths(ctx.user.id, input.minMemories);
        }),

      insights: protectedProcedure
        .query(async ({ ctx }) => {
          const { generateTrendInsights } = await import("./memory-analytics");
          return generateTrendInsights(ctx.user.id);
        }),

      // Existing memory CRUD procedures
      list: protectedProcedure
        .input(z.object({ sentinelId: z.number() }))
        .query(async ({ ctx, input }) => {
          const { getUserSentinelMemories } = await import("./memory-db");
          return getUserSentinelMemories(ctx.user.id, input.sentinelId);
        }),

      listAll: protectedProcedure.query(async ({ ctx }) => {
        const { getAllUserMemories } = await import("./memory-db");
        return getAllUserMemories(ctx.user.id);
      }),

      create: protectedProcedure
        .input(z.object({
          sentinelId: z.number(),
          conversationId: z.number().optional(),
          category: z.enum(["insight", "decision", "milestone", "preference", "goal", "achievement", "challenge", "pattern"]),
          content: z.string().min(1).max(5000),
          context: z.string().max(2000).optional(),
          importance: z.number().min(0).max(100).optional(),
          tags: z.array(z.string().max(50)).max(20).optional(),
        }))
        .mutation(async ({ ctx, input }) => {
          const { createMemory } = await import("./memory-db");
          const memoryResult = await createMemory({
            userId: ctx.user.id,
            sentinelId: input.sentinelId,
            conversationId: input.conversationId,
            category: input.category,
            content: input.content,
            context: input.context,
            importance: input.importance,
            tags: input.tags,
          });
          // Award XP for saving a memory — await to surface new achievements
          const memXp = await awardXp(ctx.user.id, "memory_saved").catch(() => ({ xpAwarded: 0, newAchievements: [] }));
          return { success: memoryResult, newAchievements: memXp.newAchievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })) };
        }),

      update: protectedProcedure
        .input(z.object({
          memoryId: z.number(),
          content: z.string().min(1).max(5000).optional(),
          context: z.string().max(2000).optional(),
          importance: z.number().min(0).max(100).optional(),
          tags: z.array(z.string().max(50)).max(20).optional(),
        }))
        .mutation(async ({ ctx, input }) => {
          // Verify memory belongs to the calling user
          const { updateMemory, getMemoryById } = await import("./memory-db");
          const memory = await getMemoryById(input.memoryId);
          if (!memory || memory.userId !== ctx.user.id) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
          }
          return updateMemory(input.memoryId, {
            content: input.content,
            context: input.context,
            importance: input.importance,
            tags: input.tags,
          });
        }),

      delete: protectedProcedure
        .input(z.object({ memoryId: z.number() }))
        .mutation(async ({ ctx, input }) => {
          // Verify memory belongs to the calling user
          const { deleteMemory, getMemoryById } = await import("./memory-db");
          const memory = await getMemoryById(input.memoryId);
          if (!memory || memory.userId !== ctx.user.id) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
          }
          return deleteMemory(input.memoryId);
        }),

      search: protectedProcedure
        .input(z.object({
          sentinelId: z.number(),
          searchTerm: z.string(),
        }))
        .query(async ({ ctx, input }) => {
          const { searchMemories } = await import("./memory-db");
          return searchMemories(ctx.user.id, input.sentinelId, input.searchTerm);
        }),

      stats: protectedProcedure
        .input(z.object({ sentinelId: z.number() }))
        .query(async ({ ctx, input }) => {
          const { getMemoryStats } = await import("./memory-db");
          return getMemoryStats(ctx.user.id, input.sentinelId);
        }),

      // Memory suggestions
      suggestions: router({
      // Get pending suggestions for a conversation
      pending: protectedProcedure
        .input(z.object({ conversationId: z.number().optional() }))
        .query(async ({ ctx, input }) => {
          const { getPendingSuggestions } = await import("./suggestions-db");
          return getPendingSuggestions(ctx.user.id, input.conversationId);
        }),

      // Get suggestions for a specific message
      byMessage: protectedProcedure
        .input(z.object({ messageId: z.number() }))
        .query(async ({ input }) => {
          const { getSuggestionsByMessage } = await import("./suggestions-db");
          return getSuggestionsByMessage(input.messageId);
        }),

      // Accept a suggestion and save as memory
      accept: protectedProcedure
        .input(z.object({
          suggestionId: z.number(),
          saveAsMemory: z.boolean().default(true),
        }))
        .mutation(async ({ ctx, input }) => {
          const { acceptSuggestion, getPendingSuggestions } = await import("./suggestions-db");
          const { createMemory } = await import("./memory-db");

          // Get the suggestion
          const suggestions = await getPendingSuggestions(ctx.user.id);
          const suggestion = suggestions.find((s: any) => s.id === input.suggestionId);
          if (!suggestion) throw new Error("Suggestion not found");

          let savedMemoryId: boolean | null | undefined;

          // Save as memory if requested
          if (input.saveAsMemory) {
            savedMemoryId = await createMemory({
              userId: ctx.user.id,
              sentinelId: suggestion.sentinelId || 0,
              conversationId: suggestion.conversationId,
              content: suggestion.content,
              category: suggestion.category as any,
              importance: suggestion.importance,
              tags: suggestion.tags,
              context: suggestion.reasoning || "",
            });
          }

          // Mark suggestion as accepted
          await acceptSuggestion(input.suggestionId, ctx.user.id, savedMemoryId ? 1 : undefined);

          return { success: true, memoryId: savedMemoryId ? 1 : undefined };
        }),

      // Dismiss a suggestion
      dismiss: protectedProcedure
        .input(z.object({
          suggestionId: z.number(),
          feedback: z.string().optional(),
        }))
        .mutation(async ({ ctx, input }) => {
          const { dismissSuggestion } = await import("./suggestions-db");
          return dismissSuggestion(input.suggestionId, ctx.user.id, input.feedback);
        }),

      // Edit and accept a suggestion
      editAndAccept: protectedProcedure
        .input(z.object({
          suggestionId: z.number(),
          content: z.string(),
          category: z.string().optional(),
          tags: z.array(z.string()).optional(),
        }))
        .mutation(async ({ ctx, input }) => {
          const { editAndAcceptSuggestion, getPendingSuggestions } = await import("./suggestions-db");
          const { createMemory } = await import("./memory-db");

          // Get the suggestion
          const suggestions = await getPendingSuggestions(ctx.user.id);
          const suggestion = suggestions.find((s: any) => s.id === input.suggestionId);
          if (!suggestion) throw new Error("Suggestion not found");

          // Create memory with edited content
          const savedMemoryId: boolean | null = await createMemory({
            userId: ctx.user.id,
            sentinelId: suggestion.sentinelId || 0,
            conversationId: suggestion.conversationId,
            content: input.content,
            category: (input.category || suggestion.category) as any,
            importance: suggestion.importance,
            tags: input.tags || suggestion.tags,
            context: suggestion.reasoning || "",
          });

          // Mark suggestion as edited and accepted
          await editAndAcceptSuggestion(
            input.suggestionId,
            ctx.user.id,
            input.content,
            input.category,
            input.tags,
            savedMemoryId ? 1 : undefined
          );

          return { success: true, memoryId: savedMemoryId ? 1 : undefined };
        }),

        // Get suggestion statistics
        stats: protectedProcedure
          .query(async ({ ctx }) => {
            const { getSuggestionStats } = await import("./suggestions-db");
            return getSuggestionStats(ctx.user.id);
          }),
        // Get all suggestions with optional status filter
        list: protectedProcedure
          .input(z.object({
            status: z.enum(["pending", "accepted", "dismissed", "edited"]).optional(),
          }))
          .query(async ({ ctx, input }) => {
            const { getAllSuggestionsByStatus } = await import("./suggestions-db");
            return getAllSuggestionsByStatus(ctx.user.id, input.status);
          }),
        // Bulk dismiss multiple suggestions
        bulkDismiss: protectedProcedure
          .input(z.object({ ids: z.array(z.number()).min(1) }))
          .mutation(async ({ ctx, input }) => {
            const { bulkDismissSuggestions } = await import("./suggestions-db");
            return bulkDismissSuggestions(ctx.user.id, input.ids);
          }),
      }),

      /** Build a graph of all user memories with keyword-similarity edges for D3 visualisation */
      getGraph: protectedProcedure.query(async ({ ctx }) => {
        const { getAllUserMemories } = await import("./memory-db");
        const memories = await getAllUserMemories(ctx.user.id);

        // Build nodes
        const nodes = memories.map((m: any) => ({
          id: m.id,
          content: m.content,
          category: m.category,
          importance: m.importance ?? 50,
          tags: (typeof m.tags === "string" ? JSON.parse(m.tags || "[]") : m.tags) as string[],
          sentinelId: m.sentinelId,
          createdAt: m.createdAt,
        }));

        // Compute similarity edges using tag/keyword overlap (Jaccard similarity)
        const edges: { source: number; target: number; weight: number }[] = [];
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            // Tag overlap
            const tagsA = new Set(Array.from([...(a.tags || []), a.category]));
            const tagsB = new Set(Array.from([...(b.tags || []), b.category]));
            const intersection = Array.from(tagsA).filter(t => tagsB.has(t)).length;
            const union = new Set(Array.from(tagsA).concat(Array.from(tagsB))).size;
            const tagSimilarity = union > 0 ? intersection / union : 0;
            // Keyword overlap from content (top 8 words, 4+ chars)
            const wordsA = new Set(a.content.toLowerCase().match(/\b[a-z]{4,}\b/g)?.slice(0, 8) ?? []);
            const wordsB = new Set(b.content.toLowerCase().match(/\b[a-z]{4,}\b/g)?.slice(0, 8) ?? []);
            const wordIntersection = Array.from(wordsA).filter(w => wordsB.has(w)).length;
            const wordUnion = new Set(Array.from(wordsA).concat(Array.from(wordsB))).size;
            const wordSimilarity = wordUnion > 0 ? wordIntersection / wordUnion : 0;
            // Combined score
            const score = tagSimilarity * 0.6 + wordSimilarity * 0.4;
            if (score >= 0.15) {
              edges.push({ source: a.id, target: b.id, weight: Math.round(score * 100) / 100 });
            }
          }
        }

        return { nodes, edges };
      }),
    }),
  }),

  // Available models based on configured API keys
  models: router({
    available: publicProcedure.query(async () => {
      const { getAPIKey } = await import("./llm-router");
      
      const providers = {
        openai: !!getAPIKey("openai"),
        anthropic: !!getAPIKey("anthropic"),
        google: !!getAPIKey("google"),
        xai: !!getAPIKey("xai"),
        manus: true, // Always available
      };
      
      // Map providers to available models — Forge is always first (no API key required)
      const availableModels = [
        { value: "manus", label: "Glow AI (Default)", provider: "manus" },
      ];

      if (providers.google) {
        availableModels.push(
          { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", provider: "google" },
          { value: "gemini-2.5-pro",   label: "Gemini 2.5 Pro",   provider: "google" }
        );
      }

      if (providers.openai) {
        availableModels.push(
          { value: "gpt-4o",      label: "GPT-4o",      provider: "openai" },
          { value: "gpt-4o-mini", label: "GPT-4o Mini", provider: "openai" }
        );
      }

      if (providers.anthropic) {
        availableModels.push(
          { value: "claude-opus-4",   label: "Claude Opus 4",   provider: "anthropic" },
          { value: "claude-sonnet-4", label: "Claude Sonnet 4", provider: "anthropic" }
        );
      }

      if (providers.xai) {
        availableModels.push(
          { value: "grok-3",      label: "Grok-3",      provider: "xai" },
          { value: "grok-3-mini", label: "Grok-3 Mini", provider: "xai" }
        );
      }
      
      return {
        providers,
        models: availableModels,
      };
    }),
  }),

  // Voice features (Pro tier)
  voice: router({
    transcribe: protectedProcedure
      .input(z.object({
        audio: z.string(), // base64 encoded audio
        mimeType: z.string(),
        language: z.string().optional(),
        prompt: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Check Pro tier requirement
        const { isProOrAbove: isProOrAbove_transcribe } = await import("./products");
        if (!isProOrAbove_transcribe(ctx.user.subscriptionTier ?? "free")) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Voice features are only available for Pro and Studio users. Upgrade to unlock voice mode.",
          });
        }

        const { transcribeAudio } = await import("./_core/voiceTranscription");
        const { storagePut } = await import("./storage");
        
        // Convert base64 to buffer
        const audioBuffer = Buffer.from(input.audio, "base64");
        
        // Upload to storage and get URL
        const timestamp = Date.now();
        const randomSuffix = Math.random().toString(36).substring(7);
        const { url } = await storagePut(
          `voice-recordings/${timestamp}-${randomSuffix}.webm`,
          audioBuffer,
          input.mimeType
        );
        
        // Transcribe using the uploaded URL
        const result = await transcribeAudio({
          audioUrl: url,
          language: input.language,
          prompt: input.prompt,
        });
        
        // Check if it's an error
        if ('error' in result) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: result.error,
            cause: result,
          });
        }
        
        return result;
      }),

    synthesize: protectedProcedure
      .input(z.object({
        text: z.string(),
        voice: z.enum(["alloy", "echo", "fable", "onyx", "nova", "shimmer"]).optional(),
        speed: z.number().min(0.25).max(4.0).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Check Pro tier requirement
        const { isProOrAbove: isProOrAbove_synthesize } = await import("./products");
        if (!isProOrAbove_synthesize(ctx.user.subscriptionTier ?? "free")) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Voice features are only available for Pro and Studio users. Upgrade to unlock voice mode.",
          });
        }

        const { synthesizeSpeech } = await import("./_core/textToSpeech");
        const result = await synthesizeSpeech(input);
        
        // Check if it's an error
        if ('error' in result) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: result.error,
            cause: result,
          });
        }
        
        return result;
      }),
  }),

  // Subscription management
  subscription: router({
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const { getTierLabel } = await import("./products");
      let billingInterval = ctx.user.subscriptionInterval || null;
      let priceCents = ctx.user.subscriptionPriceCents || ctx.user.grandfatheredPriceCents || null;
      let grandfatheredPriceCents = ctx.user.grandfatheredPriceCents || null;
      if (ctx.user.stripeSubscriptionId && (!billingInterval || !priceCents)) {
        try {
          const Stripe = (await import("stripe")).default;
          const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2026-01-28.clover" });
          const subscription = await stripe.subscriptions.retrieve(ctx.user.stripeSubscriptionId);
          const item = subscription.items.data[0];
          billingInterval = item?.price.recurring?.interval || billingInterval;
          priceCents = item?.price.unit_amount ?? priceCents;
          grandfatheredPriceCents = priceCents === 2900 && ctx.user.subscriptionTier === "creator" ? 2900 : grandfatheredPriceCents;
        } catch (error) {
          console.warn("[Stripe] Could not resolve subscription price for account display", error);
        }
      }
      return {
        tier: ctx.user.subscriptionTier || "free",
        displayName: getTierLabel(ctx.user.subscriptionTier),
        status: ctx.user.subscriptionStatus || "active",
        currentPeriodEnd: ctx.user.subscriptionCurrentPeriodEnd,
        billingInterval,
        priceCents,
        grandfatheredPriceCents,
        customSentinelAddonQuantity: ctx.user.customSentinelAddonQuantity || 0,
        stripeCustomerId: ctx.user.stripeCustomerId,
        stripeSubscriptionId: ctx.user.stripeSubscriptionId,
      };
    }),

    createCheckoutSession: protectedProcedure
      .input(z.object({
        tier: z.enum(["pro", "creator"]).optional().default("pro"),
        billingInterval: z.enum(["month", "year"]).optional().default("month"),
      }))
      .mutation(async ({ ctx, input }) => {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: "2026-01-28.clover",
      });
      const { SUBSCRIPTION_TIERS } = await import("./products");

      const origin = ctx.req.headers.origin || "http://localhost:3000";
      const targetTier = input.tier ?? "pro";

      // Determine price based on tier and the selected recurring interval.
      const tierKey = targetTier.toUpperCase() as "PRO" | "CREATOR";
      const tierConfig = SUBSCRIPTION_TIERS[tierKey];
      const priceId = input.billingInterval === "year"
        ? tierConfig?.stripeAnnualPriceId
        : tierConfig?.stripePriceId;
      if (!priceId) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This billing option is not configured yet. Please try again later." });
      }

      // Determine success redirect based on tier
      const successPath = targetTier === "creator" ? "/my-sentinels?upgraded=creator" : "/sentinels?upgraded=pro";

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        success_url: `${origin}${successPath}`,
        cancel_url: `${origin}/chat?upgrade=canceled`,
        customer_email: ctx.user.email || undefined,
        client_reference_id: ctx.user.id.toString(),
        metadata: {
          user_id: ctx.user.id.toString(),
          customer_email: ctx.user.email || "",
          customer_name: ctx.user.name || "",
          plan: targetTier,
          billing_interval: input.billingInterval,
          display_plan: targetTier === "creator" ? "studio" : "pro",
        },
        subscription_data: {
          metadata: {
            user_id: ctx.user.id.toString(),
            plan: targetTier,
            billing_interval: input.billingInterval,
            display_plan: targetTier === "creator" ? "studio" : "pro",
          },
        },
        allow_promotion_codes: true,
      });

      return {
        url: session.url,
      };
    }),

    addCustomSentinelSlots: protectedProcedure
      .input(z.object({ quantity: z.number().int().min(1).max(50).default(1) }))
      .mutation(async ({ ctx, input }) => {
        const { CUSTOM_SENTINEL_ADDON_PRICE_ID } = await import("./products");
        const tier = (ctx.user.subscriptionTier ?? "free").toLowerCase();
        if (!ctx.user.stripeSubscriptionId || !["pro", "creator"].includes(tier)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Extra custom Sentinel slots are available to Pro and Studio subscribers." });
        }
        const Stripe = (await import("stripe")).default;
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2026-01-28.clover" });
        const subscription = await stripe.subscriptions.retrieve(ctx.user.stripeSubscriptionId);
        const existing = subscription.items.data.find((item) => item.price.id === CUSTOM_SENTINEL_ADDON_PRICE_ID);
        const quantity = (existing?.quantity ?? 0) + input.quantity;
        const item = existing
          ? await stripe.subscriptionItems.update(existing.id, { quantity })
          : await stripe.subscriptionItems.create({ subscription: subscription.id, price: CUSTOM_SENTINEL_ADDON_PRICE_ID, quantity });
        const { getDb } = await import("./db");
        const { users } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (db) await db.update(users).set({ customSentinelAddonQuantity: quantity, stripeCustomSentinelAddonItemId: item.id }).where(eq(users.id, ctx.user.id));
        return { quantity };
      }),

    removeCustomSentinelSlots: protectedProcedure
      .input(z.object({ quantity: z.number().int().min(1).max(50).optional() }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.stripeSubscriptionId || !ctx.user.stripeCustomSentinelAddonItemId) return { quantity: 0 };
        const Stripe = (await import("stripe")).default;
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2026-01-28.clover" });
        const item = await stripe.subscriptionItems.retrieve(ctx.user.stripeCustomSentinelAddonItemId);
        const current = item.quantity ?? 0;
        const quantity = input.quantity ? Math.max(0, current - input.quantity) : 0;
        if (quantity === 0) await stripe.subscriptionItems.del(item.id);
        else await stripe.subscriptionItems.update(item.id, { quantity });
        const { getDb } = await import("./db");
        const { users } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (db) await db.update(users).set({ customSentinelAddonQuantity: quantity, stripeCustomSentinelAddonItemId: quantity ? item.id : null }).where(eq(users.id, ctx.user.id));
        return { quantity };
      }),

    getUsage: protectedProcedure.query(async ({ ctx }) => {
      const { getUsageStats } = await import("./usage-tracking");
      return await getUsageStats(ctx.user.id);
    }),

    getWarningState: protectedProcedure.query(async ({ ctx }) => {
      const { getWarningState } = await import("./usage-tracking");
      return await getWarningState(ctx.user.id);
    }),

    createPortalSession: protectedProcedure.mutation(async ({ ctx }) => {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: "2026-01-28.clover",
      });

      // Check if user has a Stripe customer ID
      if (!ctx.user.stripeCustomerId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No active subscription found. Please subscribe first.",
        });
      }

      const origin = ctx.req.headers.origin || "http://localhost:3000";

      // Create Customer Portal session
      const session = await stripe.billingPortal.sessions.create({
        customer: ctx.user.stripeCustomerId,
        return_url: `${origin}/settings`,
      });

      return {
        url: session.url,
      };
    }),
  }),

  // Analytics
  analytics: router({
    getOverview: protectedProcedure.query(async ({ ctx }) => {
      const db = await import("./db");
      const { getUsageStats } = await import("./usage-tracking");
      
      // Get usage stats
      const usageStats = await getUsageStats(ctx.user.id);
      
      // Get total conversations
      const conversations = await db.getUserConversations(ctx.user.id);
      const totalConversations = conversations.length;
      
      // Get total messages
      const { getDb } = await import("./db");
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database not available' });
      const { messages, conversationSentinels } = await import("../drizzle/schema");
      const { sql, count } = await import("drizzle-orm");
      
      const [totalMessagesResult] = await database
        .select({ count: count() })
        .from(messages)
        .innerJoin(conversationSentinels, sql`${messages.conversationId} = ${conversationSentinels.conversationId}`)
        .where(sql`${conversationSentinels.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id})`);
      
      const totalMessages = totalMessagesResult?.count || 0;
      
      // Get active days this month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      
      const activeDaysResult = await database
        .select({ day: sql`DATE(${messages.createdAt})` })
        .from(messages)
        .innerJoin(conversationSentinels, sql`${messages.conversationId} = ${conversationSentinels.conversationId}`)
        .where(sql`${conversationSentinels.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id}) AND ${messages.createdAt} >= ${startOfMonth}`)
        .groupBy(sql`DATE(${messages.createdAt})`);
      
      const activeDays = activeDaysResult.length;
      
      // Get total Sentinels used
      const sentinelsResult = await database
        .select({ sentinelId: conversationSentinels.sentinelId })
        .from(conversationSentinels)
        .where(sql`${conversationSentinels.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id})`)
        .groupBy(conversationSentinels.sentinelId);
      
      const totalSentinels = sentinelsResult.length;
      
      return {
        totalMessages,
        monthlyMessages: usageStats.used,
        monthlyLimit: usageStats.limit,
        activeDays,
        totalConversations,
        totalSentinels,
        subscriptionTier: ctx.user.subscriptionTier,
      };
    }),

    getMessageTimeSeries: protectedProcedure
      .input(z.object({ days: z.number().default(30) }))
      .query(async ({ ctx, input }) => {
        const { getDb } = await import("./db");
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database not available' });
        const { messages, conversationSentinels } = await import("../drizzle/schema");
        const { sql } = await import("drizzle-orm");
        
        const daysAgo = new Date();
        daysAgo.setDate(daysAgo.getDate() - input.days);
        
        const result = await database
          .select({
            date: sql`DATE(${messages.createdAt})`,
            count: sql`COUNT(*)`,
          })
          .from(messages)
          .innerJoin(conversationSentinels, sql`${messages.conversationId} = ${conversationSentinels.conversationId}`)
          .where(sql`${conversationSentinels.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id}) AND ${messages.createdAt} >= ${daysAgo}`)
          .groupBy(sql`DATE(${messages.createdAt})`)
          .orderBy(sql`DATE(${messages.createdAt})`);
        
        return result.map((r: any) => ({
          date: r.date as string,
          count: Number(r.count),
        }));
      }),

    getSentinelStats: protectedProcedure.query(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database not available' });
      const { messages, conversationSentinels, sentinels } = await import("../drizzle/schema");
      const { sql, eq } = await import("drizzle-orm");
      
      const result = await database
        .select({
          sentinelId: messages.sentinelId,
          sentinelName: sentinels.name,
          count: sql`COUNT(*)`,
        })
        .from(messages)
        .innerJoin(conversationSentinels, sql`${messages.conversationId} = ${conversationSentinels.conversationId}`)
        .leftJoin(sentinels, eq(messages.sentinelId, sentinels.id))
        .where(sql`${conversationSentinels.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id}) AND ${messages.sentinelId} IS NOT NULL`)
        .groupBy(messages.sentinelId, sentinels.name)
        .orderBy(sql`COUNT(*) DESC`);
      
      const total = result.reduce((sum: number, r: any) => sum + Number(r.count), 0);
      
      return result.map((r: any) => ({
        sentinelId: r.sentinelId,
        sentinelName: r.sentinelName || 'Unknown',
        messageCount: Number(r.count),
        percentage: total > 0 ? Math.round((Number(r.count) / total) * 100) : 0,
      }));
    }),

    getConversationInsights: protectedProcedure.query(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const database = await getDb();
      if (!database) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Database not available' });
      const { messages, conversations } = await import("../drizzle/schema");
      const { sql, eq, desc } = await import("drizzle-orm");
      
      // Average messages per conversation
      const [avgResult] = await database
        .select({
          avg: sql`AVG(message_count)`,
        })
        .from(
          database
            .select({
              conversationId: messages.conversationId,
              message_count: sql`COUNT(*)`,
            })
            .from(messages)
            .where(sql`${messages.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id})`)
            .groupBy(messages.conversationId)
            .as('conv_counts')
        );
      
      const avgMessagesPerConversation = Math.round(Number(avgResult?.avg || 0));
      
      // Longest conversation
      const [longestResult] = await database
        .select({
          conversationId: messages.conversationId,
          title: conversations.title,
          count: sql`COUNT(*)`,
        })
        .from(messages)
        .innerJoin(conversations, eq(messages.conversationId, conversations.id))
        .where(eq(conversations.userId, ctx.user.id))
        .groupBy(messages.conversationId, conversations.title)
        .orderBy(desc(sql`COUNT(*)`))
        .limit(1);
      
      const longestConversation = longestResult ? {
        title: longestResult.title,
        messageCount: Number(longestResult.count),
      } : null;
      
      // Total tokens (sum from messages)
      const [tokensResult] = await database
        .select({
          total: sql`SUM(${messages.totalTokens})`,
        })
        .from(messages)
        .where(sql`${messages.conversationId} IN (SELECT id FROM conversations WHERE userId = ${ctx.user.id})`);
      
      const totalTokens = Number(tokensResult?.total || 0);
      
      // Estimated cost (assuming $0.03 per 1K tokens for GPT-4)
      const estimatedCost = (totalTokens / 1000) * 0.03;
      
      // Memory count - placeholder for future implementation
      const memoryCount = 0;
      
      return {
        avgMessagesPerConversation,
        longestConversation,
        totalTokens,
        estimatedCost: estimatedCost.toFixed(2),
        memoryCount,
      };
    }),
  }),

  roundTable: router({
    usage: protectedProcedure.query(async ({ ctx }) => {
      const { isProOrAbove } = await import("./products");
      const { getFreeRoundTableUsage } = await import("./roundtable-limits");
      const tier = ctx.user.subscriptionTier ?? "free";
      if (isProOrAbove(tier)) {
        return { used: 0, remaining: -1, limit: 2, resetAt: null };
      }
      return getFreeRoundTableUsage(ctx.user.id);
    }),

    start: protectedProcedure
      .input(
        z.object({
          question: z.string().min(10).max(2000),
          sentinelIds: z.array(z.number()).min(2).max(6),
          maxRounds: z.number().min(1).max(3).default(2),
          deliberationMode: z.enum(["parallel", "shared", "synchronous"]).default("parallel"),
          isAgentDesign: z.boolean().default(false),
          decisionUuid: z.string().uuid().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { runRoundTable } = await import("./roundtable");
        const { isProOrAbove, isCreatorOrAbove } = await import("./products");
        const { getDb } = await import("./db");
        const { beginDecisionDeliberation, getDecisionAggregate, getOwnedDecision, markDeliberationComplete } = await import("./decisions");
        const { buildDecisionBrief } = await import("./decision-brief");
        const { reportDecisionBriefRejection } = await import("./monitoring");
        const { refundFreeRoundTable } = await import("./roundtable-limits");
        const tier = ctx.user.subscriptionTier ?? "free";
        const db = await getDb();

        let decisionId: number | undefined;
        let decisionUuid: string | undefined;
        if (input.decisionUuid) {
          const decision = await getOwnedDecision(ctx.user.id, input.decisionUuid);
          decisionId = decision.id;
          decisionUuid = input.decisionUuid;
        }

        // Shared and Synchronous modes are Studio tier only. Validate this
        // before recording a free trial, so an ineligible crafted request
        // cannot consume the user's one trial session.
        if ((input.deliberationMode === "shared" || input.deliberationMode === "synchronous") && !isCreatorOrAbove(tier)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Shared Context and Synchronous modes require the Studio tier.",
          });
        }

        const isFree = !isProOrAbove(tier);
        let reservationMade = false;
        let briefFailure = false;

        try {
          // Free users get two authenticated Round Table reservations per calendar month.
          // Reserve atomically before the first model call so concurrent requests cannot
          // exceed the monthly allowance. Anonymous trial limits use a separate path.
          if (isFree) {
            if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
            const { reserveFreeRoundTable } = await import("./roundtable-limits");
            const reservation = await reserveFreeRoundTable(ctx.user.id);
            if (!reservation) {
              await trackServerEvent("free_round_table_limit_hit", ctx.user.id, {
                surface: FREE_ROUND_TABLE_LIMIT_SURFACE,
              });
              throw new TRPCError({
                code: "FORBIDDEN",
                message: FREE_ROUND_TABLE_LIMIT_MESSAGE,
              });
            }
            reservationMade = true;
          }

          if (decisionUuid) await beginDecisionDeliberation(ctx.user.id, decisionUuid);
          const roundTableResult = await runRoundTable(
            ctx.user.id,
            input.question,
            input.sentinelIds,
            input.maxRounds,
            input.deliberationMode,
            input.isAgentDesign,
            decisionId,
          );
          if (decisionUuid) {
            try {
              const aggregate = await getDecisionAggregate(ctx.user.id, decisionUuid);
              const brief = await buildDecisionBrief(aggregate.decision, roundTableResult, aggregate.options);
              await markDeliberationComplete(ctx.user.id, decisionUuid, brief);
            } catch (error) {
              briefFailure = true;
              reportDecisionBriefRejection(error);
              throw new TRPCError({
                code: "INTERNAL_SERVER_ERROR",
                message: "The council completed, but the Decision Brief could not be validated. Your Decision remains in deliberation.",
              });
            }
          }
          // Award XP for completing a Round Table — await to surface new achievements
          const rtXp = await awardXp(ctx.user.id, "round_table_completed").catch(() => ({ xpAwarded: 0, newAchievements: [] }));
          return { ...roundTableResult, newAchievements: rtXp.newAchievements.map((a: { id: string; title: string; emoji: string; tier: string }) => ({ id: a.id, title: a.title, emoji: a.emoji, tier: a.tier })) };
        } catch (error) {
          if (reservationMade) {
            try {
              await refundFreeRoundTable(ctx.user.id);
            } catch (refundError) {
              console.error("[RoundTable] failed to refund Free Round Table reservation", refundError instanceof Error ? refundError.message : "unknown error");
            }
          }
          if (briefFailure) throw error;
          throw error;
        }
      }),

    /** Interrupt a running session — pause deliberation and inject a human message */
    interrupt: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        message: z.string().min(1).max(1000),
      }))
      .mutation(async ({ ctx, input }) => {
        const { pauseFlags } = await import("./roundtable");
        const { getDb } = await import("./db");
        const { roundTableSessions } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        // Verify ownership
        const [session] = await db.select().from(roundTableSessions)
          .where(and(eq(roundTableSessions.id, input.sessionId), eq(roundTableSessions.userId, ctx.user.id)))
          .limit(1);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        if (session.status !== "running") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not running" });
        // Set pause flag with injected message
        pauseFlags.set(input.sessionId, { paused: true, injectedMessage: input.message });
        // Mark session as paused in DB
        await db.update(roundTableSessions).set({ isPaused: 1 }).where(eq(roundTableSessions.id, input.sessionId));
        return { success: true, sessionId: input.sessionId };
      }),

    /** Resume a paused session */
    resume: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { pauseFlags } = await import("./roundtable");
        const { getDb } = await import("./db");
        const { roundTableSessions } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const [session] = await db.select().from(roundTableSessions)
          .where(and(eq(roundTableSessions.id, input.sessionId), eq(roundTableSessions.userId, ctx.user.id)))
          .limit(1);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        // Resume: clear pause flag but keep injected message (will be consumed by engine)
        const current = pauseFlags.get(input.sessionId);
        pauseFlags.set(input.sessionId, { paused: false, injectedMessage: current?.injectedMessage ?? null });
        await db.update(roundTableSessions).set({ isPaused: 0 }).where(eq(roundTableSessions.id, input.sessionId));
        return { success: true };
      }),

    history: protectedProcedure.query(async ({ ctx }) => {
      const { getRoundTableHistory } = await import("./roundtable");
      return getRoundTableHistory(ctx.user.id);
    }),

    getSession: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getRoundTableSession } = await import("./roundtable");
        const result = await getRoundTableSession(input.sessionId, ctx.user.id);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        return result;
      }),

    /** Generate (or return existing) public share link for a session */
    generateShareLink: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { getDb } = await import("./db");
        const { roundTableSessions } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const [session] = await db.select().from(roundTableSessions)
          .where(and(eq(roundTableSessions.id, input.sessionId), eq(roundTableSessions.userId, ctx.user.id)))
          .limit(1);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        // Return existing share ID if already generated
        if (session.shareId) return { shareId: session.shareId };
        // Generate a new nanoid-style share token
        const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
        let shareId = "";
        for (let i = 0; i < 12; i++) shareId += chars[Math.floor(Math.random() * chars.length)];
        await db.update(roundTableSessions).set({ shareId }).where(eq(roundTableSessions.id, input.sessionId));
        return { shareId };
      }),

    /** Public read-only session view — no auth required */
    getSharedSession: publicProcedure
      .input(z.object({ shareId: z.string().min(6).max(32) }))
      .query(async ({ input }) => {
        const { getDb } = await import("./db");
        const { roundTableSessions } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const [session] = await db.select().from(roundTableSessions)
          .where(eq(roundTableSessions.shareId, input.shareId))
          .limit(1);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Shared session not found" });
        const { getRoundTableSession } = await import("./roundtable");
        // Use the session owner's userId to fetch full data
        const result = await getRoundTableSession(session.id, session.userId);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Session data not found" });
        return result;
      }),

    /** Export a session as Markdown or JSON string */
    exportSession: protectedProcedure
      .input(z.object({ sessionId: z.number(), format: z.enum(["markdown", "json"]).default("markdown") }))
      .query(async ({ ctx, input }) => {
        const { getRoundTableSession } = await import("./roundtable");
        const result = await getRoundTableSession(input.sessionId, ctx.user.id);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

        if (input.format === "json") {
          return { content: JSON.stringify(result, null, 2), filename: `round-table-${input.sessionId}.json` };
        }

        // Build Markdown export
        const lines: string[] = [];
        lines.push(`# Round Table Session #${result.sessionId}`);
        lines.push(``);
        lines.push(`**Question:** ${result.question}`);
        lines.push(`**Mode:** ${result.deliberationMode}`);
        lines.push(`**Consensus Score:** ${Math.round(result.consensusScore * 100)}%`);
        lines.push(`**Sentinels:** ${result.sentinels.map(s => `${s.emoji} ${s.name}`).join(", ")}`);
        lines.push(``);
        if (result.interruptionLog.length > 0) {
          lines.push(`## Human Interruptions`);
          result.interruptionLog.forEach((e, i) => {
            lines.push(`${i + 1}. After Round ${e.afterRound}: "${e.message}"`);
          });
          lines.push(``);
        }
        lines.push(`## Deliberation Chains`);
        const rounds = Array.from(new Set(result.reasoningChains.map(r => r.round))).sort();
        for (const round of rounds) {
          lines.push(``);
          lines.push(`### Round ${round}`);
          const chains = result.reasoningChains.filter(r => r.round === round);
          for (const r of chains) {
            lines.push(``);
            lines.push(`#### ${r.sentinelEmoji} ${r.sentinelName} (Confidence: ${Math.round(r.confidence * 100)}%)`);
            if (r.modelUsed) lines.push(`*Model: ${r.modelUsed}${r.latencyMs ? ` · ${r.latencyMs >= 1000 ? (r.latencyMs/1000).toFixed(1)+"s" : r.latencyMs+"ms"}` : ""}*`);
            lines.push(``);
            lines.push(`**Reasoning:** ${r.thinkingChain}`);
            lines.push(``);
            lines.push(`**Conclusion:** ${r.conclusion}`);
            if (r.dissent) lines.push(``);
            if (r.dissent) lines.push(`**Dissent:** ${r.dissent}`);
            if (r.concerns.length > 0) {
              lines.push(``);
              lines.push(`**Concerns:** ${r.concerns.join("; ")}`);
            }
          }
        }
        if (result.contradictions.length > 0) {
          lines.push(``);
          lines.push(`## Contradictions`);
          result.contradictions.forEach((c, i) => {
            lines.push(`${i + 1}. **${c.sentinelA} vs ${c.sentinelB}** (${c.severity}): ${c.claim}`);
          });
        }
        lines.push(``);
        lines.push(`## Final Answer`);
        lines.push(`*Delivered by ${result.finalSentinelEmoji} ${result.finalSentinelName}*`);
        if (result.routingReason) lines.push(`*Routing: ${result.routingReason}*`);
        lines.push(``);
        lines.push(result.finalAnswer);
        lines.push(``);
        lines.push(`---`);
        lines.push(`*Exported from Glow · Round Table Session #${result.sessionId}*`);

        return { content: lines.join("\n"), filename: `round-table-${input.sessionId}.md` };
      }),

    /** Update tags on a Round Table session */
    updateTags: protectedProcedure
      .input(z.object({ sessionId: z.number(), tags: z.array(z.string().max(40)).max(10) }))
      .mutation(async ({ ctx, input }) => {
        const { getDb } = await import("./db");
        const { roundTableSessions } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const [session] = await db.select({ id: roundTableSessions.id })
          .from(roundTableSessions)
          .where(and(eq(roundTableSessions.id, input.sessionId), eq(roundTableSessions.userId, ctx.user.id)))
          .limit(1);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        const cleaned = input.tags.map(t => t.trim().toLowerCase()).filter(Boolean);
        await db.update(roundTableSessions)
          .set({ sessionTags: JSON.stringify(cleaned) })
          .where(eq(roundTableSessions.id, input.sessionId));
        return { tags: cleaned };
      }),
  }),

  // ─── Gamification ─────────────────────────────────────────────────────────
  gamification: router({
    getProgress: protectedProcedure.query(async ({ ctx }) => {
      const { getGamificationProfile } = await import("./gamification");
      const profile = await getGamificationProfile(ctx.user.id);
      const { stats, level } = profile;
      return {
        level: level.level,
        levelTitle: level.title,
        levelDescription: level.description,
        xp: stats.totalXp,
        nextLevelXp: level.nextLevel?.minXp ?? stats.totalXp,
        currentLevelXp: level.minXp,
        progressPct: level.progressPct,
        streak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        stats,
      };
    }),

    getAchievements: protectedProcedure.query(async ({ ctx }) => {
      const { getGamificationProfile } = await import("./gamification");
      const profile = await getGamificationProfile(ctx.user.id);
      return profile.achievements;
    }),
  }),

  // ─────────────────────────────────────────────
  // REFERRAL SYSTEM
  // ─────────────────────────────────────────────
  referral: router({
    /** Get or create the user's unique invite link */
    getMyLink: protectedProcedure.query(async ({ ctx }) => {
      const { getOrCreateReferralCode } = await import("./referral-db");
      const { REFERRAL_XP_REFERRER, REFERRAL_XP_REFEREE } = await import("./referral-db");
      const code = await getOrCreateReferralCode(ctx.user.id);
      const baseUrl = process.env.VITE_APP_URL || "https://glowlabsplus.com";
      return {
        code,
        link: `${baseUrl}/?ref=${code}`,
        referrerXp: REFERRAL_XP_REFERRER,
        refereeXp: REFERRAL_XP_REFEREE,
      };
    }),

    /** Get referral stats for the current user */
    getStats: protectedProcedure.query(async ({ ctx }) => {
      const { getReferralStats } = await import("./referral-db");
      return getReferralStats(ctx.user.id);
    }),

    /** Claim a referral code — called after signup when a ?ref= param is detected */
    claim: protectedProcedure
      .input(z.object({ code: z.string().min(4).max(16) }))
      .mutation(async ({ ctx, input }) => {
        const { getUserByReferralCode, claimReferral } = await import("./referral-db");
        const referrer = await getUserByReferralCode(input.code);
        if (!referrer) return { success: false, reason: "invalid_code", newAchievements: [] };
        const result = await claimReferral(referrer.id, ctx.user.id, input.code.toUpperCase());
        // After a successful claim, check if the REFERRER earned any new milestone badges
        let newAchievements: import("./gamification").AchievementDef[] = [];
        if (result.success) {
          const { checkReferralAchievements } = await import("./gamification");
          newAchievements = await checkReferralAchievements(referrer.id);
        }
        return { ...result, newAchievements };
      }),

    /** Top-10 leaderboard by referral count */
    getLeaderboard: protectedProcedure.query(async ({ ctx }) => {
      const { getDb } = await import("./db");
      const { referrals, users } = await import("../drizzle/schema");
      const { eq, isNotNull, count, sum, desc } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) return { entries: [], currentUserRank: null };

      // Aggregate referrals per referrer
      const rows = await db
        .select({
          referrerId: referrals.referrerId,
          referralCount: count(referrals.id),
          totalXp: sum(referrals.xpAwarded),
          referrerName: users.name,
        })
        .from(referrals)
        .innerJoin(users, eq(users.id, referrals.referrerId))
        .where(isNotNull(referrals.claimedAt))
        .groupBy(referrals.referrerId, users.name)
        .orderBy(desc(count(referrals.id)))
        .limit(10);

      const entries = rows.map((r, i) => ({
        rank: i + 1,
        userId: r.referrerId,
        name: r.referrerName ?? "Anonymous",
        referralCount: Number(r.referralCount),
        totalXp: Number(r.totalXp ?? 0),
        isCurrentUser: r.referrerId === ctx.user.id,
      }));

      // Find current user rank if not in top 10
      const currentUserInTop = entries.find(e => e.isCurrentUser);
      let currentUserRank: { rank: number; referralCount: number; totalXp: number } | null = null;
      if (!currentUserInTop) {
        const [myStats] = await db
          .select({ referralCount: count(referrals.id), totalXp: sum(referrals.xpAwarded) })
          .from(referrals)
          .where(eq(referrals.referrerId, ctx.user.id));
        if (myStats && Number(myStats.referralCount) > 0) {
          // Count how many users have more referrals
          const [{ aboveCount }] = await db
            .select({ aboveCount: count(referrals.referrerId) })
            .from(
              db.select({ referrerId: referrals.referrerId, cnt: count(referrals.id).as("cnt") })
                .from(referrals)
                .where(isNotNull(referrals.claimedAt))
                .groupBy(referrals.referrerId)
                .as("sub")
            )
            .where(sql`cnt > ${Number(myStats.referralCount)}`);
          currentUserRank = {
            rank: Number(aboveCount) + 1,
            referralCount: Number(myStats.referralCount),
            totalXp: Number(myStats.totalXp ?? 0),
          };
        }
      }

      return { entries, currentUserRank };
    }),
  }),
  sentinelCustomisation: router({
    get: protectedProcedure
      .input(z.object({ sentinelId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getSentinelCustomisation } = await import("./db");
        return getSentinelCustomisation(ctx.user.id, input.sentinelId);
      }),
    save: protectedProcedure
      .input(z.object({
        sentinelId: z.number(),
        customTone: z.string().max(1000).optional().nullable(),
        customFocus: z.string().max(1000).optional().nullable(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Pro gate
        const tier = (ctx.user as any).subscriptionTier ?? "free";
        if (tier === "free") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Sentinel customisation is a Pro feature. Upgrade to unlock." });
        }
        const { upsertSentinelCustomisation } = await import("./db");
        await upsertSentinelCustomisation(ctx.user.id, input.sentinelId, {
          customTone: input.customTone,
          customFocus: input.customFocus,
        });
        return { success: true };
      }),
  }),
  notifications: router({
    list: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(50).optional() }).optional())
      .query(async ({ ctx, input }) => {
        const { getNotifications } = await import("./db");
        return getNotifications(ctx.user.id, input?.limit ?? 30);
      }),
    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const { getUnreadNotificationCount } = await import("./db");
      const count = await getUnreadNotificationCount(ctx.user.id);
      return { count };
    }),
    markRead: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { markNotificationRead } = await import("./db");
        await markNotificationRead(input.id, ctx.user.id);
        return { success: true };
      }),
    markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
      const { markAllNotificationsRead } = await import("./db");
      await markAllNotificationsRead(ctx.user.id);
      return { success: true };
    }),
  }),

  agents: router({
    // Analyse agent code: detect framework, validate structure, identify issues
    analyzeCode: protectedProcedure
      .input(z.object({
        code: z.string().min(1).max(50000),
        language: z.enum(["python", "javascript", "typescript"]),
      }))
      .mutation(async ({ input }) => {
        const { invokeLLM } = await import("./_core/llm");
        const systemPrompt = `You are an expert AI agent code reviewer. When given agent code, you must respond with a JSON object (no markdown, no code blocks, raw JSON only) with this exact structure:
{
  "framework": "crewai|openai-agents|langchain|autogen|n8n|custom|unknown",
  "language": "python|javascript|typescript",
  "summary": "One sentence describing what this agent does",
  "issues": [{"severity": "error|warning|info", "line": null, "message": "description"}],
  "dependencies": ["list", "of", "required", "packages"],
  "setupSteps": ["Step 1: ...", "Step 2: ..."],
  "dryRunOutput": "Simulated console output showing what would happen if this code ran successfully with mock data",
  "isRunnable": true,
  "suggestions": ["Improvement suggestion 1", "Improvement suggestion 2"]
}`;
        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Analyze this ${input.language} agent code:\n\n${input.code}` },
          ],
        });
        const rawContent = response.choices[0]?.message?.content ?? "{}";
        const raw = typeof rawContent === "string" ? rawContent : "{}";
        try {
          // Strip markdown code blocks if present
          const cleaned = raw.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();
          return JSON.parse(cleaned);
        } catch {
          return {
            framework: "unknown",
            language: input.language,
            summary: "Could not parse analysis",
            issues: [{ severity: "error", line: null, message: "Analysis failed — please try again" }],
            dependencies: [],
            setupSteps: [],
            dryRunOutput: raw,
            isRunnable: false,
            suggestions: [],
          };
        }
      }),

    // Get supported languages list
    getSupportedLanguages: publicProcedure.query(() => {
      return [
        { id: "python", label: "Python 3", extension: "py", placeholder: "# Paste your CrewAI, LangChain, or OpenAI Agents SDK code here" },
        { id: "javascript", label: "JavaScript", extension: "js", placeholder: "// Paste your Node.js agent code here" },
        { id: "typescript", label: "TypeScript", extension: "ts", placeholder: "// Paste your TypeScript agent code here" },
      ];
    }),

    // Execute code in a real E2B sandbox
    executeCode: protectedProcedure
      .input(z.object({
        code: z.string().min(1).max(50000),
        language: z.enum(["python", "javascript", "typescript"]),
      }))
      .mutation(async ({ ctx, input }) => {
        const { ENV } = await import("./_core/env");
        if (!ENV.e2bApiKey) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "E2B API key not configured" });
        }
        // @ts-ignore - E2B package uses non-standard module format
        const { Sandbox } = await import("@e2b/code-interpreter");
        let sandbox: any = null;
        try {
          sandbox = await Sandbox.create({ apiKey: ENV.e2bApiKey, timeoutMs: 30000 });
          const codeToRun = input.language === "typescript"
            ? input.code.replace(/:\s*[A-Za-z<>\[\]|&]+/g, "")
            : input.code;
          const lang = input.language === "python" ? "python" : "js";
          const result = await sandbox.runCode(codeToRun, { language: lang, timeoutMs: 25000 });
          const stdout = result.logs?.stdout?.join("") ?? "";
          const stderr = result.logs?.stderr?.join("") ?? "";
          const outputs = (result.results ?? []).map((r: any) => {
            if (r.text) return r.text;
            if (r.html) return "[HTML output]";
            if (r.png) return "[Image output]";
            return "";
          }).filter(Boolean).join("\n");
          return {
            success: !result.error,
            stdout: stdout + (outputs ? "\n" + outputs : ""),
            stderr,
            error: result.error ? String(result.error) : null,
            executionTime: null,
          };
        } catch (err: any) {
          if (err?.code === "PRECONDITION_FAILED") throw err;
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: err?.message ?? "Code execution failed",
          });
        } finally {
          if (sandbox) { try { await sandbox.kill(); } catch (_) {} }
        }
      }),
  }),


  // ─── Agent Builder Session (Feature 2) ──────────────────────────────────────
  agentBuilder: router({
    getSession: protectedProcedure
      .input(z.object({ sentinelId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getAgentBuilderSession } = await import("./db");
        return getAgentBuilderSession(ctx.user.id, input.sentinelId);
      }),
    saveSession: protectedProcedure
      .input(z.object({
        sentinelId: z.number(),
        framework: z.string().optional(),
        goal: z.string().optional(),
        lastCode: z.string().optional(),
        lastError: z.string().optional(),
        stepReached: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { upsertAgentBuilderSession } = await import("./db");
        const { sentinelId, ...data } = input;
        await upsertAgentBuilderSession(ctx.user.id, sentinelId, data);
        return { success: true };
      }),
    clearSession: protectedProcedure
      .input(z.object({ sentinelId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { clearAgentBuilderSession } = await import("./db");
        await clearAgentBuilderSession(ctx.user.id, input.sentinelId);
        return { success: true };
      }),
  }),

   // ─── Agent Builder Progress (Feature 4) ─────────────────────────────────────
  agentProgress: router({
    getProgress: protectedProcedure.query(async ({ ctx }) => {
      const { getAgentProgress } = await import("./db");
      return getAgentProgress(ctx.user.id);
    }),
    increment: protectedProcedure
      .input(z.object({ metric: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const { incrementAgentProgress } = await import("./db");
        const newValue = await incrementAgentProgress(ctx.user.id, input.metric);
        return { success: true, newValue };
      }),
  }),

  // ─── Agent Blueprints ────────────────────────────────────────────────────────
  blueprints: router({
    /** Create a new shareable blueprint from code */
    create: protectedProcedure
      .input(z.object({
        title:       z.string().min(1).max(255),
        description: z.string().max(2000).optional(),
        code:        z.string().min(1),
        language:    z.string().default("python"),
        framework:   z.string().default("custom"),
        sentinelId:  z.number().optional(),
        isPublic:    z.boolean().default(true),
      }))
      .mutation(async ({ ctx, input }) => {
        const { createBlueprint } = await import("./db");
        const blueprint = await createBlueprint(ctx.user.id, input);
        const baseUrl = process.env.VITE_APP_URL || "https://glowlabsplus.com";
        return {
          id:         blueprint.id,
          shareToken: blueprint.shareToken,
          shareUrl:   `${baseUrl}/blueprint/${blueprint.shareToken}`,
        };
      }),

    /** List the current user's blueprints */
    list: protectedProcedure.query(async ({ ctx }) => {
      const { listUserBlueprints } = await import("./db");
      return listUserBlueprints(ctx.user.id);
    }),

    /** Toggle public/private on a blueprint */
    toggleVisibility: protectedProcedure
      .input(z.object({ id: z.number(), isPublic: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        const { toggleBlueprintVisibility } = await import("./db");
        return toggleBlueprintVisibility(ctx.user.id, input.id, input.isPublic);
      }),

    /** Delete a blueprint (owner only) */
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { deleteBlueprint } = await import("./db");
        return deleteBlueprint(ctx.user.id, input.id);
      }),

    /** Public — fetch a blueprint by share token (no auth required) */
    getByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const { getBlueprintByToken } = await import("./db");
        const bp = await getBlueprintByToken(input.token);
        if (!bp) throw new TRPCError({ code: "NOT_FOUND", message: "Blueprint not found" });
        return bp;
      }),

    /** Public — list all public blueprints for the marketplace */
    listPublic: publicProcedure
      .input(z.object({
        search:   z.string().optional(),
        language: z.string().optional(),
        limit:    z.number().min(1).max(100).default(24),
        offset:   z.number().min(0).default(0),
      }))
      .query(async ({ input }) => {
        const { listPublicBlueprints } = await import("./db");
        return listPublicBlueprints(input);
      }),
    /** Save an orchestration pipeline to a blueprint */
    saveOrchestration: protectedProcedure
      .input(z.object({
        blueprintId: z.number(),
        subAgentTokens: z.array(z.string()),
      }))
      .mutation(async ({ ctx, input }) => {
        const { saveOrchestration } = await import("./db");
        return saveOrchestration(ctx.user.id, input.blueprintId, input.subAgentTokens);
      }),
    /** Get the orchestration pipeline for a blueprint */
    getOrchestration: protectedProcedure
      .input(z.object({ blueprintId: z.number() }))
      .query(async ({ input }) => {
        const { getOrchestration } = await import("./db");
        return getOrchestration(input.blueprintId);
      }),
    /** Resolve orchestration pipeline — fetch sub-agent blueprints by tokens */
    resolveOrchestration: publicProcedure
      .input(z.object({ tokens: z.array(z.string()) }))
      .query(async ({ input }) => {
        const { getOrchestrationBlueprints } = await import("./db");
        return getOrchestrationBlueprints(input.tokens);
      }),

  }),

  // ─── Admin Analytics ─────────────────────────────────────────────────────────
  admin: router({
    usageReport: usageAdminProcedure.query(() => getAdminUsageReport()),
    /** Platform-wide analytics — admin role required */
    platformStats: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      }
      const { getDb } = await import("./db");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { users, conversations, messages, sentinelMemory } = await import("../drizzle/schema");
      const { count, sql: sqlExpr } = await import("drizzle-orm");

      const [totalUsers] = await db.select({ count: count() }).from(users);
      const [totalConversations] = await db.select({ count: count() }).from(conversations);
      const [totalMessages] = await db.select({ count: count() }).from(messages);
      const [totalMemories] = await db.select({ count: count() }).from(sentinelMemory);

      // Users by tier
      const tierBreakdown = await db
        .select({ tier: users.subscriptionTier, count: count() })
        .from(users)
        .groupBy(users.subscriptionTier);

      // Messages in last 7 days
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const [recentMessages] = await db
        .select({ count: count() })
        .from(messages)
        .where(sqlExpr`${messages.createdAt} >= ${sevenDaysAgo.getTime()}`);

      return {
        totalUsers: totalUsers.count,
        totalConversations: totalConversations.count,
        totalMessages: totalMessages.count,
        totalMemories: totalMemories.count,
        recentMessages7d: recentMessages.count,
        tierBreakdown,
      };
    }),
    /** Onboarding funnel analytics — shows step distribution and completion rate */
    onboardingFunnel: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      }
      const { getDb } = await import("./db");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { users } = await import("../drizzle/schema");
      const { count, sql: sqlExpr } = await import("drizzle-orm");
      // Count users at each onboarding step (0 = never started, 1-5 = in progress, 6 = completed)
      const stepDistribution = await db
        .select({ step: users.onboardingStep, count: count() })
        .from(users)
        .groupBy(users.onboardingStep);
      const [totalUsers] = await db.select({ count: count() }).from(users);
      const [completed] = await db
        .select({ count: count() })
        .from(users)
        .where(sqlExpr`${users.onboardingCompleted} = 1`);
      const [started] = await db
        .select({ count: count() })
        .from(users)
        .where(sqlExpr`${users.onboardingStep} > 0`);
      const completionRate = totalUsers.count > 0
        ? Math.round((completed.count / totalUsers.count) * 100)
        : 0;
      const startRate = totalUsers.count > 0
        ? Math.round((started.count / totalUsers.count) * 100)
        : 0;
      return {
        totalUsers: totalUsers.count,
        completedOnboarding: completed.count,
        startedOnboarding: started.count,
        completionRate,
        startRate,
        stepDistribution: stepDistribution.map(r => ({ step: r.step ?? 0, count: r.count })),
      };
    }),
  }),
  // Waitlist management
  waitlist: router({
    join: publicProcedure
      .input(z.object({ email: z.string().email() }))
      .mutation(async ({ input }) => {
        const { getDb } = await import("./db");
        const { waitlistEmails } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
        const existing = await db.select().from(waitlistEmails).where(eq(waitlistEmails.email, input.email)).limit(1);
        if (existing.length === 0) {
          await db.insert(waitlistEmails).values({ email: input.email });
          // Send welcome email — fire-and-forget, don't block signup on email failure
          try {
            const { sendWelcomeEmail } = await import("./email-digest");
            await sendWelcomeEmail(input.email);
          } catch (err) {
            console.error("[Waitlist] Welcome email failed:", err);
          }
        }
        return { success: true, alreadyJoined: existing.length > 0 };
      }),
    list: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const { getDb } = await import("./db");
      const { waitlistEmails } = await import("../drizzle/schema");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      return db.select().from(waitlistEmails).orderBy(waitlistEmails.createdAt);
    }),
  }),

  // Sentinel Store
  store: storeRouter,

  // Customer Support Bot
  support: router({
    chat: publicProcedure
      .input(z.object({
        // SECURITY: Limit array length and per-message content to prevent LLM abuse
        messages: z.array(z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string().max(2000),
        })).max(20),
      }))
      .mutation(async ({ input }) => {
        const { invokeLLM } = await import("./_core/llm");
        const systemPrompt = `You are Glow's friendly and knowledgeable customer support assistant. Your name is Glow Support.

Glow is an AI platform where users command a team of specialized AI Sentinels — each with a distinct personality and expertise — that think differently, debate perspectives, and deliver insights no single AI can match.

Key facts about Glow:
- FREE plan: Access to all 6 built-in Sentinels, limited conversations per month
- PRO plan ($19/month): Unlimited conversations, 1 Custom Sentinel included, Round Table debates, voice mode
- CREATOR plan ($49/month): Everything in Pro + unlimited Custom Sentinels, Sentinel Store publishing, API access
- The 6 built-in Sentinels are: Aetheris.Flow (transformation), Lunaris.Vault (deep analysis), Mischief.EXE (creative chaos), Nyx (rapid evolution), Rift.EXE (dimensional bridge), and Vixen's Den (strategic cunning)
- Round Table: Multiple Sentinels debate a topic simultaneously to give multi-perspective insights
- Custom Sentinels: Users can build their own AI persona with a custom name, personality, and expertise
- Sentinel Store: Studio users can publish their custom Sentinels for others to discover and subscribe to
- Voice mode: Speak to your Sentinels and hear responses
- Memory: Sentinels remember context across conversations

Be warm, concise, and helpful. If you cannot answer a question or the user needs human help, let them know they can escalate to the Glow team using the escalate button. Keep responses under 150 words unless a detailed explanation is genuinely needed. Do not make up features or pricing that are not listed above.`;

        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            ...input.messages,
          ],
        });

        const reply = response.choices?.[0]?.message?.content ?? "I'm sorry, I couldn't process that. Please try again.";
        return { reply: typeof reply === "string" ? reply : JSON.stringify(reply) };
      }),

    escalate: publicProcedure
      .input(z.object({
        // SECURITY: Cap transcript and question size to prevent notification spam
        transcript: z.string().max(10000),
        userEmail: z.string().email().optional(),
        question: z.string().max(1000),
      }))
      .mutation(async ({ input }) => {
        const { notifyOwner } = await import("./_core/notification");
        const content = `A visitor needs human support.\n\nQuestion: ${input.question}${input.userEmail ? `\nEmail: ${input.userEmail}` : ""}\n\nChat transcript:\n${input.transcript}`;
        await notifyOwner({ title: "\u{1F198} Support Escalation", content });
        return { success: true };
      }),
  }),
});
export type AppRouter = typeof appRouter;
