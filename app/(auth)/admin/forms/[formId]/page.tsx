// app/admin/forms/[id]/page.tsx
import { notFound } from "next/navigation";
import { FormEditorProvider } from "@/context/form-context";
import { FormBuilder } from "@/components/forms/form-builder";
import { getEditableForm } from "@/lib/actions/form-actions";

export default async function EditFormPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  const form = await getEditableForm(formId);

  if (!form) {
    notFound();
  }

  return (
    <div className="p-6">
      <FormEditorProvider initialForm={form}>
        <FormBuilder />
      </FormEditorProvider>
    </div>
  );
}