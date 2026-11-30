"use client";

import { useActionState, useState } from "react";
import { addUser, type UserFormState } from "../actions";
import { FormRow } from "../../ui";

function strongPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  const a = new Uint32Array(20);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join("");
}

export function NewUserForm() {
  const [state, action, pending] = useActionState<UserFormState, FormData>(addUser, undefined);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  return (
    <form action={action}>
      {state?.error && <div role="alert" className="wp-notice wp-notice-error"><p>{state.error}</p></div>}
      <table className="w-full max-w-3xl"><tbody>
        <FormRow label="Name (required)" htmlFor="name"><input id="name" type="text" name="name" required className="w-full max-w-md" /></FormRow>
        <FormRow label="Email (required)" htmlFor="email"><input id="email" type="email" name="email" required className="w-full max-w-md" /></FormRow>
        <FormRow label="Password" htmlFor="password" help="At least 10 characters.">
          <span className="flex max-w-md flex-wrap gap-1.5">
            <input id="password" type={show ? "text" : "password"} name="password" required minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} className="min-w-0 flex-1" autoComplete="new-password" />
            <button type="button" className="wp-btn" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"}</button>
            <button type="button" className="wp-btn" onClick={() => { setPw(strongPassword()); setShow(true); }}>Generate password</button>
          </span>
        </FormRow>
        <FormRow label="Role" htmlFor="role" help="Administrators can manage users and settings. Editors can write, edit and publish all content.">
          <select id="role" name="role" defaultValue="editor"><option value="editor">Editor</option><option value="admin">Administrator</option></select>
        </FormRow>
      </tbody></table>
      <button className="wp-btn wp-btn-primary mt-4" disabled={pending}>{pending ? "Adding…" : "Add New User"}</button>
    </form>
  );
}
