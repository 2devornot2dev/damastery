import crypto from "crypto";
import { prisma } from "../prisma";
import { emitTaskProgressServer } from "../pusher";
import { formBuilderWebhookPayloadSchema } from "../validations/form-builder";

function slugifyKey(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "form"}-${suffix}`;
}

export async function handleFormBuilder(taskId: string, rawBody: unknown) {
  const task = await prisma.systemTask.findUnique({
    where: { id: taskId },
    include: { form: { select: { id: true } } },
  });

  if (!task) {
    return { status: 404, body: { error: "Task not found" } };
  }

  // Idempotency guard (Lambda async retries can fire webhooks twice)
  if (task.form) {
    return {
      status: 200,
      body: { ok: true, alreadyProcessed: true, formId: task.form.id },
    };
  }

  const parsed = formBuilderWebhookPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: "Invalid payload", issues: parsed.error.flatten() },
    };
  }

  const existingMeta = (task.metadata ?? {}) as Record<string, unknown>;

  if (parsed.data.status === "FAILED") {
    await prisma.systemTask.update({
      where: { id: taskId },
      data: {
        metadata: {
          ...existingMeta,
          status: "FAILED",
          error: parsed.data.error,
          completedAt: new Date().toISOString(),
        },
      },
    });

    await emitTaskProgressServer(taskId, {
      stage: "failed",
      message: parsed.data.error,
      progress: 0,
    });

    return { status: 200, body: { ok: true, taskStatus: "FAILED" } };
  }

  const { form, qa } = parsed.data;

  const createdForm = await prisma.$transaction(async (tx) => {
    const draftForm = await tx.form.create({
      data: {
        key: slugifyKey(form.title),
        title: form.title,
        description: form.description,
        status: "DRAFT",
        active: false, // stays inactive until admin publishes
        questions: form.questions,
        qaMeta: qa ?? undefined,
        sourceTaskId: taskId,
      },
    });

    await tx.systemTask.update({
      where: { id: taskId },
      data: {
        metadata: {
          ...existingMeta,
          status: "COMPLETED",
          formId: draftForm.id,
          qaPassed: qa?.passed ?? null,
          completedAt: new Date().toISOString(),
        },
      },
    });

    return draftForm;
  });

  await emitTaskProgressServer(taskId, {
    stage: "completed",
    message: "Draft ready — redirecting to editor…",
    progress: 100,
    formId: createdForm.id,
    title: createdForm.title,
  });

  return { status: 200, body: { ok: true, formId: createdForm.id } };
}