// components/forms/form-generator.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import {
  createDocumentUploadUrl,
  deleteDocument,
  finalizeDocumentUpload,
  type DocumentListItem,
} from "@/lib/actions/document-actions";
import {
  buildFormTask,
  getFormBuilderTaskStatus,
} from "@/lib/actions/task-actions";
import {
  MAX_DOCUMENTS_PER_BUILD,
  MAX_TOTAL_DOCUMENT_CHARS,
  type QuestionType,
} from "@/lib/validations/form-builder";

interface FormGeneratorProps {
  initialDocuments: DocumentListItem[];
}

export function FormGenerator({ initialDocuments }: FormGeneratorProps) {
  const router = useRouter();

  const [documents, setDocuments] = useState<DocumentListItem[]>(initialDocuments);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [titleHint, setTitleHint] = useState("");
  const [instructions, setInstructions] = useState("");
  const [targetQuestionCount, setTargetQuestionCount] = useState<number>(8);
  const [allowedTypes, setAllowedTypes] = useState<QuestionType[]>([
    "likert",
    "multiple_choice",
    "dropdown",
    "text_input",
  ]);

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

  function toggleDocument(id: string) {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= MAX_DOCUMENTS_PER_BUILD) {
        setError(`You can select up to ${MAX_DOCUMENTS_PER_BUILD} documents per build.`);
        return prev;
      }
      return [...prev, id];
    });
  }

  function toggleQuestionType(type: QuestionType) {
    setAllowedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploading(true);
    setError(null);

    try {
      // 1. Ask server for presigned S3 PUT URL
      const presigned = await createDocumentUploadUrl({
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        size: file.size,
      });

      if (!presigned.ok) {
        setError(presigned.error);
        return;
      }

      // 2. Upload straight from browser -> S3
      const uploadRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });

      if (!uploadRes.ok) {
        setError("Failed to upload file to storage. Check S3 CORS settings.");
        return;
      }

      // 3. Server extracts text + saves Document row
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

  async function handleDeleteDoc(id: string) {
    setError(null);
    await deleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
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
          Upload or select source documents, describe what you need, and edit the
          generated draft before publishing.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: Documents */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">1. Source documents</h2>
              <p className="text-sm text-muted-foreground">
                Select up to {MAX_DOCUMENTS_PER_BUILD} files (PDF, DOCX, TXT, MD).
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted">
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
            <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              <FileText className="mb-2 size-6 opacity-50" />
              Upload a document to get started.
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
                      className={`flex size-5 shrink-0 items-center justify-center rounded border ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30"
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
                        {doc.fileName}
                        {doc.pageCount ? ` · ${doc.pageCount} pages` : ""} ·{" "}
                        {doc.charCount.toLocaleString()} chars
                      </p>
                    </button>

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

          {/* Character budget bar */}
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">
                Selected text budget ({selectedIds.length}/{MAX_DOCUMENTS_PER_BUILD} docs)
              </span>
              <span
                className={
                  isOverCharLimit ? "font-semibold text-red-600" : "text-muted-foreground"
                }
              >
                {totalChars.toLocaleString()} /{" "}
                {MAX_TOTAL_DOCUMENT_CHARS.toLocaleString()} chars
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

        {/* Right: Settings */}
        <aside className="space-y-5 rounded-xl border bg-card p-5 lg:sticky lg:top-6">
          <h2 className="font-semibold">2. Form instructions</h2>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Title hint (optional)</span>
            <input
              type="text"
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
              placeholder="e.g., Employee Pulse Check"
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
              onChange={(e) => setTargetQuestionCount(Number(e.target.value) || 8)}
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
                    onClick={() => toggleQuestionType(opt.value)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Instructions (optional)</span>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Focus on manager feedback, keep tone friendly, include mostly 1-5 scale questions..."
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>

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
        </aside>
      </div>
    </form>
  );
}