// @/lib/aws/s3.ts
import crypto from "crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export const S3_BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME!;

/**
 * Generates a collision-safe S3 key: documents/<uuid>-<clean-name>.pdf
 */
export function buildDocumentKey(fileName: string, folder = "documents"): string {
  const safeName = fileName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-");
  const id = crypto.randomUUID();
  return `${folder}/${id}-${safeName || "file"}`;
}

/**
 * Server-side upload (use from a Route Handler or server script).
 */
export async function uploadToS3(params: {
  key: string;
  body: Buffer | Uint8Array | string;
  contentType: string;
}) {
  await s3Client.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
  return { key: params.key };
}

/**
 * Presigned PUT URL so the browser uploads directly to S3
 * (avoids Vercel's ~4.5 MB request body limit & Next's 1 MB Server Action limit).
 */
export async function getPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresIn?: number; // seconds, default 5 min
}) {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: params.key,
    ContentType: params.contentType,
  });

  const url = await getSignedUrl(s3Client, command, {
    expiresIn: params.expiresIn ?? 300,
  });

  return { url, key: params.key };
}

/**
 * Presigned GET URL to view inline (browser tab / iframe) or download.
 */
export async function getPresignedViewUrl(params: {
  key: string;
  contentType?: string;
  downloadFileName?: string; // If omitted, opens inline
  expiresIn?: number; // seconds, default 15 min
}) {
  const disposition = params.downloadFileName
    ? `attachment; filename="${params.downloadFileName.replace(/"/g, "")}"`
    : "inline";

  const command = new GetObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: params.key,
    ResponseContentDisposition: disposition,
    ...(params.contentType && { ResponseContentType: params.contentType }),
  });

  return getSignedUrl(s3Client, command, {
    expiresIn: params.expiresIn ?? 900,
  });
}

/**
 * Pull raw file bytes back on the server (e.g., to extract PDF/DOCX text into Document.content).
 */
export async function getObjectBuffer(key: string): Promise<Buffer> {
  const res = await s3Client.send(
    new GetObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
    })
  );

  if (!res.Body) {
    throw new Error(`Empty S3 object body for key: ${key}`);
  }

  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}

/**
 * Delete a file from S3.
 */
export async function deleteFromS3(key: string): Promise<void> {
  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
    })
  );
}

/**
 * Quick existence check before reading/signing.
 */
export async function objectExists(key: string): Promise<boolean> {
  try {
    await s3Client.send(
      new HeadObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: key,
      })
    );
    return true;
  } catch (err: unknown) {
    const code = (err as { name?: string; $metadata?: { httpStatusCode?: number } });
    if (code?.name === "NotFound" || code?.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw err;
  }
}

