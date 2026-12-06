import Link from "next/link";
import { requireRole } from "@/lib/auth/guard";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["moderator", "admin"]);
  return (
    <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
      <nav className="w-48 flex-shrink-0 space-y-1 text-sm">
        <Link href="/admin" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Dashboard</Link>
        <Link href="/admin/queue" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Review queue</Link>
        <Link href="/admin/duplicates" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Duplicates</Link>
        <Link href="/admin/reports" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Reports</Link>
        <Link href="/admin/sources" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Feed sources</Link>
        <Link href="/admin/notifications" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Notifications</Link>
        <Link href="/admin/organizers" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Organizers</Link>
        <Link href="/admin/audit-log" className="block rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">Audit log</Link>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
