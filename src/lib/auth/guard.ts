import { getSession, type Role } from "./index";
import { redirect } from "next/navigation";

export async function requireRole(roles: Role[]) {
  const session = await getSession();
  if (!session || !roles.includes(session.role)) {
    redirect(`/auth/login?returnTo=${encodeURIComponent("/admin")}`);
  }
  return session;
}
