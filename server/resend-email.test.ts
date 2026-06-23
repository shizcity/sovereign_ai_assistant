import { describe, it, expect } from "vitest";

describe("Resend email configuration", () => {
  it("RESEND_API_KEY is set in environment", () => {
    const key = process.env.RESEND_API_KEY;
    expect(key, "RESEND_API_KEY must be set").toBeTruthy();
    expect(key!.length, "RESEND_API_KEY must be non-empty").toBeGreaterThan(0);
  });

  it("sendEmail helper initialises without throwing", async () => {
    const { sendEmail } = await import("./resend-email");
    expect(typeof sendEmail).toBe("function");
  });
});
