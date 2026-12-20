"use server";

import { createCommand, lambda } from "../aws";
import { prisma } from "../prisma";
import { webhookCompiler } from "../utils";
import {
  MAX_TOTAL_DOCUMENT_CHARS,
  TriggerFormBuilderInput,
  triggerFormBuilderSchema,
} from "../validations/form-builder";
import { requireAdmin } from "@/lib/auth-guard";

export async function buildFormTask(rawInput: TriggerFormBuilderInput) {
  const input = triggerFormBuilderSchema.parse(rawInput);

  // Pull selected documents from DB
  const docs = await prisma.document.findMany({
    where: { id: { in: input.documentIds } },
    select: { id: true, title: true, content: true, charCount: true },
  });

  if (docs.length === 0) {
    return { ok: false as const, error: "No matching documents found." };
  }

  const totalChars = docs.reduce((sum, d) => sum + (d.charCount || d.content.length), 0);
  if (totalChars > MAX_TOTAL_DOCUMENT_CHARS) {
    return {
      ok: false as const,
      error: `Selected documents exceed the ${MAX_TOTAL_DOCUMENT_CHARS.toLocaleString()} character limit (got ${totalChars.toLocaleString()}).`,
    };
  }

  const sTask = await prisma.systemTask.create({
    data: {
      type: "FORM_BUILDER",
      metadata: {
        status: "PROCESSING",
        documentIds: docs.map((d) => d.id),
        documentTitles: docs.map((d) => d.title),
        instructions: input.instructions,
        totalChars,
      },
    },
  });

  const webhookUrl = webhookCompiler(sTask.id);

  const lambdaPayload = {
    taskId: sTask.id,
    webhookUrl,
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      content: d.content,
    })),
    instructions: input.instructions,
    titleHint: input.titleHint,
    targetQuestionCount: input.targetQuestionCount,
    allowedTypes: input.allowedTypes,
  };

  const command = createCommand({
    functionName: "phdev-damastery-form-builder",
    payload: lambdaPayload,
    invocationType: "Event",
  });

  try {
    await lambda.send(command);
    return { ok: true as const, taskId: sTask.id };
  } catch (error) {
    console.error("[buildFormTask] Lambda invoke failed:", error);
    await prisma.systemTask.update({
      where: { id: sTask.id },
      data: {
        metadata: {
          ...(sTask.metadata as Record<string, unknown>),
          status: "FAILED",
          error: error instanceof Error ? error.message : "Lambda invoke failed",
        },
      },
    });
    return { ok: false as const, error: "Failed to start form builder task." };
  }
}



export async function getFormBuilderTaskStatus(taskId: string) {
  await requireAdmin();

  const task = await prisma.systemTask.findUnique({
    where: { id: taskId },
    select: {
      metadata: true,
      form: { select: { id: true } },
    },
  });

  if (!task) {
    return { status: "FAILED" as const, error: "Task not found." };
  }

  const meta = (task.metadata ?? {}) as Record<string, unknown>;
  const status = typeof meta.status === "string" ? meta.status : "PROCESSING";
  const formId = task.form?.id ?? (typeof meta.formId === "string" ? meta.formId : undefined);

  if (status === "COMPLETED" && formId) {
    return { status: "COMPLETED" as const, formId };
  }

  if (status === "FAILED") {
    return {
      status: "FAILED" as const,
      error: typeof meta.error === "string" ? meta.error : "Form generation failed.",
    };
  }

  return { status: "PROCESSING" as const };
}