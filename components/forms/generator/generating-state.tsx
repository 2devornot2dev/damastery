// components/forms/generator/generating-state.tsx
"use client";

import { useEffect, useState } from "react";
import Pusher from "pusher-js";
import { Check, Loader2, Sparkles } from "lucide-react";

export interface LiveProgressEvent {
  stage:
    | "reading_docs"
    | "drafting"
    | "qa_review"
    | "saving"
    | "completed"
    | "failed";
  message: string;
  progress: number;
  formId?: string;
  title?: string;
  questionCount?: number;
  qaPassed?: boolean;
  qaIssues?: number;
  ts?: number;
}

const ORDERED_STAGES = [
  { key: "reading_docs", label: "Reading source documents" },
  { key: "drafting", label: "Drafting structured questions" },
  { key: "qa_review", label: "Running quality & wording review" },
  { key: "saving", label: "Saving private draft" },
] as const;

const STAGE_INDEX: Record<string, number> = {
  reading_docs: 0,
  drafting: 1,
  qa_review: 2,
  saving: 3,
  completed: 4,
};

interface GeneratingStateProps {
  taskId: string;
  onCompleted: (formId: string) => void;
  onFailed: (error: string) => void;
}

export function GeneratingState({
  taskId,
  onCompleted,
  onFailed,
}: GeneratingStateProps) {
  const [elapsed, setElapsed] = useState(0);
  const [progress, setProgress] = useState(8);
  const [currentStage, setCurrentStage] = useState<string>("reading_docs");
  const [currentMessage, setCurrentMessage] = useState("Starting form builder…");
  const [liveTitle, setLiveTitle] = useState<string | null>(null);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [events, setEvents] = useState<LiveProgressEvent[]>([]);

  // Elapsed timer
  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Pusher realtime subscription
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;

    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(`form-builder-${taskId}`);

    channel.bind("progress", (data: LiveProgressEvent) => {
      if (data.stage === "failed") {
        onFailed(data.message || "Form generation failed.");
        return;
      }

      setCurrentStage(data.stage);
      setCurrentMessage(data.message);
      setProgress((prev) => Math.max(prev, data.progress));
      if (data.title) setLiveTitle(data.title);
      if (data.questionCount) setLiveCount(data.questionCount);
      setEvents((prev) => [...prev.slice(-4), data]);

      if (data.stage === "completed" && data.formId) {
        setTimeout(() => onCompleted(data.formId!), 450);
      }
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`form-builder-${taskId}`);
      pusher.disconnect();
    };
  }, [taskId, onCompleted, onFailed]);

  const activeIdx = STAGE_INDEX[currentStage] ?? 0;
  const mins = Math.floor(elapsed / 60);
  const secs = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-stone-200/80 bg-white p-8 shadow-[0_8px_30px_rgba(8,27,42,0.06)]">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Sparkles className="size-5 animate-pulse" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">
              {liveTitle ?? "Crafting your draft form"}
            </h2>
            <span className="shrink-0 text-xs font-medium text-stone-500 tabular-nums">
              {progress}%
            </span>
          </div>
          <p className="mt-0.5 text-sm text-stone-600">
            {currentMessage}
            {liveCount && currentStage === "qa_review" ? "" : ""}
          </p>
        </div>
      </div>

      {/* Smooth progress bar */}
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-stone-100">
        <div
          className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Live checklist */}
      <ul className="mt-6 space-y-2">
        {ORDERED_STAGES.map((stage, idx) => {
          const isDone = activeIdx > idx;
          const isCurrent = activeIdx === idx;

          return (
            <li
              key={stage.key}
              className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs transition-colors ${
                isCurrent
                  ? "bg-primary/[0.045] font-medium text-stone-900"
                  : isDone
                    ? "text-stone-600"
                    : "text-stone-400"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {isDone ? (
                  <Check className="size-3.5 shrink-0 text-emerald-600 stroke-[2.5]" />
                ) : isCurrent ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                ) : (
                  <span className="size-3.5 shrink-0 rounded-full border border-stone-200" />
                )}
                <span>{stage.label}</span>
              </div>

              {stage.key === "drafting" && liveCount && isDone && (
                <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 tabular-nums">
                  {liveCount} questions
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {/* Subtle live feed */}
      {events.length > 0 && (
        <div className="mt-5 rounded-xl border border-stone-100 bg-stone-50/70 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium tracking-wider text-stone-400 uppercase">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Live activity
          </div>
          <ul className="space-y-1">
            {events.map((ev, i) => (
              <li
                key={`${ev.stage}-${i}`}
                className="truncate text-[11px] text-stone-600"
              >
                {ev.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer */}
      <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-4 text-[11px] text-stone-400 tabular-nums">
        <span>Elapsed {mins}:{secs}</span>
        <span className="truncate font-mono">{taskId}</span>
      </div>
    </div>
  );
}