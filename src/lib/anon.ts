import { cookies } from "next/headers";

export const ANON_COOKIE = "nigazhvu_anon";

/**
 * A random, non-identifying device token used only to let someone see their
 * own saved events and personal feeds again later. It is never linked to an
 * email, phone number, or account — "interested" counts stay aggregate.
 */
export async function getOrCreateAnonToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(ANON_COOKIE)?.value;
  if (existing) return existing;
  const token = crypto.randomUUID();
  store.set(ANON_COOKIE, token, { maxAge: 60 * 60 * 24 * 365 * 2, httpOnly: true, sameSite: "lax" });
  return token;
}

export async function getAnonToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ANON_COOKIE)?.value ?? null;
}
