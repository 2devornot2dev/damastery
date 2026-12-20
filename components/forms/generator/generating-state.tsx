// components/forms/generator/generating-state.tsx
"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";

const STAGES = [
  { label: "Reading source documents", atSeconds: 0 },
  { label: "Drafting structured questions", atSeconds: 6 },
  { label: "Running quality & wording review", atSeconds: 18 },
];

export function GeneratingState({ taskId }: { taskId: string }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const mins = Math.floor(elapsed / 60);
  const secs = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-stone-200/80 bg-white p-10 text-center shadow-[0_4px_24px_rgba(8,27,42,0.06)]">
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
        <Sparkles className="size-6 animate-pulse" />
      </div>

      <h2 className="text-xl font-semibold tracking-tight text-stone-900">
        Crafting your draft form
      </h2>
      <p className="mt-1.5 text-sm text-stone-500">
        You&apos;ll be redirected to the editor automatically as soon as it&apos;s ready.
      </p>

      <ul className="mx-auto mt-7 max-w-xs space-y-2.5 text-left">
        {STAGES.map((stage, idx) => {
          const nextStage = STAGES[idx + 1];
          const isDone = nextStage ? elapsed >= nextStage.atSeconds : false;
          const isCurrent = elapsed >= stage.atSeconds && !isDone;

          return (
            <li
              key={stage.label}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs transition-colors ${
                isCurrent
                  ? "bg-primary/[0.04] font-medium text-stone-900"
                  : isDone
                    ? "text-stone-500"
                    : "text-stone-400"
              }`}
            >
              {isDone ? (
                <Check className="size-3.5 shrink-0 text-emerald-600" />
              ) : isCurrent ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
              ) : (
                <span className="size-3.5 shrink-0 rounded-full border border-stone-200" />
              )}
              <span>{stage.label}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-7 flex items-center justify-center gap-3 border-t border-stone-100 pt-4 text-[11px] text-stone-400 tabular-nums">
        <span>
          Elapsed {mins}:{secs}
        </span>
        <span className="text-stone-300">·</span>
        <span className="truncate font-mono">{taskId}</span>
      </div>
    </div>
  );
}