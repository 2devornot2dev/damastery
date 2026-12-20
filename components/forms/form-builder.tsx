// components/forms/form-builder.tsx
"use client";

import { useEffect } from "react";
import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import { useFormEditor } from "@/context/form-context";
import { saveFormDraft, setFormStatus } from "@/lib/actions/form-actions";
import { QuestionCard } from "./question-card";
import { FormRenderer } from "./form-renderer";

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-amber-100 text-amber-800",
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  ARCHIVED: "bg-zinc-200 text-zinc-700",
};

export function FormBuilder() {
  const {
    state,
    setTitle,
    setDescription,
    addQuestion,
    setPreviewMode,
    setSaving,
    setPublishing,
    setError,
    markSaved,
    reset,
  } = useFormEditor();

  const { form, isDirty, isSaving, isPublishing, isPreviewMode, error } = state;

  // Warn before closing tab with unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  async function handleSave(): Promise<boolean> {
    setSaving(true);
    setError(null);
    const res = await saveFormDraft({
      id: form.id,
      title: form.title,
      description: form.description,
      questions: form.questions,
    });
    if (!res.ok) {
      setSaving(false);
      setError(res.error);
      return false;
    }
    markSaved(res.form);
    return true;
  }

  async function handleStatusChange(nextStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    setPublishing(true);
    setError(null);

    // Save unsaved edits before publishing
    if (isDirty) {
      const saved = await handleSave();
      if (!saved) {
        setPublishing(false);
        return;
      }
      setPublishing(true);
    }

    const res = await setFormStatus(form.id, nextStatus);
    if (!res.ok) {
      setPublishing(false);
      setError(res.error);
      return;
    }
    markSaved(res.form);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      {/* Top sticky toolbar */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              STATUS_BADGE[form.status] ?? STATUS_BADGE.DRAFT
            }`}
          >
            {form.status}
          </span>
          {isDirty ? (
            <span className="text-xs font-medium text-amber-600">
              Unsaved changes
            </span>
          ) : (
            <span className="text-xs text-zinc-400">All changes saved</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode(!isPreviewMode)}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {isPreviewMode ? "Back to Edit" : "Preview"}
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100"
            >
              Discard
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isPublishing || !isDirty}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-40"
          >
            {isSaving ? "Saving..." : "Save Draft"}
          </button>

          {form.status === "PUBLISHED" ? (
            <button
              type="button"
              onClick={() => handleStatusChange("DRAFT")}
              disabled={isPublishing || isSaving}
              className="rounded-lg bg-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-300 disabled:opacity-40"
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleStatusChange("PUBLISHED")}
              disabled={isPublishing || isSaving || form.questions.length === 0}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
            >
              {isPublishing ? "Publishing..." : "Publish"}
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* QA notes banner from qa.py */}
      {form.qaMeta && form.qaMeta.issues.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p className="font-semibold">
            QA review notes ({form.qaMeta.model ?? "qa"}):
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {form.qaMeta.issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main content */}
      {isPreviewMode ? (
        <FormRenderer
          title={form.title}
          description={form.description}
          questions={form.questions}
          isPreview
        />
      ) : (
        <div className="space-y-4">
          {/* Form header card */}
          <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-5">
            <input
              type="text"
              value={form.title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Form title"
              className="w-full text-xl font-semibold text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Form description shown to respondents..."
              className="w-full resize-none text-sm text-zinc-600 placeholder:text-zinc-400 focus:outline-none"
            />
          </div>

          {/* Question list */}
          <div className="space-y-3">
            {form.questions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                question={q}
                index={idx}
                total={form.questions.length}
              />
            ))}
          </div>

          {/* Add question bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4">
            <span className="mr-1 text-xs font-medium text-zinc-500">
              Add question:
            </span>
            {QUESTION_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => addQuestion(opt.value)}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-blue-400 hover:text-blue-700"
              >
                + {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}