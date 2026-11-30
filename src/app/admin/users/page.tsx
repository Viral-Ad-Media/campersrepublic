import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, user } from "@/db/schema";
import { ROLES, requireAdmin } from "@/lib/session";
import { deleteUser, setRole } from "./actions";
import { Notice, PageTitle } from "../ui";

export const metadata = { title: "Users" };

const MSG: Record<string, [string, "success" | "error"]> = {
  added: ["New user created.", "success"],
  updated: ["Changed roles.", "success"],
  deleted: ["User deleted. Their posts now belong to you.", "success"],
  "delete-self": ["You can't delete the account you're signed in with.", "error"],
  "role-self": ["You can't change your own role.", "error"],
};

export default async function Users({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const session = await requireAdmin();
  const { message } = await searchParams;
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt, posts: count(posts.id) })
    .from(user)
    .leftJoin(posts, eq(posts.authorId, user.id))
    .groupBy(user.id)
    .orderBy(user.createdAt);
  const m = message ? MSG[message] : undefined;
  const envAdmins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

  return (
    <>
      <PageTitle title="Users" action={{ href: "/admin/users/new", label: "Add New User" }} />
      {m && <Notice kind={m[1]}>{m[0]}</Notice>}
      <p className="mb-2 text-wp-muted">All ({rows.length}) | Administrator ({rows.filter((r) => r.role === "admin").length}) | Editor ({rows.filter((r) => r.role === "editor").length})</p>
      <div className="overflow-x-auto">
        <table className="wp-table min-w-[640px]">
          <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col" className="w-20 text-right">Posts</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const self = r.id === session.user.id;
              return (
                <tr key={r.id}>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-wp-blue text-[12px] font-semibold text-white">{(r.name || r.email).slice(0, 2).toUpperCase()}</span>
                      <span>
                        <strong>{self ? <Link href="/admin/profile">{r.name}</Link> : r.name}</strong>
                        {self && <span className="text-wp-muted"> (you)</span>}
                        <span className="row-actions block">
                          {self ? <Link href="/admin/profile">Edit profile</Link> : (
                            <form action={deleteUser.bind(null, r.id)} className="inline"><button className="text-[#b32d2e] hover:underline">Delete</button></form>
                          )}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td><a href={`mailto:${r.email}`}>{r.email}</a></td>
                  <td>
                    {self ? ROLES[r.role as keyof typeof ROLES] ?? r.role : (
                      <form action={setRole.bind(null, r.id)} className="flex gap-1.5">
                        <label className="sr-only" htmlFor={`role-${r.id}`}>Role for {r.name}</label>
                        <select id={`role-${r.id}`} name="role" defaultValue={r.role}>
                          {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <button className="wp-btn">Change</button>
                      </form>
                    )}
                  </td>
                  <td className="text-right">{r.posts}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-wp-muted">
        Sign-up from the login page is limited to the addresses in ADMIN_EMAILS{envAdmins.length ? ` (${envAdmins.length} set)` : " (none set yet)"}. Add everyone else here with Add New User.
      </p>
    </>
  );
}
