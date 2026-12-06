import { db } from "@/lib/db";
import { unsubscribeFromDigest } from "../../actions";

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const existed = db.prepare(`SELECT id FROM digest_subscriptions WHERE unsubscribe_token = ?`).get(token);
  if (existed) await unsubscribeFromDigest(token);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-bold text-neutral-900">{existed ? "Unsubscribed" : "Already unsubscribed"}</h1>
      <p className="mt-2 text-neutral-600">
        {existed ? "You won't receive any more digests from this address." : "This link has already been used, or never matched a subscription."}
      </p>
    </div>
  );
}
