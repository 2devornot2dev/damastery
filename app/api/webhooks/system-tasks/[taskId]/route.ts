import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleFormBuilder } from "@/lib/handlers/handle-form-builder";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const secret = process.env.LAMBDA_WEBHOOK_SECRET;
  if (secret && req.headers.get("x-webhook-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;

  const task = await prisma.systemTask.findUnique({
    where: { id: taskId },
    select: { id: true, type: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const body = await req.json();

  switch (task.type) {
    case "FORM_BUILDER": {
      const result = await handleFormBuilder(task.id, body);
      return NextResponse.json(result.body, { status: result.status });
    }
    default:
      return NextResponse.json(
        { error: `No webhook handler for task type ${task.type}` },
        { status: 400 }
      );
  }
}