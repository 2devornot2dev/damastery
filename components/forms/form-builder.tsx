// components/forms/form-builder.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Eye,
  ListChecks,
  Pencil,
  Plus,
  SlidersHorizontal,
  Type,
  X,
} from "lucide-react";
import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import { useFormEditor } from "@/context/form-context";
import { saveFormDraft, setFormStatus } from "@/lib/actions/form-actions";
import type { QuestionType } from "@/lib/validations/form-builder";
import { QUESTION_TYPE_META } from "./generator/generator-config";
import { QuestionCard } from "./question-card";
import { FormRenderer } from "./form-renderer";

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "border-amber-200/80 bg-amber-50 text-amber-800",
  PUBLISHED: "border-emerald-200/80 bg-emerald-50 text-emerald-800",
  ARCHIVED: "border-stone-200 bg-stone-100 text-stone-600",
};

const TYPE_ICON: Record<QuestionType, React.ReactNode> = {
  likert: <SlidersHorizontal className="size-4" />,
  multiple_choice: <ListChecks className="size-4" />,
  dropdown: <ChevronDown className="size-4" />,
  text_input: <Type className="size-4" />,
};

export function FormBuilder() {
  const {
    state,
    setTitle,
    setDescription,
    addQuestion,
    selectQuestion,
    setPreviewMode,
    setSaving,
    setPublishing,
    setError,
    markSaved,
    reset,
  } = useFormEditor();

  const {
    form,
    activeQuestionId,
    isDirty,
    isSaving,
    isPublishing,
    isPreviewMode,
    error,
  } = state;

  const [isPickingType, setIsPickingType] = useState(false);

  const questionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const scrollToActiveRef = useRef(false);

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

  // Escape closes the quick-type picker
  useEffect(() => {
    if (!isPickingType) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsPickingType(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPickingType]);

  // Smooth-scroll to the quick-type picker once it mounts
  useEffect(() => {
    if (!isPickingType || isPreviewMode) return;
    const frame = requestAnimationFrame(() => {
      pickerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [isPickingType, isPreviewMode]);

  // Smooth-scroll to newly added question once rendered in DOM
  useEffect(() => {
    if (!scrollToActiveRef.current || !activeQuestionId) return;
    scrollToActiveRef.current = false;
    const frame = requestAnimationFrame(() => {
      questionRefs.current[activeQuestionId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeQuestionId, form.questions.length]);

  function handleOpenPicker() {
    if (isPreviewMode) setPreviewMode(false);
    setIsPickingType(true);
  }

  function handlePickType(type: QuestionType) {
    setIsPickingType(false);
    scrollToActiveRef.current = true;
    addQuestion(type);
  }

  function handleJumpToQuestion(id: string) {
    if (isPreviewMode) {
      scrollToActiveRef.current = true;
      setPreviewMode(false);
      selectQuestion(id);
      return;
    }
    selectQuestion(id);
    questionRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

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

  async function handleStatusChange(
    nextStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED",
  ) {
    setPublishing(true);
    setError(null);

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
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-24">
      {/* Top sticky toolbar */}
      <div className="sticky top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/95 px-4 py-3 shadow-[0_2px_12px_rgba(8,27,42,0.06)] backdrop-blur">
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${
              STATUS_BADGE[form.status] ?? STATUS_BADGE.DRAFT
            }`}
          >
            {form.status}
          </span>
          <span className="text-xs text-stone-500 tabular-nums">
            {form.questions.length}{" "}
            {form.questions.length === 1 ? "question" : "questions"}
          </span>
          <span className="hidden text-stone-300 sm:inline">·</span>
          {isDirty ? (
            <span className="hidden text-xs font-medium text-amber-600 sm:inline">
              Unsaved changes
            </span>
          ) : (
            <span className="hidden text-xs text-stone-400 sm:inline">
              All changes saved
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenPicker}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-xs transition hover:bg-primary/90"
          >
            <Plus className="size-3.5 stroke-[2.5]" />
            Add Question
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode(!isPreviewMode)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
          >
            {isPreviewMode ? (
              <>
                <Pencil className="size-3.5" />
                Edit
              </>
            ) : (
              <>
                <Eye className="size-3.5" />
                Preview
              </>
            )}
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
            >
              Discard
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isPublishing || !isDirty}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSaving ? "Saving…" : "Save Draft"}
          </button>

          {form.status === "PUBLISHED" ? (
            <button
              type="button"
              onClick={() => handleStatusChange("DRAFT")}
              disabled={isPublishing || isSaving}
              className="rounded-lg bg-stone-200 px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-300 disabled:opacity-40"
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleStatusChange("PUBLISHED")}
              disabled={isPublishing || isSaving || form.questions.length === 0}
              className="rounded-lg border border-stone-900 bg-stone-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPublishing ? "Publishing…" : "Publish"}
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* QA notes banner from qa.py */}
      {form.qaMeta && form.qaMeta.issues.length > 0 && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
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

      {/* Preview Mode vs Editor + Mini Sidebar */}
      {isPreviewMode ? (
        <FormRenderer
          title={form.title}
          description={form.description}
          questions={form.questions}
          isPreview
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Desktop sticky mini sidebar */}
          <aside className="hidden lg:sticky lg:top-24 lg:block">
            <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(8,27,42,0.04)]">
              <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                <span className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">
                  Outline
                </span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 tabular-nums">
                  {form.questions.length}
                </span>
              </div>

              {form.questions.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-stone-400">
                  No questions yet. Click <strong>Add Question</strong> above.
                </p>
              ) : (
                <ul className="max-h-[calc(100vh-14rem)] space-y-1 overflow-y-auto p-2">
                  {form.questions.map((q, idx) => {
                    const isActive = activeQuestionId === q.id;
                    const meta = QUESTION_TYPE_META[q.type];
                    return (
                      <li key={q.id}>
                        <button
                          type="button"
                          onClick={() => handleJumpToQuestion(q.id)}
                          className={`group flex w-full flex-col gap-1 rounded-xl px-2.5 py-2 text-left ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "bg-transparent hover:bg-stone-100/70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-[11px] font-semibold tabular-nums ${
                                  isActive
                                    ? "text-primary-foreground"
                                    : "text-stone-900"
                                }`}
                              >
                                Q{idx + 1}
                              </span>
                              <span
                                className={`font-mono text-[10px] ${
                                  isActive
                                    ? "text-primary-foreground/65"
                                    : "text-stone-400"
                                }`}
                              >
                                {q.id}
                              </span>
                            </div>

                            <span
                              className={`rounded border px-1.5 py-px text-[9px] font-semibold tracking-wide uppercase ${
                                isActive
                                  ? "border-white/20 bg-white/10 text-white"
                                  : meta.badgeClass
                              }`}
                            >
                              {meta.label}
                            </span>
                          </div>

                          <p
                            className={`truncate text-xs ${
                              isActive
                                ? "text-primary-foreground/90"
                                : "text-stone-600 group-hover:text-stone-900"
                            }`}
                          >
                            {q.label || "Untitled question"}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="border-t border-stone-100 p-2">
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-primary hover:bg-primary/[0.03] hover:text-primary"
                >
                  <Plus className="size-3.5" />
                  Add question
                </button>
              </div>
            </div>
          </aside>

          {/* Main editor column */}
          <div className="space-y-4">
            {/* Mobile horizontal jump strip */}
            {form.questions.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
                {form.questions.map((q, idx) => {
                  const isActive = activeQuestionId === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleJumpToQuestion(q.id)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition ${
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-stone-200 bg-white text-stone-600"
                      }`}
                    >
                      Q{idx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Form header card */}
            <div className="space-y-2 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(8,27,42,0.04)]">
              <input
                type="text"
                value={form.title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Form title"
                className="w-full text-2xl font-bold tracking-tight text-stone-900 placeholder:text-stone-300 focus:outline-none"
              />
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Form description shown to respondents..."
                className="w-full resize-none text-sm leading-relaxed text-stone-600 placeholder:text-stone-400 focus:outline-none"
              />
            </div>

            {/* Question cards */}
            <div className="space-y-3">
              {form.questions.map((q, idx) => (
                <div
                  key={q.id}
                  ref={(el) => {
                    questionRefs.current[q.id] = el;
                  }}
                  className="scroll-mt-24"
                >
                  <QuestionCard
                    question={q}
                    index={idx}
                    total={form.questions.length}
                  />
                </div>
              ))}
            </div>

            {/* Empty state when no questions and picker not open */}
            {form.questions.length === 0 && !isPickingType && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center">
                <p className="text-sm font-medium text-stone-800">
                  Your form has no questions yet
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Click below to choose your first question type.
                </p>
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-xs transition hover:bg-primary/90"
                >
                  <Plus className="size-3.5" />
                  Add first question
                </button>
              </div>
            )}

            {/* Quick-type picker state (shown when user clicks Add Question) */}
            {isPickingType && (
              <div
                ref={pickerRef}
                className="scroll-mt-24 rounded-2xl border-2 border-primary/25 bg-white p-5 shadow-[0_8px_24px_rgba(8,27,42,0.08)]"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900">
                      Choose a question type
                    </h3>
                    <p className="text-xs text-stone-500">
                      Select the format for Q{form.questions.length + 1}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPickingType(false)}
                    className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                    aria-label="Cancel adding question"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {QUESTION_TYPE_OPTIONS.map((opt) => {
                    const meta = QUESTION_TYPE_META[opt.value];
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handlePickType(opt.value)}
                        className="group flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/50 p-3.5 text-left transition hover:border-primary hover:bg-white hover:shadow-xs"
                      >
                        <span
                          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                        >
                          {TYPE_ICON[opt.value]}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-900 group-hover:text-primary">
                            {opt.label}
                          </p>
                          <p className="mt-0.5 text-xs text-stone-500">
                            {opt.shortDesc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
