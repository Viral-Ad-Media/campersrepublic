"use server";

import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { account, posts, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireAdmin, requireStaff } from "@/lib/session";

const NewUser = z.object({
  name: z.string().trim().min(1, "Add a name.").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(10, "Passwords need at least 10 characters.").max(128),
  role: z.enum(["admin", "editor"]),
});

export type UserFormState = { error?: string } | undefined;

export async function addUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireAdmin();
  const parsed = NewUser.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" ") };
  const v = parsed.data;
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, v.email));
  if (exists) return { error: "A user with that email already exists." };
  // Create the user directly (not via sign-up) so the admin's own session isn't replaced.
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(v.password);
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name: v.name, email: v.email, role: v.role, emailVerified: true });
  await db.insert(account).values({ id: crypto.randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
  redirect("/admin/users?message=added");
}

export async function setRole(id: string, formData: FormData) {
  const session = await requireAdmin();
  const role = String(formData.get("role"));
  if (id === session.user.id || !["admin", "editor"].includes(role)) redirect("/admin/users?message=role-self");
  await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, id));
  redirect("/admin/users?message=updated");
}

export async function deleteUser(id: string) {
  const session = await requireAdmin();
  if (id === session.user.id) redirect("/admin/users?message=delete-self");
  // Like WordPress "attribute all content to": hand posts to the admin doing the delete.
  await db.update(posts).set({ authorId: session.user.id }).where(eq(posts.authorId, id));
  await db.delete(user).where(and(eq(user.id, id), ne(user.id, session.user.id)));
  redirect("/admin/users?message=deleted");
}

export async function updateProfile(_prev: UserFormState, formData: FormData): Promise<UserFormState & { ok?: string }> {
  const session = await requireStaff();
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  if (!name) return { error: "Add a display name." };
  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, session.user.id));
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  if (next) {
    if (next.length < 10) return { error: "New password needs at least 10 characters." };
    if (next !== String(formData.get("confirmPassword") ?? "")) return { error: "The new passwords don't match." };
    try {
      await auth.api.changePassword({ headers: await headers(), body: { currentPassword: current, newPassword: next, revokeOtherSessions: true } });
    } catch {
      return { error: "Your current password is incorrect." };
    }
  }
  return { ok: next ? "Profile and password updated." : "Profile updated." };
}
