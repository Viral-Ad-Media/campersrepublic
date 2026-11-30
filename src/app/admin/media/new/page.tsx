import { requireStaff } from "@/lib/session";
import { uploadFromPage } from "../actions";
import { PageTitle } from "../../ui";
import { UploadButton } from "./upload-button";

export const metadata = { title: "Upload New Media" };

export default async function NewMedia() {
  await requireStaff();
  return (
    <>
      <PageTitle title="Upload New Media" />
      <form action={uploadFromPage} className="flex min-h-64 flex-col items-center justify-center gap-3 border-4 border-dashed border-wp-border bg-white p-8 text-center">
        <p className="text-[20px] text-[#1d2327]">Select files to upload</p>
        <input type="file" name="files" multiple required accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="max-w-full" />
        <UploadButton />
        <p className="text-wp-muted">Maximum upload file size: 4 MB. JPEG, PNG, WebP, GIF or AVIF.</p>
      </form>
    </>
  );
}
