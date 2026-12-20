// lib/documents/extract-text.ts
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export interface ExtractedDocument {
  content: string;
  charCount: number;
  pageCount: number | null;
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ExtractedDocument> {
  const lowerName = fileName.toLowerCase();

  let content = "";
  let pageCount: number | null = null;

  if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const result = await extractText(pdf, { mergePages: true });
    pageCount = result.totalPages;
    content = Array.isArray(result.text) ? result.text.join("\n\n") : result.text;
  } else if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx")
  ) {
    const result = await mammoth.extractRawText({ buffer });
    content = result.value;
  } else if (
    mimeType.startsWith("text/") ||
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".csv")
  ) {
    content = buffer.toString("utf-8");
  } else {
    throw new Error("Unsupported file type. Upload a PDF, DOCX, TXT, MD, or CSV file.");
  }

  // Normalize excessive blank lines/whitespace
  const cleaned = content
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) {
    throw new Error(
      "No readable text found in this file. Scanned image-only PDFs are not supported yet."
    );
  }

  return {
    content: cleaned,
    charCount: cleaned.length,
    pageCount,
  };
}