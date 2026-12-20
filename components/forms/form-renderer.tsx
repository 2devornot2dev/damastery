// components/forms/form-renderer.tsx
"use client";

import { useState } from "react";
import type { FormQuestion } from "@/lib/validations/form-builder";

interface FormRendererProps {
  title: string;
  description?: string;
  questions: FormQuestion[];
  isPreview?: boolean;
  onSubmit?: (answers: Record<string, string | number>) => Promise<void> | void;
}

export function FormRenderer({
  title,
  description,
  questions,
  isPreview = false,
  onSubmit,
}: FormRendererProps) {
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitting, setSubmitting] = useState(false);

  const setAnswer = (id: string, value: string | number) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPreview || !onSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit(answers);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      <div className="border-b border-zinc-100 pb-4">
        {isPreview && (
          <span className="mb-2 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
            Preview Mode — submissions disabled
          </span>
        )}
        <h2 className="text-xl font-semibold text-zinc-900">
          {title || "Untitled Form"}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-zinc-600">{description}</p>
        )}
      </div>

      {questions.map((q, idx) => (
        <div key={q.id} className="space-y-2">
          <label className="block text-sm font-medium text-zinc-900">
            {idx + 1}. {q.label}
            {q.required && <span className="ml-1 text-red-500">*</span>}
          </label>
          {q.description && (
            <p className="text-xs text-zinc-500">{q.description}</p>
          )}

          {q.type === "text_input" && (
            <input
              type="text"
              required={!isPreview && q.required}
              value={String(answers[q.id] ?? "")}
              onChange={(e) => setAnswer(q.id, e.target.value)}
              placeholder="Your answer..."
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          )}

          {q.type === "dropdown" && (
            <select
              required={!isPreview && q.required}
              value={String(answers[q.id] ?? "")}
              onChange={(e) => setAnswer(q.id, e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">Select an option...</option>
              {(q.options ?? []).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}

          {q.type === "multiple_choice" && (
            <div className="space-y-2">
              {(q.options ?? []).map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-50"
                >
                  <input
                    type="radio"
                    name={q.id}
                    value={opt}
                    required={!isPreview && q.required}
                    checked={answers[q.id] === opt}
                    onChange={() => setAnswer(q.id, opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          )}

          {q.type === "likert" && (() => {
            const min = q.scaleMin ?? 1;
            const max = q.scaleMax ?? 5;
            const steps = Array.from(
              { length: max - min + 1 },
              (_, i) => min + i
            );
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  {steps.map((val) => {
                    const selected = answers[q.id] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAnswer(q.id, val)}
                        className={`flex-1 rounded-lg border py-2 text-sm font-medium transition ${
                          selected
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] text-zinc-500">
                  <span>{q.scaleMinLabel ?? "Strongly Disagree"}</span>
                  <span>{q.scaleMaxLabel ?? "Strongly Agree"}</span>
                </div>
              </div>
            );
          })()}
        </div>
      ))}

      {!isPreview && (
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Form"}
          </button>
        </div>
      )}
    </form>
  );
}