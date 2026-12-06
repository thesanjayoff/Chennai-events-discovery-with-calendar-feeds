import { db, newId, nowIso } from "../db";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const SESSION_COOKIE = "nigazhvu_session";
const OTP_TTL_MINUTES = 10;
const secretKey = new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-only-insecure-secret-change-me");

export type Role = "user" | "organizer" | "curator" | "moderator" | "admin";

export interface SessionData {
  userId: string;
  role: Role;
  identifier: string;
}

function randomOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * "Sends" a one-time code. There's no real email/SMS provider wired up in
 * this demo (see README) — the code is logged server-side and also
 * returned here so local/dev flows can display it directly.
 */
export async function requestOtp(identifier: string): Promise<{ devCode?: string }> {
  const code = randomOtp();
  const hash = await bcrypt.hash(code, 8);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString();
  db.prepare(
    `INSERT INTO otp_codes (id, identifier, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, 'login', ?, ?)`
  ).run(newId("otp"), identifier.trim().toLowerCase(), hash, expiresAt, nowIso());
  console.log(`[nigazhvu] OTP for ${identifier}: ${code} (expires in ${OTP_TTL_MINUTES}m)`);
  return { devCode: process.env.NODE_ENV !== "production" ? code : undefined };
}

export async function verifyOtp(identifier: string, code: string): Promise<SessionData | { error: string }> {
  const id = identifier.trim().toLowerCase();
  const row = db
    .prepare(`SELECT * FROM otp_codes WHERE identifier = ? AND consumed = 0 ORDER BY created_at DESC LIMIT 1`)
    .get(id) as { id: string; code_hash: string; expires_at: string; attempts: number } | undefined;
  if (!row) return { error: "No code requested for this address. Request a new one." };
  if (new Date(row.expires_at).getTime() < Date.now()) return { error: "This code has expired. Request a new one." };
  if (row.attempts >= 5) return { error: "Too many attempts. Request a new code." };

  const ok = await bcrypt.compare(code, row.code_hash);
  db.prepare(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?`).run(row.id);
  if (!ok) return { error: "Incorrect code." };

  db.prepare(`UPDATE otp_codes SET consumed = 1 WHERE id = ?`).run(row.id);

  const isEmail = id.includes("@");
  let user = db
    .prepare(`SELECT * FROM users WHERE ${isEmail ? "email" : "phone"} = ?`)
    .get(id) as { id: string; role: Role } | undefined;
  if (!user) {
    const userId = newId("user");
    db.prepare(
      `INSERT INTO users (id, email, phone, role, created_at) VALUES (?, ?, ?, 'user', ?)`
    ).run(userId, isEmail ? id : null, isEmail ? null : id, nowIso());
    user = { id: userId, role: "user" };
  }

  const session: SessionData = { userId: user.id, role: user.role, identifier: id };
  await createSessionCookie(session);
  return session;
}

async function createSessionCookie(session: SessionData) {
  const token = await new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secretKey);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

export async function getSession(): Promise<SessionData | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as SessionData;
  } catch {
    return null;
  }
}

export async function signOut() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function setUserRole(userId: string, role: Role) {
  db.prepare(`UPDATE users SET role = ? WHERE id = ?`).run(role, userId);
}
