import { ROLES, requireStaff } from "@/lib/session";
import { PageTitle } from "../ui";
import { ProfileForm } from "./form";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const s = await requireStaff();
  return (
    <>
      <PageTitle title="Profile" />
      <ProfileForm name={s.user.name} email={s.user.email} role={ROLES[s.role]} />
    </>
  );
}
