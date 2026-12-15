export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  usageAdminUserId: process.env.USAGE_ADMIN_USER_ID ?? "",
  roundTableInputCostPer1M: Number(process.env.ROUND_TABLE_INPUT_COST_PER_1M ?? "0.5") || 0,
  roundTableOutputCostPer1M: Number(process.env.ROUND_TABLE_OUTPUT_COST_PER_1M ?? "1.5") || 0,
  e2bApiKey: process.env.E2B_API_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  /** Emergency kill switch: when true, no in-app nudge is selected or returned. */
  nudgesDisabled: /^(1|true|yes|on)$/i.test(process.env.NUDGES_DISABLED ?? ""),
};
