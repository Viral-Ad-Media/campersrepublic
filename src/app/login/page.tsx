"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res =
      mode === "in"
        ? await authClient.signIn.email({ email, password, rememberMe: f.get("remember") === "on" })
        : await authClient.signUp.email({ email, password, name: String(f.get("name") || email) });
    setPending(false);
    if (res.error) return setError(res.error.message ?? "Something went wrong");
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="wp-admin flex min-h-screen flex-col items-center px-4 pt-[8vh]">
      <Link href="/" className="flex flex-col items-center gap-2 !text-[#3c434a]" aria-label="Campers Republic home">
        <svg aria-hidden viewBox="0 0 32 32" className="h-20 w-20">
          <rect width="32" height="32" rx="7" fill="#24422b" /><path d="M16 5.75 4.75 25.25h22.5L16 5.75Z" fill="#faf7f1" /><path d="M16 13.4 11 25.25h10l-5-11.85Z" fill="#d9772b" />
        </svg>
      </Link>
      <h1 className="sr-only">{mode === "in" ? "Log in" : "Create the admin account"}</h1>
      <form onSubmit={onSubmit} className="mt-6 w-full max-w-[320px] space-y-4 border border-wp-border bg-white px-6 py-6 shadow-[0_1px_3px_rgba(0,0,0,.04)]">
        {mode === "up" && (
          <label className="block text-[14px]">
            Name
            <input name="name" type="text" className="mt-1 w-full !min-h-10 !text-[20px]" />
          </label>
        )}
        <label className="block text-[14px]">
          {mode === "in" ? "Username or Email Address" : "Email Address"}
          <input name="email" type="email" required autoComplete="email" className="mt-1 w-full !min-h-10 !text-[20px]" />
        </label>
        <label className="block text-[14px]">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={10}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            className="mt-1 w-full !min-h-10 !text-[20px]"
          />
        </label>
        {error && <p role="alert" className="border-l-4 border-wp-red bg-white px-3 py-2 text-[13px] shadow">{error}</p>}
        <div className="flex items-center justify-between">
          {mode === "in" ? (
            <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" name="remember" defaultChecked /> Remember Me</label>
          ) : <span />}
          <button disabled={pending} className="wp-btn wp-btn-primary !min-h-8 !px-3">
            {pending ? "Please wait…" : mode === "in" ? "Log In" : "Register"}
          </button>
        </div>
      </form>
      <div className="mt-5 w-full max-w-[320px] space-y-3 px-6 text-[13px]">
        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-wp-muted hover:text-wp-blue">
          {mode === "in" ? "First time here? Register the admin account" : "Already registered? Log in"}
        </button>
        <p><Link href="/" className="!text-wp-muted hover:!text-wp-blue">← Go to Campers Republic</Link></p>
      </div>
    </div>
  );
}
