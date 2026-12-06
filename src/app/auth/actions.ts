"use server";
import { requestOtp, verifyOtp } from "@/lib/auth";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";

export async function requestCode(formData: FormData) {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const returnTo = String(formData.get("returnTo") ?? "/submit");
  if (!identifier) redirect(`/auth/login?error=missing&returnTo=${encodeURIComponent(returnTo)}`);

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const limit = rateLimit(`otp-request:${ip}`, 5, 10 * 60_000);
  if (!limit.allowed) redirect(`/auth/login?error=rate_limited&returnTo=${encodeURIComponent(returnTo)}`);

  const { devCode } = await requestOtp(identifier);
  const qs = new URLSearchParams({ identifier, returnTo });
  if (devCode) qs.set("devCode", devCode);
  redirect(`/auth/verify?${qs.toString()}`);
}

export async function verifyCode(formData: FormData) {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const returnTo = String(formData.get("returnTo") ?? "/submit");

  const result = await verifyOtp(identifier, code);
  if ("error" in result) {
    const qs = new URLSearchParams({ identifier, returnTo, error: result.error });
    redirect(`/auth/verify?${qs.toString()}`);
  }
  redirect(returnTo || "/submit");
}
