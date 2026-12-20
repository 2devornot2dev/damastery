// app/admin/forms/[formId]/edit/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormEditorProvider } from "@/context/form-context";
import { FormBuilder } from "@/components/forms/form-builder";
import { getEditableForm } from "@/lib/actions/form-actions";
import { requireAdmin } from "@/lib/auth-guard";

export default async function EditFormPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  await requireAdmin();

  const { formId } = await params;
  const form = await getEditableForm(formId);

  if (!form) {
    notFound();
  }

  return (
    <div className="max-w-[1440px] mx-auto w-full p-6 lg:p-10 space-y-4">
      <Link
        href="/admin/forms"
        className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-stone-900"
      >
        <ArrowLeft className="size-3.5" />
        Back to forms
      </Link>

      <FormEditorProvider initialForm={form}>
        <FormBuilder />
      </FormEditorProvider>
    </div>
  );
}