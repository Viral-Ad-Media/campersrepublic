import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { signOut } from "./actions";
import { AdminChrome } from "./chrome";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Dashboard", template: "%s ‹ Campers Republic — Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [session, s] = await Promise.all([requireStaff(), getSettings()]);
  return (
    <AdminChrome
      user={{ name: session.user.name, email: session.user.email, role: session.role }}
      siteTitle={s.siteTitle}
      logout={signOut}
    >
      {children}
    </AdminChrome>
  );
}
