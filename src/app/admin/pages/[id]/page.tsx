import { EditorPage } from "../../editor-page";

export const metadata = { title: "Edit Page" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  return <EditorPage type="page" id={id} message={message} />;
}
