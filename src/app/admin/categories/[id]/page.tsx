import { TaxonomyEdit } from "../../taxonomy-page";

export const metadata = { title: "Edit Categories" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  return <TaxonomyEdit tax="categories" id={id} message={message} />;
}
