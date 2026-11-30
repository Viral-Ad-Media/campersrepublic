import { requireStaff } from "@/lib/session";
import { PostList } from "../post-list";

export const metadata = { title: "Pages" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  return <PostList type="page" searchParams={await searchParams} />;
}
