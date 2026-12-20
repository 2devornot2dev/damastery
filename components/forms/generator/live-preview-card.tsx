// components/forms/generator/live-preview-card.tsx
"use client";

import { Check, Eye, Plus, Sparkles } from "lucide-react";
import type { FormPreview } from "@/lib/validations/form-builder";
import { QUESTION_TYPE_META } from "./generator-config";

interface LivePreviewCardProps {
  preview: FormPreview | null;
  selectedTopics: string[];
  isPreviewing: boolean;
  hasDocuments: boolean;
  onToggleTopic: (topic: string) => void;
}

export function LivePreviewCard({
  preview,
  selectedTopics,
  isPreviewing,
  hasDocuments,
  onToggleTopic,
}: LivePreviewCardProps) {
  if (!preview) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-300/90 bg-white/60 p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-[11px] font-semibold tracking-wider text-stone-500 tabular-nums">
            03
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold tracking-tight text-stone-800">
              Live preview
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              {hasDocuments
                ? "Click Preview Sample Questions on the right to see detected topics and example wording before running the full draft."
                : "Select a document first, then preview sample questions to steer the tone and focus before saving anything."}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-stone-200/80 bg-white px-2.5 py-1 text-[11px] text-stone-500">
              <Eye className="size-3" />
              Fast preview · nothing saved until you generate
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`rounded-2xl border border-stone-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(8,27,42,0.04)] transition-opacity ${
        isPreviewing ? "opacity-60" : "opacity-100"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-semibold tracking-wider text-primary-foreground tabular-nums">
            03
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-stone-900">
                {preview.suggestedTitle}
              </h2>
              <span className="rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-medium tracking-wide text-stone-500 uppercase">
                Preview only
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-600">
              {preview.angleSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Toggleable topics */}
      {preview.detectedTopics.length > 0 && (
        <div className="py-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-700">
              Topics found in your document
            </p>
            <span className="text-[11px] text-stone-500 tabular-nums">
              {selectedTopics.length > 0
                ? `${selectedTopics.length} prioritized`
                : "Click any to prioritize"}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {preview.detectedTopics.map((topic) => {
              const active = selectedTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleTopic(topic)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-white"
                  }`}
                >
                  {active ? (
                    <Check className="size-3 stroke-[2.5]" />
                  ) : (
                    <Plus className="size-3 text-stone-400" />
                  )}
                  {topic}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sample question cards */}
      <div className="space-y-3 border-t border-stone-100 pt-5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-stone-400 uppercase">
          <Sparkles className="size-3" />
          Sample questions
        </div>

        <ul className="space-y-2.5">
          {preview.sampleQuestions.map((q, idx) => {
            const meta = QUESTION_TYPE_META[q.type];
            return (
              <li
                key={idx}
                className="rounded-xl border border-stone-200/80 bg-stone-50/50 p-4 transition-colors hover:border-stone-300/90 hover:bg-white"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  {q.whyFromDoc && (
                    <span className="max-w-md truncate text-[11px] text-stone-500">
                      {q.whyFromDoc}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-snug font-medium text-stone-900">
                  {q.label}
                </p>

                {q.detail && (
                  <p className="mt-1.5 text-xs text-stone-500">{q.detail}</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}