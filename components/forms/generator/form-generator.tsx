// components/forms/generator/form-generator.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
import { compileInstructions, type PromptPreset } from "./generator-config";
import { GeneratingState } from "./generating-state";
import { LivePreviewCard } from "./live-preview-card";
import { PromptSettingsPanel } from "./prompt-settings-panel";
import { SourceDocumentsCard } from "./source-documents-card";

interface FormGeneratorProps {
  initialDocuments: DocumentListItem[];
}

export function FormGenerator({ initialDocuments }: FormGeneratorProps) {
  const router = useRouter();

  const [documents, setDocuments] = useState<DocumentListItem[]>(initialDocuments);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [titleHint, setTitleHint] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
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
  const canRun = selectedIds.length > 0 && !isOverCharLimit;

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
        // Retry on next tick
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeTaskId, router]);

  function resetPreviewIfEmpty(nextIds: string[]) {
    if (nextIds.length === 0) {
      setPreview(null);
      setSelectedTopics([]);
    }
  }

  function applyPreset(preset: PromptPreset) {
    setActivePresetId(preset.id);
    setTitleHint(preset.titleHint);
    setTargetQuestionCount(preset.questionCount);
    setAllowedTypes(preset.allowedTypes);
    setInstructions(preset.instructions);
    setError(null);
  }

  function toggleTopic(topic: string) {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }

  function toggleDocument(id: string) {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((item) => item !== id);
        resetPreviewIfEmpty(next);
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
      resetPreviewIfEmpty(next);
      return next;
    });
  }

  async function handlePreview() {
    if (!canRun) return;
    setIsPreviewing(true);
    setError(null);

    const res = await previewFormAction({
      documentIds: selectedIds,
      instructions: compileInstructions(instructions, selectedTopics),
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
    if (!canRun) return;

    setIsStarting(true);
    setError(null);

    const res = await buildFormTask({
      documentIds: selectedIds,
      instructions: compileInstructions(instructions, selectedTopics),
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
    return <GeneratingState taskId={activeTaskId} />;
  }

  return (
    <form onSubmit={handleGenerate} className="space-y-8">
      <header className="space-y-2">
        <Link
          href="/admin/forms"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-stone-900"
        >
          <ArrowLeft className="size-3.5" />
          Back to forms
        </Link>
        <div className="pt-1">
          <h1 className="text-3xl font-bold tracking-tight text-stone-900">
            Generate Form with AI
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-stone-600">
            Select your coaching documents, preview sample questions in seconds,
            and create a private draft to refine before publishing.
          </p>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="space-y-6">
          <SourceDocumentsCard
            documents={documents}
            selectedIds={selectedIds}
            totalChars={totalChars}
            isOverCharLimit={isOverCharLimit}
            isUploading={isUploading}
            openingDocId={openingDocId}
            onToggleDocument={toggleDocument}
            onFileSelected={processFile}
            onViewDocument={handleViewDoc}
            onDeleteDocument={handleDeleteDoc}
          />

          <LivePreviewCard
            preview={preview}
            selectedTopics={selectedTopics}
            isPreviewing={isPreviewing}
            hasDocuments={selectedIds.length > 0}
            onToggleTopic={toggleTopic}
          />
        </div>

        <PromptSettingsPanel
          activePresetId={activePresetId}
          titleHint={titleHint}
          targetQuestionCount={targetQuestionCount}
          allowedTypes={allowedTypes}
          instructions={instructions}
          selectedTopics={selectedTopics}
          preview={preview}
          canRun={canRun}
          isPreviewing={isPreviewing}
          isStarting={isStarting}
          onApplyPreset={applyPreset}
          onTitleChange={(val) => {
            setActivePresetId(null);
            setTitleHint(val);
          }}
          onCountChange={(val) => {
            setActivePresetId(null);
            setTargetQuestionCount(val);
          }}
          onToggleType={toggleQuestionType}
          onInstructionsChange={(val) => {
            setActivePresetId(null);
            setInstructions(val);
          }}
          onRemoveTopic={toggleTopic}
          onPreview={handlePreview}
        />
      </div>
    </form>
  );
}