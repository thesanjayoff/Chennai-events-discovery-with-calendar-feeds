import Link from "next/link";
import { listCollections } from "@/lib/data/queries";
import { getLocale } from "@/lib/i18n";
import { pickLocalized } from "@/lib/i18n/shared";

export default async function CollectionsPage() {
  const locale = await getLocale();
  const collections = listCollections();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">Collections</h1>
      <div className="mt-6 space-y-3">
        {collections.map((c) => (
          <Link key={c.id} href={`/collections/${c.slug}`} className="block rounded-xl border border-neutral-200 p-4 hover:border-emerald-600">
            <p className="font-medium text-neutral-900">{pickLocalized(locale, c.name_en, c.name_ta)}</p>
            {c.description_en && <p className="text-sm text-neutral-500">{pickLocalized(locale, c.description_en, c.description_ta ?? c.description_en)}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
