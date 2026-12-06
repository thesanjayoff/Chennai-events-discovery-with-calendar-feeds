import { verifyCode } from "../actions";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ identifier?: string; returnTo?: string; error?: string; devCode?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold text-neutral-900">Enter your code</h1>
      <p className="mt-2 text-sm text-neutral-600">We sent a 6-digit code to {sp.identifier}.</p>
      {sp.devCode && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Dev mode — no email/SMS provider configured, so here's the code directly: <strong>{sp.devCode}</strong>
        </p>
      )}
      {sp.error && <p className="mt-3 text-sm text-red-600">{sp.error}</p>}
      <form action={verifyCode} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="identifier" value={sp.identifier ?? ""} />
        <input type="hidden" name="returnTo" value={sp.returnTo ?? "/submit"} />
        <label className="text-sm font-medium text-neutral-700">
          Code
          <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 tracking-widest" />
        </label>
        <button type="submit" className="rounded-full bg-emerald-800 px-5 py-2.5 font-semibold text-white">Verify</button>
      </form>
    </div>
  );
}
