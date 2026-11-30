import { requireAdmin } from "@/lib/session";
import { PageTitle } from "../../ui";
import { NewUserForm } from "./form";

export const metadata = { title: "Add New User" };

export default async function NewUser() {
  await requireAdmin();
  return (
    <>
      <PageTitle title="Add New User" />
      <p className="mb-2">Create a brand new user and add them to this site. Share the password with them securely; they can change it from their Profile.</p>
      <NewUserForm />
    </>
  );
}
