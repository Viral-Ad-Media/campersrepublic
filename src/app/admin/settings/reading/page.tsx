import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { FormRow, Notice, PageTitle } from "../../ui";
import { saveSettings } from "../actions";

export const metadata = { title: "Reading Settings" };

export default async function Reading({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  await requireAdmin();
  const [{ message }, s] = await Promise.all([searchParams, getSettings()]);
  return (
    <>
      <PageTitle title="Reading Settings" />
      {message === "saved" && <Notice>Settings saved.</Notice>}
      <form action={saveSettings.bind(null, "reading")}>
        <table className="w-full max-w-4xl"><tbody>
          <FormRow label="Blog pages show at most" htmlFor="postsPerPage">
            <input id="postsPerPage" type="number" name="postsPerPage" min={3} max={60} defaultValue={s.postsPerPage} className="w-20" /> posts
          </FormRow>
          <FormRow label="Search engine visibility" htmlFor="discourageSearch" help="It is up to search engines to honor this request.">
            <label className="flex items-center gap-2"><input id="discourageSearch" type="checkbox" name="discourageSearch" defaultChecked={s.discourageSearch} /> Discourage search engines from indexing this site</label>
          </FormRow>
        </tbody></table>
        <button className="wp-btn wp-btn-primary mt-4">Save Changes</button>
      </form>
    </>
  );
}
