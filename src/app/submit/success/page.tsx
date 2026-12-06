import Link from "next/link";

export default async function SubmitSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; pending?: string }>;
}) {
  const sp = await searchParams;
  const pending = sp.pending !== "0";
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-emerald-800">Thanks!</h1>
      <p className="mt-3 text-neutral-600">
        {pending
          ? "Your event is in our review queue and will go live once a moderator confirms the details."
          : "Your event is live."}
      </p>
      {sp.slug && (
        <Link href={`/events/${sp.slug}`} className="mt-6 inline-block rounded-full bg-emerald-800 px-6 py-3 font-semibold text-white">
          View it
        </Link>
      )}
      <div className="mt-4">
        <Link href="/submit" className="text-sm text-neutral-500 underline">Submit another</Link>
      </div>
    </div>
  );
}
