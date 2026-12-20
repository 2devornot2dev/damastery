// lib/actions/document-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import {
  buildDocumentKey,
  deleteFromS3,
  getObjectBuffer,
  getPresignedUploadUrl,
  getPresignedViewUrl,
} from "@/lib/aws/s3";
import { extractTextFromBuffer } from "@/lib/documents/extract-text";
import { prisma } from "@/lib/prisma";

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".csv"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type DocumentListItem = {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  charCount: number;
  pageCount: number | null;
  storageKey: string | null;
  createdAt: string;
};

export async function listDocuments(): Promise<DocumentListItem[]> {
  await requireAdmin();

  const docs = await prisma.document.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      fileName: true,
      mimeType: true,
      charCount: true,
      pageCount: true,
      storageKey: true,
      createdAt: true,
    },
  });

  return docs.map((d) => ({
    ...d,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function createDocumentUploadUrl(params: {
  fileName: string;
  contentType: string;
  size: number;
}) {
  try {
    await requireAdmin();

    if (!process.env.AWS_S3_BUCKET_NAME || !process.env.AWS_REGION) {
      return { ok: false as const, error: "S3 environment variables are missing on the server." };
    }

    const lower = params.fileName.toLowerCase();
    const isAllowed = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isAllowed) {
      return { ok: false as const, error: "Allowed types: PDF, DOCX, TXT, MD, CSV." };
    }

    if (params.size > MAX_UPLOAD_BYTES) {
      return { ok: false as const, error: "File must be 10 MB or smaller." };
    }

    const key = buildDocumentKey(params.fileName, "documents");
    const { url } = await getPresignedUploadUrl({
      key,
      contentType: params.contentType || "application/octet-stream",
    });

    return { ok: true as const, uploadUrl: url, storageKey: key };
  } catch (err) {
    console.error("[createDocumentUploadUrl]", err);
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create upload URL.",
    };
  }
}
export async function finalizeDocumentUpload(params: {
  storageKey: string;
  fileName: string;
  mimeType: string;
  title?: string;
}) {
  const session = await requireAdmin();

  try {
    const buffer = await getObjectBuffer(params.storageKey);
    const extracted = await extractTextFromBuffer(
      buffer,
      params.fileName,
      params.mimeType
    );

    const defaultTitle = params.fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");

    const doc = await prisma.document.create({
      data: {
        title: params.title?.trim() || defaultTitle || params.fileName,
        fileName: params.fileName,
        mimeType: params.mimeType || "application/octet-stream",
        storageKey: params.storageKey,
        content: extracted.content,
        charCount: extracted.charCount,
        pageCount: extracted.pageCount,
        uploadedById: session?.user?.id ?? null,
      },
      select: {
        id: true,
        title: true,
        fileName: true,
        mimeType: true,
        charCount: true,
        pageCount: true,
        storageKey: true,
        createdAt: true,
      },
    });

    revalidatePath("/admin/forms/new");

    return {
      ok: true as const,
      document: { ...doc, createdAt: doc.createdAt.toISOString() },
    };
  } catch (err) {
    // Clean up orphaned S3 object if extraction/save failed
    await deleteFromS3(params.storageKey).catch(() => {});
    console.error("[finalizeDocumentUpload]", err);
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to process document.",
    };
  }
}

export async function getDocumentViewUrl(id: string) {
  await requireAdmin();

  const doc = await prisma.document.findUnique({
    where: { id },
    select: { storageKey: true, mimeType: true },
  });

  if (!doc?.storageKey) {
    return { ok: false as const, error: "File not available." };
  }

  const url = await getPresignedViewUrl({
    key: doc.storageKey,
    contentType: doc.mimeType,
  });
  return { ok: true as const, url };
}

export async function deleteDocument(id: string) {
  await requireAdmin();

  const doc = await prisma.document.delete({
    where: { id },
    select: { storageKey: true },
  });

  if (doc.storageKey) {
    await deleteFromS3(doc.storageKey).catch(() => {});
  }

  revalidatePath("/admin/forms/new");
  return { ok: true as const };
}