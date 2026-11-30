import { requireStaff } from "@/lib/session";
import { PageTitle } from "../../ui";
import { ProductForm } from "../product-form";

export const metadata = { title: "Add New Product" };

export default async function NewProduct() {
  await requireStaff();
  return (
    <>
      <PageTitle title="Add New Product" />
      <ProductForm />
    </>
  );
}
