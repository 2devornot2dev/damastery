// components/forms/form-generator.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import {
  createDocumentUploadUrl,
  deleteDocument,
  finalizeDocumentUpload,
  getDocumentViewUrl,
  type DocumentListItem,
} from "@/lib/actions/document-actions";
import { previewFormAction } from "@/lib/actions/preview-form-action";
import {
  buildFormTask,
  getFormBuilderTaskStatus,
} from "@/lib/actions/task-actions";
import {
  MAX_DOCUMENTS_PER_BUILD,
  MAX_TOTAL_DOCUMENT_CHARS,
  type FormPreview,
  type QuestionType,
} from "@/lib/validations/form-builder";

const CHARS_PER_PAGE = 3000;
const MAX_EST_PAGES = Math.round(MAX_TOTAL_DOCUMENT_CHARS / CHARS_PER_PAGE);

interface PromptPreset {
  id: string;
  label: string;
  titleHint: string;
  questionCount: number;
  allowedTypes: QuestionType[];
  instructions: string;
}

const PROMPT_PRESETS: PromptPreset[] = [
  {
    id: "client-intake",
    label: "Client Intake",
    titleHint: "New Client Intake & Coaching Goals",
    questionCount: 10,
    allowedTypes: ["likert", "multiple_choice", "dropdown", "text_input"],
    instructions:
      "Create a warm, welcoming intake form covering coaching scope/boundaries, current challenges, 90-day goals, and preferred coaching cadence/style. Use 1–5 scale questions for readiness and confidence, multiple choice/dropdown for preferences, and short open-ended prompts for goals.",
  },
  {
    id: "safety-check",
    label: "Safety Check-In",
    titleHint: "Client Wellbeing & Safety Screening",
    questionCount: 8,
    allowedTypes: ["likert", "multiple_choice", "text_input"],
    instructions:
      "Focus on emotional safety, stress bandwidth, current support systems, and whether clinical care or crisis resources are needed. Keep language calm, non-judgmental, and clearly non-clinical.",
  },
  {
    id: "burnout-readiness",
    label: "Readiness & Burnout",
    titleHint: "Readiness & Burnout Self-Assessment",
    questionCount: 8,
    allowedTypes: ["likert", "text_input"],
    instructions:
      "Create mostly 1–5 scale self-assessment questions measuring emotional regulation, stress triggers, boundaries, and personal accountability, plus 1–2 short reflection questions.",
  },
  {
    id: "session-feedback",
    label: "Session Feedback",
    titleHint: "Post-Session Reflection & Feedback",
    questionCount: 6,
    allowedTypes: ["likert", "dropdown", "text_input"],
    instructions:
      "Keep it concise and quick to complete. Ask about clarity, feeling supported, biggest takeaway, and preferred focus for the next session.",
  },
];

function formatPages(chars: number): string {
  if (chars === 0) return "0 pages";
  const pages = chars / CHARS_PER_PAGE;
  return pages < 1 ? "< 1 page" : `~${pages.toFixed(1).replace(/\.0$/, "")} pages`;
}

interface FormGeneratorProps {
  initialDocuments: DocumentListItem[];
}

