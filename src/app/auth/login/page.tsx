import { requestCode } from "../actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold text-neutral-900">Sign in</h1>
      <p className="mt-2 text-sm text-neutral-600">
        We'll email or text you a one-time code — no password to remember. Required only for organizers (submitting
        or managing events); browsing and subscribing don't need an account.
      </p>
      {sp.error && <p className="mt-3 text-sm text-red-600">{sp.error === "rate_limited" ? "Too many attempts — try again in a few minutes." : "Please enter an email or phone number."}</p>}
      <form action={requestCode} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="returnTo" value={sp.returnTo ?? "/submit"} />
        <label className="text-sm font-medium text-neutral-700">
          Email or phone
          <input name="identifier" required placeholder="you@example.com" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" />
        </label>
        <button type="submit" className="rounded-full bg-emerald-800 px-5 py-2.5 font-semibold text-white">Send code</button>
      </form>
    </div>
  );
}
