"use client";

import { useActionState } from "react";
import { updateProfile } from "../users/actions";
import { FormRow } from "../ui";

export function ProfileForm({ name, email, role }: { name: string; email: string; role: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action}>
      {state?.error && <div role="alert" className="wp-notice wp-notice-error"><p>{state.error}</p></div>}
      {state && "ok" in state && state.ok && <div role="status" className="wp-notice"><p>{state.ok}</p></div>}
      <h2 className="mt-4 text-[1.3em] font-semibold text-[#1d2327]">Name</h2>
      <table className="w-full max-w-3xl"><tbody>
        <FormRow label="Email" htmlFor="email" help="Emails can't be changed yet."><input id="email" type="email" value={email} disabled className="w-full max-w-md" /></FormRow>
        <FormRow label="Role" htmlFor="role"><input id="role" type="text" value={role} disabled className="w-full max-w-md" /></FormRow>
        <FormRow label="Display name" htmlFor="name"><input id="name" type="text" name="name" defaultValue={name} required className="w-full max-w-md" /></FormRow>
      </tbody></table>
      <h2 className="mt-6 text-[1.3em] font-semibold text-[#1d2327]">Account Management</h2>
      <table className="w-full max-w-3xl"><tbody>
        <FormRow label="Current password" htmlFor="currentPassword"><input id="currentPassword" type="password" name="currentPassword" autoComplete="current-password" className="w-full max-w-md" /></FormRow>
        <FormRow label="New password" htmlFor="newPassword" help="Leave blank to keep your current password. At least 10 characters."><input id="newPassword" type="password" name="newPassword" autoComplete="new-password" className="w-full max-w-md" /></FormRow>
        <FormRow label="Confirm new password" htmlFor="confirmPassword"><input id="confirmPassword" type="password" name="confirmPassword" autoComplete="new-password" className="w-full max-w-md" /></FormRow>
      </tbody></table>
      <button className="wp-btn wp-btn-primary mt-4" disabled={pending}>{pending ? "Saving…" : "Update Profile"}</button>
    </form>
  );
}
