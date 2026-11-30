import { TaxonomyList } from "../taxonomy-page";

export const metadata = { title: "Tags" };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string; message?: string }> }) {
  const { s, message } = await searchParams;
  return <TaxonomyList tax="tags" s={s} message={message} />;
}
