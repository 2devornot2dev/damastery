// lib/pusher.ts
import Pusher from "pusher";

const appId = process.env.PUSHER_APP_ID;
const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
const secret = process.env.PUSHER_SECRET;
const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

export const pusherServer =
  appId && key && secret && cluster
    ? new Pusher({ appId, key, secret, cluster, useTLS: true })
    : null;

export async function emitTaskProgressServer(
  taskId: string,
  payload: {
    stage: "completed" | "failed";
    message: string;
    progress: number;
    formId?: string;
    title?: string;
  }
) {
  if (!pusherServer) return;
  try {
    await pusherServer.trigger(`form-builder-${taskId}`, "progress", {
      ...payload,
      ts: Date.now(),
    });
  } catch (err) {
    console.error("[pusherServer] emit failed:", err);
  }
}