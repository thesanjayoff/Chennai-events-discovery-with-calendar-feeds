import { db } from "@/lib/db";

interface AuditRow {
  id: string;
  actor: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: string;
  created_at: string;
}

export default async function AuditLogPage() {
  const rows = db.prepare(`SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200`).all() as AuditRow[];
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">Audit log</h1>
      <p className="mt-1 text-sm text-neutral-500">Last 200 moderation actions, most recent first.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 pr-4">When</th>
              <th className="py-2 pr-4">Actor</th>
              <th className="py-2 pr-4">Action</th>
              <th className="py-2 pr-4">Target</th>
              <th className="py-2 pr-4">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-neutral-100">
                <td className="py-2 pr-4 text-neutral-500">{new Date(r.created_at).toLocaleString()}</td>
                <td className="py-2 pr-4">{r.actor}</td>
                <td className="py-2 pr-4">{r.action}</td>
                <td className="py-2 pr-4 text-neutral-500">{r.target_type}:{r.target_id?.slice(-8)}</td>
                <td className="py-2 pr-4 text-xs text-neutral-400">{r.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="mt-6 text-neutral-500">No actions logged yet.</p>}
    </div>
  );
}