export function FormGenerator({ initialDocuments }: FormGeneratorProps) {
  const router = useRouter();

  const [documents, setDocuments] = useState<DocumentListItem[]>(initialDocuments);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showDefaultRules, setShowDefaultRules] = useState(false);
  const [titleHint, setTitleHint] = useState("");
  const [instructions, setInstructions] = useState("");
  const [targetQuestionCount, setTargetQuestionCount] = useState<number>(8);
  const [allowedTypes, setAllowedTypes] = useState<QuestionType[]>([
    "likert",
    "multiple_choice",
    "dropdown",
    "text_input",
  ]);

  const [preview, setPreview] = useState<FormPreview | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalChars = documents
    .filter((d) => selectedIds.includes(d.id))
    .reduce((sum, d) => sum + d.charCount, 0);
  const isOverCharLimit = totalChars > MAX_TOTAL_DOCUMENT_CHARS;

  // Poll SystemTask in Postgres every 3s while Lambda runs
  useEffect(() => {
    if (!activeTaskId) return;

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const res = await getFormBuilderTaskStatus(activeTaskId);
        if (cancelled) return;

        if (res.status === "COMPLETED") {
          clearInterval(interval);
          router.push(`/admin/forms/${res.formId}/edit`);
        } else if (res.status === "FAILED") {
          clearInterval(interval);
          setActiveTaskId(null);
          setError(res.error ?? "Form generation failed.");
        }
      } catch {
        // Ignore transient network hiccup and retry on next tick
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeTaskId, router]);

  function applyPreset(preset: PromptPreset) {
    setActivePresetId(preset.id);
    setTitleHint(preset.titleHint);
    setTargetQuestionCount(preset.questionCount);
    setAllowedTypes(preset.allowedTypes);
    setInstructions(preset.instructions);
    setError(null);
  }

  function addTopicToInstructions(topic: string) {
    setActivePresetId(null);
    setInstructions((prev) =>
      prev.trim() ? `${prev.trim()}\n- Focus on: ${topic}` : `Focus on: ${topic}`
    );
  }

  function toggleDocument(id: string) {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((item) => item !== id);
        if (next.length === 0) setPreview(null);
        return next;
      }
      if (prev.length >= MAX_DOCUMENTS_PER_BUILD) {
        setError(`You can select up to ${MAX_DOCUMENTS_PER_BUILD} documents per build.`);
        return prev;
      }
      return [...prev, id];
    });
  }

  function toggleQuestionType(type: QuestionType) {
    setActivePresetId(null);
    setAllowedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  }

  async function processFile(file: File) {
    setIsUploading(true);
    setError(null);

    try {
      const presigned = await createDocumentUploadUrl({
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        size: file.size,
      });

      if (!presigned.ok) {
        setError(presigned.error);
        return;
      }

      const uploadRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });

      if (!uploadRes.ok) {
        setError("Failed to upload file to storage. Check S3 CORS settings.");
        return;
      }

      const finalized = await finalizeDocumentUpload({
        storageKey: presigned.storageKey,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
      });

      if (!finalized.ok) {
        setError(finalized.error);
        return;
      }

      setDocuments((prev) => [finalized.document, ...prev]);
      setSelectedIds((prev) =>
        prev.length < MAX_DOCUMENTS_PER_BUILD
          ? [...prev, finalized.document.id]
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processFile(file);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  }

  async function handleViewDoc(id: string) {
    setOpeningDocId(id);
    setError(null);
    try {
      const res = await getDocumentViewUrl(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningDocId(null);
    }
  }

  async function handleDeleteDoc(id: string) {
    setError(null);
    await deleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    setSelectedIds((prev) => {
      const next = prev.filter((item) => item !== id);
      if (next.length === 0) setPreview(null);
      return next;
    });
  }

  async function handlePreview() {
    if (selectedIds.length === 0 || isOverCharLimit) return;

    setIsPreviewing(true);
    setError(null);

    const res = await previewFormAction({
      documentIds: selectedIds,
      instructions,
      titleHint: titleHint.trim() || undefined,
      allowedTypes,
    });

    setIsPreviewing(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setPreview(res.preview);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (selectedIds.length === 0 || isOverCharLimit) return;

    setIsStarting(true);
    setError(null);

    const res = await buildFormTask({
      documentIds: selectedIds,
      instructions,
      titleHint: titleHint.trim() || undefined,
      targetQuestionCount,
      allowedTypes,
    });

    setIsStarting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setActiveTaskId(res.taskId);
  }

  if (activeTaskId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-xl border bg-card p-10 text-center">
        <Loader2 className="mb-4 size-8 animate-spin text-primary" />
        <h2 className="text-lg font-semibold">Generating your draft form…</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Reading your documents, drafting questions, and running QA review.
          You&apos;ll be redirected to the editor automatically when it&apos;s ready.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Task ID: {activeTaskId}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleGenerate} className="space-y-6">
      <header className="flex flex-col gap-2">
        <Link
          href="/admin/forms"
          className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to forms
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Generate Form with AI</h1>
        <p className="text-muted-foreground">
          Draft form questions from your coaching documents, then review and edit
          every question before publishing.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Left column: Document Library + Live Preview */}
        <div className="space-y-6">
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`space-y-4 rounded-xl border p-5 transition-colors ${
              isDragging ? "border-primary bg-primary/5" : "bg-card"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">1. Source documents</h2>
                <p className="text-sm text-muted-foreground">
                  Saved document library — drag &amp; drop or upload up to{" "}
                  {MAX_DOCUMENTS_PER_BUILD} files (PDF, DOCX, TXT, MD).
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted">
                {isUploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" />
                )}
                {isUploading ? "Processing…" : "Upload file"}
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv"
                  disabled={isUploading}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {documents.length === 0 ? (
              <div className="flex min-h-44 flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                <FileText className="mb-2 size-6 opacity-50" />
                <p className="font-medium text-foreground">
                  Drop a PDF, DOCX, or TXT file here
                </p>
                <p className="mt-1 text-xs">
                  Files stay saved here so you can reuse them for future forms.
                </p>
              </div>
            ) : (
              <ul className="divide-y rounded-lg border">
                {documents.map((doc) => {
                  const isSelected = selectedIds.includes(doc.id);
                  return (
                    <li
                      key={doc.id}
                      className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                        isSelected ? "bg-primary/5" : "hover:bg-muted/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleDocument(doc.id)}
                        className={`flex size-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/30 bg-background"
                        }`}
                      >
                        {isSelected && <Check className="size-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleDocument(doc.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium">{doc.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {doc.fileName} ·{" "}
                          {doc.pageCount
                            ? `${doc.pageCount} ${doc.pageCount === 1 ? "page" : "pages"}`
                            : formatPages(doc.charCount)}
                        </p>
                      </button>

                      {doc.storageKey && (
                        <button
                          type="button"
                          onClick={() => handleViewDoc(doc.id)}
                          disabled={openingDocId === doc.id}
                          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                          title="View original document"
                        >
                          {openingDocId === doc.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                        title="Delete document"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Friendly page-based budget bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">
                  Selected ({selectedIds.length}/{MAX_DOCUMENTS_PER_BUILD} docs)
                </span>
                <span
                  className={
                    isOverCharLimit
                      ? "font-semibold text-red-600"
                      : "text-muted-foreground"
                  }
                >
                  {formatPages(totalChars)} / ~{MAX_EST_PAGES} pages max
                  <span className="ml-1.5 opacity-60">
                    ({totalChars.toLocaleString()} chars)
                  </span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full transition-all ${
                    isOverCharLimit ? "bg-red-500" : "bg-primary"
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      (totalChars / MAX_TOTAL_DOCUMENT_CHARS) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </section>

          {/* Fast Live Preview */}
          {preview && (
            <section className="space-y-4 rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    Live preview: {preview.suggestedTitle}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {preview.angleSummary}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Not saved yet
                </span>
              </div>

              {preview.detectedTopics.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Topics found (click one to add to your prompt):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.detectedTopics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => addTopicToInstructions(topic)}
                        className="rounded-full border bg-background px-2.5 py-1 text-xs transition-colors hover:border-primary hover:text-primary"
                      >
                        + {topic}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <ul className="space-y-2.5">
                {preview.sampleQuestions.map((q, idx) => (
                  <li key={idx} className="rounded-lg border bg-background p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        {q.type.replace("_", " ")}
                      </span>
                      {q.whyFromDoc && (
                        <span className="truncate text-[11px] text-muted-foreground">
                          From: {q.whyFromDoc}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium">{q.label}</p>
                    {q.detail && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {q.detail}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right: Prompt & Settings */}
        <aside className="space-y-5 rounded-xl border bg-card p-5 lg:sticky lg:top-6">
          <div>
            <h2 className="font-semibold">2. Prompt &amp; settings</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pick a quick preset or write your own guidance below.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            {PROMPT_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Title hint (optional)</span>
            <input
              type="text"
              value={titleHint}
              onChange={(e) => {
                setActivePresetId(null);
                setTitleHint(e.target.value);
              }}
              placeholder="e.g., Client Safety & Readiness Check-In"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Target question count</span>
            <input
              type="number"
              min={3}
              max={40}
              value={targetQuestionCount}
              onChange={(e) => {
                setActivePresetId(null);
                setTargetQuestionCount(Number(e.target.value) || 8);
              }}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>

          <div className="space-y-2 text-sm">
            <span className="font-medium">Allowed question types</span>
            <div className="grid grid-cols-2 gap-2">
              {QUESTION_TYPE_OPTIONS.map((opt) => {
                const active = allowedTypes.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleQuestionType(opt.value)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="size-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Prompt / instructions (optional)</span>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => {
                setActivePresetId(null);
                setInstructions(e.target.value);
              }}
              placeholder="e.g., Focus on coaching boundaries, emotional readiness, and safety screening. Use a warm, supportive tone."
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>

          {/* Read-only collapsible summary of built-in prompt */}
          <div className="rounded-lg border bg-muted/40">
            <button
              type="button"
              onClick={() => setShowDefaultRules((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <span>What the AI does automatically</span>
              <ChevronDown
                className={`size-3.5 transition-transform ${
                  showDefaultRules ? "rotate-180" : ""
                }`}
              />
            </button>
            {showDefaultRules && (
              <ul className="space-y-1 border-t px-3 py-2.5 text-xs text-muted-foreground">
                <li>• Reads your selected documents and drafts neutral, clear questions.</li>
                <li>• Uses only the question types checked above.</li>
                <li>• Cites the source document &amp; quote for each question when grounded.</li>
                <li>• Runs a second QA pass to remove duplicates and fix vague wording.</li>
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handlePreview}
              disabled={
                selectedIds.length === 0 ||
                isOverCharLimit ||
                isPreviewing ||
                isStarting
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
            >
              {isPreviewing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Eye className="size-4" />
              )}
              {isPreviewing
                ? "Previewing…"
                : preview
                  ? "Refresh Preview"
                  : "Preview Sample Questions"}
            </button>

            <button
              type="submit"
              disabled={selectedIds.length === 0 || isOverCharLimit || isStarting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isStarting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {isStarting ? "Starting…" : "Generate Form Draft"}
            </button>

            <p className="text-center text-[11px] text-muted-foreground">
              Creates a private <strong>Draft</strong> — nothing is published until
              you review and edit every question.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}