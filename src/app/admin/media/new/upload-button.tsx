"use client";

import { useFormStatus } from "react-dom";

export function UploadButton() {
  const { pending } = useFormStatus();
  return <button className="wp-btn wp-btn-primary" disabled={pending}>{pending ? "Uploading…" : "Upload"}</button>;
}
