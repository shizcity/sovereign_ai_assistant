import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { ENV } from "./env";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Log errors for debugging
    if (error.code === 'INTERNAL_SERVER_ERROR') {
      console.error('[tRPC Error]', {
        code: error.code,
        message: error.message,
        cause: error.cause,
        stack: error.stack,
      });
    }
    
    // Always return JSON-formatted errors
    return {
      ...shape,
      data: {
        ...shape.data,
        // Include error details in development
        ...(process.env.NODE_ENV === 'development' && {
          stack: error.stack,
          cause: error.cause,
        }),
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export { TRPCError };

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

export const usageAdminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    const configuredId = ENV.usageAdminUserId.trim();
    const configuredMatch = configuredId.length > 0 && String(ctx.user?.id) === configuredId;
    const roleMatch = ctx.user?.role === "admin";

    if (!ctx.user || (!configuredMatch && !roleMatch)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
