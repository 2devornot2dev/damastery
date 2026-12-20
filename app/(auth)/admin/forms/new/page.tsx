// app/admin/forms/new/page.tsx
import { FormGenerator } from "@/components/forms/generator/form-generator";
import { listDocuments } from "@/lib/actions/document-actions";
import { requireAdmin } from "@/lib/auth-guard";

export default async function NewFormPage() {
  await requireAdmin();
  const documents = await listDocuments();

  return (
    <div className="max-w-[1440px] mx-auto w-full p-6 lg:p-10">
      <FormGenerator initialDocuments={documents} />
    </div>
  );
}