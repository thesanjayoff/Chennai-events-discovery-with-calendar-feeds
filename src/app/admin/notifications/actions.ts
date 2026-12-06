"use server";
import { requireRole } from "@/lib/auth/guard";
import { sendDueDigests } from "@/lib/digests";
import { sendPushToAll } from "@/lib/push";
import { revalidatePath } from "next/cache";

export async function triggerDigests() {
  await requireRole(["moderator", "admin"]);
  const result = sendDueDigests();
  revalidatePath("/admin/notifications");
  return result;
}

export async function triggerTestPush() {
  await requireRole(["moderator", "admin"]);
  const result = await sendPushToAll({ title: "Nigazhvu test", body: "This is a test push notification.", url: "/" });
  revalidatePath("/admin/notifications");
  return result;
}
