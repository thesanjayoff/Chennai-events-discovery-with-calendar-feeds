import { describe, it, expect, vi, beforeEach } from "vitest";

// next/headers' cookies() only works inside a real Next.js request scope.
// For a unit test we stand in with a minimal in-memory cookie jar backing
// the same get/set/delete surface our auth module uses.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name)! } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value),
    delete: (name: string) => cookieJar.delete(name),
  }),
}));

const { requestOtp, verifyOtp, getSession, signOut } = await import("@/lib/auth");
const { db } = await import("@/lib/db");

beforeEach(() => {
  cookieJar.clear();
});

describe("OTP authentication", () => {
  it("issues a code and accepts the correct one, creating a session", async () => {
    const { devCode } = await requestOtp("organizer@example.org");
    expect(devCode).toBeTruthy();
    const result = await verifyOtp("organizer@example.org", devCode!);
    expect("error" in result).toBe(false);

    const session = await getSession();
    expect(session?.identifier).toBe("organizer@example.org");
    expect(session?.role).toBe("user");
  });

  it("rejects an incorrect code", async () => {
    await requestOtp("someone@example.org");
    const result = await verifyOtp("someone@example.org", "000000");
    expect("error" in result).toBe(true);
    const session = await getSession();
    expect(session).toBeNull();
  });

  it("rejects a code for an identifier that never requested one", async () => {
    const result = await verifyOtp("nobody@example.org", "123456");
    expect("error" in result).toBe(true);
  });

  it("rejects reusing a code a second time", async () => {
    const { devCode } = await requestOtp("reuse@example.org");
    await verifyOtp("reuse@example.org", devCode!);
    cookieJar.clear(); // simulate a fresh browser without the resulting session
    const second = await verifyOtp("reuse@example.org", devCode!);
    expect("error" in second).toBe(true);
  });

  it("locks out after too many wrong attempts, even with the right code", async () => {
    const { devCode } = await requestOtp("lockout@example.org");
    for (let i = 0; i < 5; i++) await verifyOtp("lockout@example.org", "000000");
    const attempt = await verifyOtp("lockout@example.org", devCode!);
    expect("error" in attempt).toBe(true);
    if ("error" in attempt) expect(attempt.error).toMatch(/too many attempts/i);
  });

  it("signs out by clearing the session cookie", async () => {
    const { devCode } = await requestOtp("logout-test@example.org");
    await verifyOtp("logout-test@example.org", devCode!);
    expect(await getSession()).not.toBeNull();
    await signOut();
    expect(await getSession()).toBeNull();
  });

  it("grants elevated roles only to the user row's own role, never from client input", async () => {
    // Seed an admin user directly (as the seed script does), then confirm
    // the OTP flow surfaces that role rather than defaulting everyone to 'user'.
    const { newId, nowIso } = await import("@/lib/db");
    db.prepare(`INSERT INTO users (id, email, role, created_at) VALUES (?, 'admin@example.org', 'admin', ?)`).run(newId("user"), nowIso());
    const { devCode } = await requestOtp("admin@example.org");
    await verifyOtp("admin@example.org", devCode!);
    const session = await getSession();
    expect(session?.role).toBe("admin");
  });
});
