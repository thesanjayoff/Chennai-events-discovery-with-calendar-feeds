import { describe, it, expect } from "vitest";
import { rateLimit, clientIp } from "@/lib/rate-limit";

describe("rate limiter", () => {
  it("allows requests up to the limit, then blocks", () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 60_000).allowed).toBe(true);
    }
    expect(rateLimit(key, 3, 60_000).allowed).toBe(false);
  });

  it("tracks separate keys independently", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    for (let i = 0; i < 5; i++) rateLimit(a, 5, 60_000);
    expect(rateLimit(a, 5, 60_000).allowed).toBe(false);
    expect(rateLimit(b, 5, 60_000).allowed).toBe(true);
  });

  it("resets once the window elapses", () => {
    const key = `window-${Math.random()}`;
    rateLimit(key, 1, 10);
    expect(rateLimit(key, 1, 10).allowed).toBe(false);
    return new Promise((resolve) => {
      setTimeout(() => {
        expect(rateLimit(key, 1, 10).allowed).toBe(true);
        resolve(undefined);
      }, 30);
    });
  });
});

describe("clientIp", () => {
  it("prefers the first address in X-Forwarded-For", () => {
    const h = new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" });
    expect(clientIp(h)).toBe("203.0.113.5");
  });

  it("falls back to X-Real-IP, then 'unknown'", () => {
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
