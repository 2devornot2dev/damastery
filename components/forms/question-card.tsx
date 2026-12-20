// components/forms/question-card.tsx
"use client";

import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import { useFormEditor } from "@/context/form-context";
import type {
  FormQuestion,
  QuestionType,
} from "@/lib/validations/form-builder";

interface QuestionCardProps {
  question: FormQuestion;
  index: number;
  total: number;
}

export function QuestionCard({ question, index, total }: QuestionCardProps) {
  const {
    state,
    selectQuestion,
    updateQuestion,
    changeQuestionType,
    removeQuestion,
    duplicateQuestion,
    moveQuestion,
    addOption,
    updateOption,
    removeOption,
  } = useFormEditor();

  const isActive = state.activeQuestionId === question.id;
  const hasOptions =
    question.type === "multiple_choice" || question.type === "dropdown";

  return (
    <div
      onClick={() => selectQuestion(question.id)}
      className={`rounded-2xl border bg-white p-5 transition-[border-color,box-shadow] duration-150 ${
        isActive
          ? "border-primary ring-2 ring-primary/10 shadow-sm"
          : "border-stone-200/80 hover:border-stone-300"
      }`}
    >
      {/* Header row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
            Q{index + 1}
          </span>
          <select
            value={question.type}
            onChange={(e) =>
              changeQuestionType(question.id, e.target.value as QuestionType)
            }
            onClick={(e) => e.stopPropagation()}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700 focus:border-blue-500 focus:outline-none"
          >
            {QUESTION_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div
          className="flex items-center gap-1 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={index === 0}
            onClick={() => moveQuestion(question.id, "up")}
            className="rounded px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
            title="Move up"
          >
            ↑
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => moveQuestion(question.id, "down")}
            className="rounded px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
            title="Move down"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => duplicateQuestion(question.id)}
            className="rounded px-2 py-1 text-zinc-600 hover:bg-zinc-100"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => removeQuestion(question.id)}
            className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Question label */}
      <input
        type="text"
        value={question.label}
        onChange={(e) => updateQuestion(question.id, { label: e.target.value })}
        placeholder="Enter your question..."
        className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-900 focus:border-blue-500 focus:outline-none"
      />

      {/* Helper description */}
      <input
        type="text"
        value={question.description ?? ""}
        onChange={(e) =>
          updateQuestion(question.id, {
            description: e.target.value || null,
          })
        }
        placeholder="Optional helper text shown under the question"
        className="mt-2 w-full rounded-md border border-transparent bg-zinc-50 px-3 py-1.5 text-xs text-zinc-600 placeholder:text-zinc-400 focus:border-zinc-200 focus:bg-white focus:outline-none"
      />

      {/* Type-specific editor: Likert */}
      {question.type === "likert" && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3">
          <label className="text-xs text-zinc-600">
            <span className="mb-1 block font-medium">
              {question.scaleMin ?? 1} Label
            </span>
            <input
              type="text"
              value={question.scaleMinLabel ?? ""}
              onChange={(e) =>
                updateQuestion(question.id, { scaleMinLabel: e.target.value })
              }
              className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
            />
          </label>
          <label className="text-xs text-zinc-600">
            <span className="mb-1 block font-medium">
              {question.scaleMax ?? 5} Label
            </span>
            <input
              type="text"
              value={question.scaleMaxLabel ?? ""}
              onChange={(e) =>
                updateQuestion(question.id, { scaleMaxLabel: e.target.value })
              }
              className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
            />
          </label>
        </div>
      )}

      {/* Type-specific editor: Multiple choice / Dropdown */}
      {hasOptions && (
        <div className="mt-3 space-y-2 rounded-lg bg-zinc-50 p-3">
          <div className="text-xs font-medium text-zinc-600">Options</div>
          {(question.options ?? []).map((opt, optIdx) => (
            <div key={optIdx} className="flex items-center gap-2">
              <span className="w-5 text-center text-xs text-zinc-400">
                {question.type === "multiple_choice" ? "○" : `${optIdx + 1}.`}
              </span>
              <input
                type="text"
                value={opt}
                onChange={(e) =>
                  updateOption(question.id, optIdx, e.target.value)
                }
                className="flex-1 rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
              />
              <button
                type="button"
                disabled={(question.options?.length ?? 0) <= 2}
                onClick={() => removeOption(question.id, optIdx)}
                className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 disabled:opacity-30"
                title="Remove option"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => addOption(question.id)}
            className="mt-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            + Add option
          </button>
        </div>
      )}

      {/* Footer: required toggle + source citation from AI */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
        <label className="flex items-center gap-2 text-xs text-zinc-600">
          <input
            type="checkbox"
            checked={question.required}
            onChange={(e) =>
              updateQuestion(question.id, { required: e.target.checked })
            }
            className="rounded border-zinc-300"
          />
          Required
        </label>

        {(question.sourceDocumentTitle || question.sourceQuote) && (
          <div className="max-w-md truncate rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
            {question.sourceDocumentTitle && (
              <span className="font-semibold">
                {question.sourceDocumentTitle}:{" "}
              </span>
            )}
            {question.sourceQuote}
          </div>
        )}
      </div>
    </div>
  );
}
