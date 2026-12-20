// components/forms/generator/source-documents-card.tsx
"use client";

import { useState } from "react";
import { Check, Eye, FileText, Loader2, Trash2, Upload } from "lucide-react";
import type { DocumentListItem } from "@/lib/actions/document-actions";
import {
  MAX_DOCUMENTS_PER_BUILD,
  MAX_TOTAL_DOCUMENT_CHARS,
} from "@/lib/validations/form-builder";
import { CHARS_PER_PAGE, formatPages } from "./generator-config";

const MAX_EST_PAGES = Math.round(MAX_TOTAL_DOCUMENT_CHARS / CHARS_PER_PAGE);

interface SourceDocumentsCardProps {
  documents: DocumentListItem[];
  selectedIds: string[];
  totalChars: number;
  isOverCharLimit: boolean;
  isUploading: boolean;
  openingDocId: string | null;
  onToggleDocument: (id: string) => void;
  onFileSelected: (file: File) => void;
  onViewDocument: (id: string) => void;
  onDeleteDocument: (id: string) => void;
}

export function SourceDocumentsCard({
  documents,
  selectedIds,
  totalChars,
  isOverCharLimit,
  isUploading,
  openingDocId,
  onToggleDocument,
  onFileSelected,
  onViewDocument,
  onDeleteDocument,
}: SourceDocumentsCardProps) {
  const [isDragging, setIsDragging] = useState(false);

  const usagePct = Math.min(100, (totalChars / MAX_TOTAL_DOCUMENT_CHARS) * 100);

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onFileSelected(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  }

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-2xl border bg-white p-6 shadow-[0_1px_2px_rgba(8,27,42,0.04)] transition-all ${
        isDragging
          ? "border-primary ring-2 ring-primary/15"
          : "border-stone-200/80"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-semibold tracking-wider text-primary-foreground tabular-nums">
            01
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-stone-900">
              Source documents
            </h2>
            <p className="mt-0.5 text-sm text-stone-500">
              Saved library — select up to {MAX_DOCUMENTS_PER_BUILD} files or drop
              a new PDF, DOCX, TXT, or MD here.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 shadow-[0_1px_2px_rgba(8,27,42,0.04)] transition hover:border-stone-300 hover:bg-stone-50">
          {isUploading ? (
            <Loader2 className="size-3.5 animate-spin text-primary" />
          ) : (
            <Upload className="size-3.5 text-stone-600" />
          )}
          {isUploading ? "Processing…" : "Upload file"}
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            disabled={isUploading}
            onChange={handleFileInput}
            className="hidden"
          />
        </label>
      </div>

      {/* Document list / Empty dropzone */}
      {documents.length === 0 ? (
        <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-8 text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-500 shadow-xs">
            <FileText className="size-5" />
          </div>
          <p className="text-sm font-medium text-stone-900">
            Drop a document to get started
          </p>
          <p className="mt-1 max-w-xs text-xs text-stone-500">
            Uploaded files stay saved in your library so you can reuse them across
            future forms.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200/80 bg-stone-50/40">
          {documents.map((doc) => {
            const isSelected = selectedIds.includes(doc.id);
            return (
              <li
                key={doc.id}
                className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors ${
                  isSelected
                    ? "bg-primary/[0.035]"
                    : "bg-white hover:bg-stone-50/80"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleDocument(doc.id)}
                  className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-stone-300 bg-white hover:border-stone-400"
                  }`}
                >
                  {isSelected && <Check className="size-3.5 stroke-[2.5]" />}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDocument(doc.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium text-stone-900">
                    {doc.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-stone-500 tabular-nums">
                    {doc.fileName}
                    <span className="mx-1.5 text-stone-300">·</span>
                    {doc.pageCount
                      ? `${doc.pageCount} ${doc.pageCount === 1 ? "page" : "pages"}`
                      : formatPages(doc.charCount)}
                  </p>
                </button>

                <div className="flex items-center gap-1">
                  {doc.storageKey && (
                    <button
                      type="button"
                      onClick={() => onViewDocument(doc.id)}
                      disabled={openingDocId === doc.id}
                      className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 disabled:opacity-40"
                      title="Open original document"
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
                    onClick={() => onDeleteDocument(doc.id)}
                    className="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                    title="Delete document"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Subtle page budget footer */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-stone-500">
            Selected{" "}
            <span className="font-medium text-stone-700">
              {selectedIds.length}/{MAX_DOCUMENTS_PER_BUILD}
            </span>
          </span>
          <span
            className={
              isOverCharLimit
                ? "font-medium text-red-600"
                : "text-stone-500"
            }
          >
            <span className={isOverCharLimit ? "" : "font-medium text-stone-700"}>
              {formatPages(totalChars)}
            </span>{" "}
            / ~{MAX_EST_PAGES} pages max
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-stone-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverCharLimit ? "bg-red-500" : "bg-primary"
            }`}
            style={{ width: `${usagePct}%` }}
          />
        </div>
      </div>
    </section>
  );
}