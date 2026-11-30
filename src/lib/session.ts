import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export const ROLES = { admin: "Administrator", editor: "Editor" } as const;
export type Role = keyof typeof ROLES;

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

const roleOf = (s: Awaited<ReturnType<typeof getSession>>) => (s?.user as { role?: string } | undefined)?.role;

/** Administrators and editors: everything content related. Use in every content page and action. */
export async function requireStaff() {
  const session = await getSession();
  const role = roleOf(session);
  if (!session || (role !== "admin" && role !== "editor")) redirect("/login");
  return { ...session, role: role as Role };
}

/** Administrators only: users and settings. */
export async function requireAdmin() {
  const session = await requireStaff();
  if (session.role !== "admin") redirect("/admin?denied=1");
  return session;
}
