import { publicProcedure, protectedProcedure, router, TRPCError } from "../_core/trpc";
import { z } from "zod";

export const storeRouter = router({
  /** Public: list approved store listings with optional filters */
  list: publicProcedure
    .input(z.object({
      category: z.string().optional(),
      search: z.string().optional(),
      sort: z.enum(["popular", "newest", "rating"]).optional().default("popular"),
      page: z.number().optional().default(1),
      limit: z.number().optional().default(20),
    }))
    .query(async ({ input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreListings, customSentinels, users } = await import("../../drizzle/schema");
      const { eq, and, like, desc, or } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) return { listings: [], featured: [] };

      const conditions: any[] = [eq(sentinelStoreListings.status, "approved")];
      if (input.category && input.category !== "all") {
        conditions.push(eq(sentinelStoreListings.category, input.category));
      }
      if (input.search) {
        conditions.push(
          or(
            like(sentinelStoreListings.displayName, `%${input.search}%`),
            like(sentinelStoreListings.tagline, `%${input.search}%`)
          )
        );
      }

      const orderBy = input.sort === "newest"
        ? desc(sentinelStoreListings.createdAt)
        : input.sort === "rating"
        ? desc(sentinelStoreListings.avgRating)
        : desc(sentinelStoreListings.subscriberCount);

      const offset = (input.page - 1) * input.limit;

      const listings = await db
        .select({
          id: sentinelStoreListings.id,
          displayName: sentinelStoreListings.displayName,
          tagline: sentinelStoreListings.tagline,
          category: sentinelStoreListings.category,
          tags: sentinelStoreListings.tags,
          pricingType: sentinelStoreListings.pricingType,
          priceCents: sentinelStoreListings.priceCents,
          isFeatured: sentinelStoreListings.isFeatured,
          subscriberCount: sentinelStoreListings.subscriberCount,
          avgRating: sentinelStoreListings.avgRating,
          reviewCount: sentinelStoreListings.reviewCount,
          createdAt: sentinelStoreListings.createdAt,
          primaryColor: customSentinels.primaryColor,
          symbolEmoji: customSentinels.symbolEmoji,
          avatarUrl: customSentinels.avatarUrl,
          creatorName: users.name,
          creatorId: sentinelStoreListings.creatorId,
        })
        .from(sentinelStoreListings)
        .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
        .leftJoin(users, eq(sentinelStoreListings.creatorId, users.id))
        .where(and(...conditions))
        .orderBy(orderBy)
        .limit(input.limit)
        .offset(offset);

      const featured = await db
        .select({
          id: sentinelStoreListings.id,
          displayName: sentinelStoreListings.displayName,
          tagline: sentinelStoreListings.tagline,
          category: sentinelStoreListings.category,
          subscriberCount: sentinelStoreListings.subscriberCount,
          avgRating: sentinelStoreListings.avgRating,
          primaryColor: customSentinels.primaryColor,
          symbolEmoji: customSentinels.symbolEmoji,
          avatarUrl: customSentinels.avatarUrl,
          creatorName: users.name,
        })
        .from(sentinelStoreListings)
        .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
        .leftJoin(users, eq(sentinelStoreListings.creatorId, users.id))
        .where(and(eq(sentinelStoreListings.status, "approved"), eq(sentinelStoreListings.isFeatured, true)))
        .limit(6);

      return { listings, featured };
    }),

  /** Public: get a single listing by ID with reviews */
  get: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreListings, sentinelStoreReviews, customSentinels, users } = await import("../../drizzle/schema");
      const { eq, and, desc } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      const [listing] = await db
        .select({
          id: sentinelStoreListings.id,
          displayName: sentinelStoreListings.displayName,
          tagline: sentinelStoreListings.tagline,
          description: sentinelStoreListings.description,
          category: sentinelStoreListings.category,
          tags: sentinelStoreListings.tags,
          pricingType: sentinelStoreListings.pricingType,
          priceCents: sentinelStoreListings.priceCents,
          isFeatured: sentinelStoreListings.isFeatured,
          subscriberCount: sentinelStoreListings.subscriberCount,
          avgRating: sentinelStoreListings.avgRating,
          reviewCount: sentinelStoreListings.reviewCount,
          totalMessages: sentinelStoreListings.totalMessages,
          createdAt: sentinelStoreListings.createdAt,
          customSentinelId: sentinelStoreListings.customSentinelId,
          creatorId: sentinelStoreListings.creatorId,
          primaryColor: customSentinels.primaryColor,
          symbolEmoji: customSentinels.symbolEmoji,
          avatarUrl: customSentinels.avatarUrl,
          personalityTraits: customSentinels.personalityTraits,
          primaryFunction: customSentinels.primaryFunction,
          specializationDomains: customSentinels.specializationDomains,
          archetype: customSentinels.archetype,
          creatorName: users.name,
        })
        .from(sentinelStoreListings)
        .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
        .leftJoin(users, eq(sentinelStoreListings.creatorId, users.id))
        .where(and(eq(sentinelStoreListings.id, input.id), eq(sentinelStoreListings.status, "approved")))
        .limit(1);

      if (!listing) throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found" });

      const reviews = await db
        .select()
        .from(sentinelStoreReviews)
        .where(eq(sentinelStoreReviews.listingId, input.id))
        .orderBy(desc(sentinelStoreReviews.createdAt))
        .limit(20);

      return { listing, reviews };
    }),

  /** Protected: publish a custom Sentinel to the store (Creator tier only) */
  publish: protectedProcedure
    .input(z.object({
      customSentinelId: z.number(),
      displayName: z.string().min(2).max(100),
      tagline: z.string().min(5).max(255),
      description: z.string().min(20),
      category: z.enum(["productivity", "creative", "wellness", "finance", "education", "other"]),
      tags: z.array(z.string()).max(8).optional(),
      pricingType: z.enum(["free", "paid"]).default("free"),
      priceCents: z.number().min(0).max(9999).default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreListings, customSentinels } = await import("../../drizzle/schema");
      const { eq, and } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      const { getUserTier } = await import("../products");
      const tier = getUserTier(ctx.user);
      if (tier !== "creator") throw new TRPCError({ code: "FORBIDDEN", message: "Creator subscription required to publish Sentinels to the Store" });

      const [sentinel] = await db.select().from(customSentinels)
        .where(and(eq(customSentinels.id, input.customSentinelId), eq(customSentinels.userId, ctx.user.id)))
        .limit(1);
      if (!sentinel) throw new TRPCError({ code: "NOT_FOUND", message: "Custom Sentinel not found" });

      const [existing] = await db.select().from(sentinelStoreListings)
        .where(and(eq(sentinelStoreListings.customSentinelId, input.customSentinelId), eq(sentinelStoreListings.creatorId, ctx.user.id)))
        .limit(1);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "This Sentinel is already published to the Store" });

      await db.insert(sentinelStoreListings).values({
        customSentinelId: input.customSentinelId,
        creatorId: ctx.user.id,
        displayName: input.displayName,
        tagline: input.tagline,
        description: input.description,
        category: input.category,
        tags: input.tags ? JSON.stringify(input.tags) : null,
        pricingType: input.pricingType,
        priceCents: input.priceCents,
        status: "pending",
      });

      return { success: true };
    }),

  /** Protected: subscribe to a store listing */
  subscribe: protectedProcedure
    .input(z.object({ listingId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreListings, sentinelStoreSubscriptions } = await import("../../drizzle/schema");
      const { eq, and, sql: sqlFn } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      const [listing] = await db.select().from(sentinelStoreListings)
        .where(and(eq(sentinelStoreListings.id, input.listingId), eq(sentinelStoreListings.status, "approved")))
        .limit(1);
      if (!listing) throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found" });

      const [existingSub] = await db.select().from(sentinelStoreSubscriptions)
        .where(and(
          eq(sentinelStoreSubscriptions.userId, ctx.user.id),
          eq(sentinelStoreSubscriptions.listingId, input.listingId),
          eq(sentinelStoreSubscriptions.status, "active")
        ))
        .limit(1);
      if (existingSub) throw new TRPCError({ code: "CONFLICT", message: "Already subscribed" });

      await db.insert(sentinelStoreSubscriptions).values({
        userId: ctx.user.id,
        listingId: input.listingId,
        status: "active",
      });

      await db.update(sentinelStoreListings)
        .set({ subscriberCount: sqlFn`${sentinelStoreListings.subscriberCount} + 1` })
        .where(eq(sentinelStoreListings.id, input.listingId));

      return { success: true };
    }),

  /** Protected: unsubscribe from a store listing */
  unsubscribe: protectedProcedure
    .input(z.object({ listingId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreListings, sentinelStoreSubscriptions } = await import("../../drizzle/schema");
      const { eq, and, sql: sqlFn } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      await db.update(sentinelStoreSubscriptions)
        .set({ status: "cancelled", cancelledAt: new Date() })
        .where(and(
          eq(sentinelStoreSubscriptions.userId, ctx.user.id),
          eq(sentinelStoreSubscriptions.listingId, input.listingId)
        ));

      await db.update(sentinelStoreListings)
        .set({ subscriberCount: sqlFn`GREATEST(${sentinelStoreListings.subscriberCount} - 1, 0)` })
        .where(eq(sentinelStoreListings.id, input.listingId));

      return { success: true };
    }),

  /** Protected: check subscription status */
  isSubscribed: protectedProcedure
    .input(z.object({ listingId: z.number() }))
    .query(async ({ ctx, input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreSubscriptions } = await import("../../drizzle/schema");
      const { eq, and } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) return { subscribed: false };

      const [sub] = await db.select().from(sentinelStoreSubscriptions)
        .where(and(
          eq(sentinelStoreSubscriptions.userId, ctx.user.id),
          eq(sentinelStoreSubscriptions.listingId, input.listingId),
          eq(sentinelStoreSubscriptions.status, "active")
        ))
        .limit(1);
      return { subscribed: !!sub };
    }),

  /** Protected: submit a review */
  review: protectedProcedure
    .input(z.object({
      listingId: z.number(),
      rating: z.number().min(1).max(5),
      reviewText: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { getDb } = await import("../db");
      const { sentinelStoreReviews, sentinelStoreListings, sentinelStoreSubscriptions } = await import("../../drizzle/schema");
      const { eq, and, avg, count } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      const [sub] = await db.select().from(sentinelStoreSubscriptions)
        .where(and(
          eq(sentinelStoreSubscriptions.userId, ctx.user.id),
          eq(sentinelStoreSubscriptions.listingId, input.listingId),
          eq(sentinelStoreSubscriptions.status, "active")
        ))
        .limit(1);
      if (!sub) throw new TRPCError({ code: "FORBIDDEN", message: "Must be subscribed to leave a review" });

      const [existingReview] = await db.select().from(sentinelStoreReviews)
        .where(and(eq(sentinelStoreReviews.userId, ctx.user.id), eq(sentinelStoreReviews.listingId, input.listingId)))
        .limit(1);

      if (existingReview) {
        await db.update(sentinelStoreReviews)
          .set({ rating: input.rating, reviewText: input.reviewText ?? null })
          .where(eq(sentinelStoreReviews.id, existingReview.id));
      } else {
        await db.insert(sentinelStoreReviews).values({
          listingId: input.listingId,
          userId: ctx.user.id,
          userName: ctx.user.name ?? "Anonymous",
          rating: input.rating,
          reviewText: input.reviewText ?? null,
        });
      }

      const [stats] = await db
        .select({ avgRating: avg(sentinelStoreReviews.rating), reviewCount: count() })
        .from(sentinelStoreReviews)
        .where(eq(sentinelStoreReviews.listingId, input.listingId));

      await db.update(sentinelStoreListings)
        .set({
          avgRating: stats.avgRating ? Number(stats.avgRating).toFixed(1) : "0",
          reviewCount: stats.reviewCount,
        })
        .where(eq(sentinelStoreListings.id, input.listingId));

      return { success: true };
    }),

  /** Protected: get current user's subscriptions */
  mySubscriptions: protectedProcedure.query(async ({ ctx }) => {
    const { getDb } = await import("../db");
    const { sentinelStoreSubscriptions, sentinelStoreListings, customSentinels } = await import("../../drizzle/schema");
    const { eq, and } = await import("drizzle-orm");
    const db = await getDb();
    if (!db) return [];

    return db
      .select({
        subscriptionId: sentinelStoreSubscriptions.id,
        listingId: sentinelStoreListings.id,
        displayName: sentinelStoreListings.displayName,
        tagline: sentinelStoreListings.tagline,
        category: sentinelStoreListings.category,
        primaryColor: customSentinels.primaryColor,
        symbolEmoji: customSentinels.symbolEmoji,
        avatarUrl: customSentinels.avatarUrl,
        customSentinelId: sentinelStoreListings.customSentinelId,
        subscribedAt: sentinelStoreSubscriptions.createdAt,
      })
      .from(sentinelStoreSubscriptions)
      .leftJoin(sentinelStoreListings, eq(sentinelStoreSubscriptions.listingId, sentinelStoreListings.id))
      .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
      .where(and(
        eq(sentinelStoreSubscriptions.userId, ctx.user.id),
        eq(sentinelStoreSubscriptions.status, "active")
      ));
  }),

  /** Creator: get their published listings */
  myListings: protectedProcedure.query(async ({ ctx }) => {
    const { getDb } = await import("../db");
    const { sentinelStoreListings, customSentinels } = await import("../../drizzle/schema");
    const { eq } = await import("drizzle-orm");
    const db = await getDb();
    if (!db) return [];

    return db
      .select({
        id: sentinelStoreListings.id,
        displayName: sentinelStoreListings.displayName,
        tagline: sentinelStoreListings.tagline,
        status: sentinelStoreListings.status,
        reviewNote: sentinelStoreListings.reviewNote,
        subscriberCount: sentinelStoreListings.subscriberCount,
        avgRating: sentinelStoreListings.avgRating,
        reviewCount: sentinelStoreListings.reviewCount,
        totalMessages: sentinelStoreListings.totalMessages,
        pricingType: sentinelStoreListings.pricingType,
        priceCents: sentinelStoreListings.priceCents,
        isFeatured: sentinelStoreListings.isFeatured,
        createdAt: sentinelStoreListings.createdAt,
        primaryColor: customSentinels.primaryColor,
        symbolEmoji: customSentinels.symbolEmoji,
        avatarUrl: customSentinels.avatarUrl,
      })
      .from(sentinelStoreListings)
      .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
      .where(eq(sentinelStoreListings.creatorId, ctx.user.id));
  }),

  /** Admin: list all listings by status */
  adminList: protectedProcedure
    .input(z.object({ status: z.string().optional().default("pending") }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const { getDb } = await import("../db");
      const { sentinelStoreListings, customSentinels, users } = await import("../../drizzle/schema");
      const { eq, desc } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) return [];

      return db
        .select({
          id: sentinelStoreListings.id,
          displayName: sentinelStoreListings.displayName,
          tagline: sentinelStoreListings.tagline,
          description: sentinelStoreListings.description,
          category: sentinelStoreListings.category,
          status: sentinelStoreListings.status,
          reviewNote: sentinelStoreListings.reviewNote,
          isFeatured: sentinelStoreListings.isFeatured,
          subscriberCount: sentinelStoreListings.subscriberCount,
          createdAt: sentinelStoreListings.createdAt,
          primaryColor: customSentinels.primaryColor,
          symbolEmoji: customSentinels.symbolEmoji,
          avatarUrl: customSentinels.avatarUrl,
          creatorName: users.name,
          creatorId: sentinelStoreListings.creatorId,
        })
        .from(sentinelStoreListings)
        .leftJoin(customSentinels, eq(sentinelStoreListings.customSentinelId, customSentinels.id))
        .leftJoin(users, eq(sentinelStoreListings.creatorId, users.id))
        .where(eq(sentinelStoreListings.status, input.status))
        .orderBy(desc(sentinelStoreListings.createdAt));
    }),

  /** Admin: approve or reject a listing */
  adminReview: protectedProcedure
    .input(z.object({
      listingId: z.number(),
      action: z.enum(["approve", "reject", "suspend"]),
      reviewNote: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const { getDb } = await import("../db");
      const { sentinelStoreListings } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      const statusMap = { approve: "approved", reject: "rejected", suspend: "suspended" } as const;
      await db.update(sentinelStoreListings)
        .set({ status: statusMap[input.action], reviewNote: input.reviewNote ?? null })
        .where(eq(sentinelStoreListings.id, input.listingId));

      return { success: true };
    }),

  /** Admin: toggle featured status */
  adminFeature: protectedProcedure
    .input(z.object({ listingId: z.number(), featured: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const { getDb } = await import("../db");
      const { sentinelStoreListings } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      await db.update(sentinelStoreListings)
        .set({ isFeatured: input.featured })
        .where(eq(sentinelStoreListings.id, input.listingId));

      return { success: true };
    }),
});
