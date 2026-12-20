// lib/actions/form-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  formQuestionSchema,
  generatedFormSchema,
  type FormQuestion,
} from "@/lib/validations/form-builder";
import type {
  EditableForm,
  FormQaMeta,
  FormTemplateStatus,
} from "@/context/form-context-config";

// TODO: Call your existing admin session guard (e.g., better-auth) inside each action.

function parseQuestions(raw: unknown): FormQuestion[] {
  const result = formQuestionSchema.array().safeParse(raw);
  return result.success ? result.data : [];
}

function parseQaMeta(raw: unknown): FormQaMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.passed !== "boolean") return null;
  return {
    passed: obj.passed,
    issues: Array.isArray(obj.issues)
      ? obj.issues.filter((i): i is string => typeof i === "string")
      : [],
    model: typeof obj.model === "string" ? obj.model : undefined,
  };
}

function toEditableForm(row: {
  id: string;
  key: string;
  title: string;
  description: string | null;
  status: FormTemplateStatus;
  active: boolean;
  questions: unknown;
  qaMeta: unknown;
  sourceTaskId: string | null;
  updatedAt: Date;
}): EditableForm {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    description: row.description ?? "",
    status: row.status,
    active: row.active,
    questions: parseQuestions(row.questions),
    qaMeta: parseQaMeta(row.qaMeta),
    sourceTaskId: row.sourceTaskId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listForms() {
  return prisma.form.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      key: true,
      title: true,
      description: true,
      status: true,
      active: true,
      questions: true,
      updatedAt: true,
      _count: { select: { submissions: true, formAssignments: true } },
    },
  });
}

export async function getEditableForm(id: string): Promise<EditableForm | null> {
  const row = await prisma.form.findUnique({ where: { id } });
  return row ? toEditableForm(row) : null;
}

export async function saveFormDraft(input: {
  id: string;
  title: string;
  description: string;
  questions: FormQuestion[];
}) {
  const parsed = generatedFormSchema.safeParse({
    title: input.title,
    description: input.description,
    questions: input.questions,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false as const,
      error: firstIssue
        ? `${firstIssue.path.join(".") || "Form"}: ${firstIssue.message}`
        : "Invalid form data.",
    };
  }

  try {
    const updated = await prisma.form.update({
      where: { id: input.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        questions: parsed.data.questions,
      },
    });

    revalidatePath("/admin/forms");
    revalidatePath(`/admin/forms/${input.id}`);

    return { ok: true as const, form: toEditableForm(updated) };
  } catch (err) {
    console.error("[saveFormDraft]", err);
    return { ok: false as const, error: "Failed to save form draft." };
  }
}

export async function setFormStatus(id: string, status: FormTemplateStatus) {
  try {
    // Keep `active` strictly in sync with PUBLISHED state
    const updated = await prisma.form.update({
      where: { id },
      data: {
        status,
        active: status === "PUBLISHED",
      },
    });

    revalidatePath("/admin/forms");
    revalidatePath(`/admin/forms/${id}`);

    return { ok: true as const, form: toEditableForm(updated) };
  } catch (err) {
    console.error("[setFormStatus]", err);
    return { ok: false as const, error: "Failed to update form status." };
  }
}

export async function deleteForm(id: string) {
  try {
    await prisma.form.delete({ where: { id } });
    revalidatePath("/admin/forms");
    return { ok: true as const };
  } catch (err) {
    console.error("[deleteForm]", err);
    return {
      ok: false as const,
      error: "Cannot delete form (it may already have assignments or submissions).",
    };
  }
}