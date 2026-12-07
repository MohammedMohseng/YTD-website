import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";

export type ApplicationStorageArea = "assets" | "releases";

export interface ApplicationStorageProvider {
  getPublicUrl(area: ApplicationStorageArea, storageKey: string): string | null;
  createUploadUrl(
    storageKey: string,
    contentType: string,
  ): Promise<{ uploadUrl: string; headers: Record<string, string> }>;
}

export const storageKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9._/-]+$/)
  .refine(
    (value) =>
      !value.startsWith("/") &&
      !value.split("/").some((part) => part === "." || part === ".."),
    "Use a relative storage key without dot segments.",
  );

export const R2_UPLOAD_URL_TTL_SECONDS = 900;
export const PAYMENT_RECEIPT_MAX_BYTES = 10 * 1024 * 1024;

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME,
  );
}

function createR2Client(): { client: S3Client; bucket: string } {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } =
    process.env;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET_NAME
  ) {
    throw new Error("Cloudflare R2 is not fully configured.");
  }

  return {
    client: new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    }),
    bucket: R2_BUCKET_NAME,
  };
}

function createPrivateReceiptClient(): { client: S3Client; bucket: string } {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  const bucket = process.env.R2_PAYMENT_RECEIPT_BUCKET;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !bucket
  ) {
    throw new Error("Private payment receipt storage is not fully configured.");
  }
  if (bucket === process.env.R2_BUCKET_NAME) {
    throw new Error("Payment receipts must use a separate private R2 bucket.");
  }

  return {
    client: new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    }),
    bucket,
  };
}

export function isPrivatePaymentReceiptStorageConfigured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_PAYMENT_RECEIPT_BUCKET &&
      process.env.R2_PAYMENT_RECEIPT_BUCKET !== process.env.R2_BUCKET_NAME,
  );
}

export async function createPaymentReceiptUploadUrl(
  storageKey: string,
  contentType: string,
): Promise<{ uploadUrl: string; headers: Record<string, string> }> {
  const { client, bucket } = createPrivateReceiptClient();
  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: contentType,
    }),
    { expiresIn: R2_UPLOAD_URL_TTL_SECONDS },
  );
  return { uploadUrl, headers: { "Content-Type": contentType } };
}

export async function getPaymentReceiptMetadata(storageKey: string) {
  const { client, bucket } = createPrivateReceiptClient();
  const object = await client.send(
    new HeadObjectCommand({ Bucket: bucket, Key: storageKey }),
  );
  return {
    contentType: object.ContentType ?? null,
    contentLength: object.ContentLength ?? null,
  };
}

export async function getPaymentReceiptHeader(storageKey: string) {
  const { client, bucket } = createPrivateReceiptClient();
  const object = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      Range: "bytes=0-1023",
    }),
  );
  return object.Body ? object.Body.transformToByteArray() : null;
}

export async function finalizePaymentReceiptUpload(
  sourceKey: string,
  finalizedKey: string,
  contentType: string,
) {
  const { client, bucket } = createPrivateReceiptClient();
  const copySource = [bucket, ...sourceKey.split("/").map(encodeURIComponent)].join("/");
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: finalizedKey,
      CopySource: copySource,
      ContentType: contentType,
      ContentDisposition: "attachment",
      MetadataDirective: "REPLACE",
    }),
  );
}

export async function deletePaymentReceiptObject(storageKey: string) {
  const { client, bucket } = createPrivateReceiptClient();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: storageKey }));
}

export async function getPaymentReceiptObject(storageKey: string) {
  const { client, bucket } = createPrivateReceiptClient();
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: storageKey }));
}

class CloudflareR2StorageProvider implements ApplicationStorageProvider {
  getPublicUrl(area: ApplicationStorageArea, storageKey: string): string | null {
    if (!storageKeySchema.safeParse(storageKey).success) return null;
    const environmentName =
      area === "assets" ? "PUBLIC_ASSET_BASE_URL" : "PUBLIC_RELEASE_BASE_URL";
    const value = process.env[environmentName];
    if (!value) return null;

    try {
      const baseUrl = new URL(value);
      if (
        baseUrl.protocol !== "https:" &&
        !(process.env.NODE_ENV !== "production" && baseUrl.protocol === "http:")
      ) {
        return null;
      }
      if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
        return null;
      }
      baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, "")}/`;
      return new URL(
        storageKey.split("/").map(encodeURIComponent).join("/"),
        baseUrl,
      ).toString();
    } catch {
      return null;
    }
  }

  async createUploadUrl(
    storageKey: string,
    contentType: string,
  ): Promise<{ uploadUrl: string; headers: Record<string, string> }> {
    const { client, bucket } = createR2Client();
    const uploadUrl = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        ContentType: contentType,
      }),
      { expiresIn: R2_UPLOAD_URL_TTL_SECONDS },
    );
    return {
      uploadUrl,
      headers: { "Content-Type": contentType },
    };
  }
}

export const applicationStorage: ApplicationStorageProvider =
  new CloudflareR2StorageProvider();
