import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { SITE } from "@/lib/format";
import { FormRow, Notice, PageTitle } from "../ui";
import { saveSettings } from "./actions";

export const metadata = { title: "General Settings" };

export default async function General({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  await requireAdmin();
  const [{ message }, s] = await Promise.all([searchParams, getSettings()]);
  return (
    <>
      <PageTitle title="General Settings" />
      {message === "saved" && <Notice>Settings saved.</Notice>}
      <form action={saveSettings.bind(null, "general")}>
        <table className="w-full max-w-4xl"><tbody>
          <FormRow label="Site Title" htmlFor="siteTitle"><input id="siteTitle" type="text" name="siteTitle" defaultValue={s.siteTitle} className="w-full max-w-md" /></FormRow>
          <FormRow label="Tagline" htmlFor="tagline" help="In a few words, explain what this site is about. Shown in the browser tab on the homepage."><input id="tagline" type="text" name="tagline" defaultValue={s.tagline} className="w-full max-w-md" /></FormRow>
          <FormRow label="Site description" htmlFor="siteDescription" help="Default meta description for pages that don't set their own."><textarea id="siteDescription" name="siteDescription" rows={3} defaultValue={s.siteDescription} className="w-full max-w-xl" /></FormRow>
          <FormRow label="Site Address (URL)" htmlFor="url" help="Set with the NEXT_PUBLIC_SITE_URL variable on Vercel."><input id="url" type="text" value={SITE.url} disabled className="w-full max-w-md" /></FormRow>
        </tbody></table>
        <button className="wp-btn wp-btn-primary mt-4">Save Changes</button>
      </form>
    </>
  );
}
