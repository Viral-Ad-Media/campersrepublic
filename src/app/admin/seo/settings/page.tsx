import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { FormRow, Notice, PageTitle } from "../../ui";
import { saveSettings } from "../../settings/actions";

export const metadata = { title: "Rank Math Settings" };

export default async function SeoSettings({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  await requireAdmin();
  const [{ message }, s] = await Promise.all([searchParams, getSettings()]);
  return (
    <>
      <PageTitle title="Rank Math SEO Settings" />
      {message === "saved" && <Notice>Settings saved.</Notice>}
      <form action={saveSettings.bind(null, "seo")}>
        <table className="w-full max-w-4xl"><tbody>
          <FormRow label="Minimum score to publish" htmlFor="minSeoScore" help="Blog posts with a lower SEO score can be saved as drafts but not published. Rank Math shows 80 and above as green (good).">
            <input id="minSeoScore" type="number" name="minSeoScore" min={0} max={100} defaultValue={s.minSeoScore} className="w-20" /> / 100
          </FormRow>
          <FormRow label="Title separator" htmlFor="titleSeparator" help={`Used between page titles and the site name, e.g. "Tents ${s.titleSeparator} ${s.siteTitle}".`}>
            <select id="titleSeparator" name="titleSeparator" defaultValue={s.titleSeparator}>
              {["|", "-", "–", "—", "·", "•", "»"].map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </FormRow>
        </tbody></table>
        <button className="wp-btn wp-btn-primary mt-4">Save Changes</button>
      </form>
    </>
  );
}
