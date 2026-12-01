import { TaxonomyList } from "../taxonomy-page";

export const metadata = { title: "Categories" };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string; message?: string }> }) {
  const { s, message } = await searchParams;
  return <TaxonomyList tax="categories" s={s} message={message} />;
}
