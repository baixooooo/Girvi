import crypto from "node:crypto";

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { UploadSignatureInput, UploadSignatureResponse } from "@girvii/contracts";

import { ForbiddenError } from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";

const DEFAULT_EXPIRES_IN_SECONDS = 3600;

function sanitizeFileName(fileName?: string): string {
  if (!fileName) return `${crypto.randomUUID()}.bin`;
  const base = fileName.split(/[\\/]/).pop() || "file.bin";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned || `${crypto.randomUUID()}.bin`;
}

function isS3Configured(): boolean {
  return Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY);
}

function createS3Client(): S3Client {
  return new S3Client({
    forcePathStyle: true,
    ...(env.AWS_REGION ? { region: env.AWS_REGION } : {}),
    ...(env.AWS_ENDPOINT_URL_S3 ? { endpoint: env.AWS_ENDPOINT_URL_S3 } : {}),
    ...(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
      ? {
          credentials: {
            accessKeyId: env.AWS_ACCESS_KEY_ID,
            secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
          },
        }
      : {}),
  });
}

export const s3Service = {
  async createUploadSignature(
    shopId: string,
    input: UploadSignatureInput,
  ): Promise<UploadSignatureResponse> {
    if (input.target === "customer_portrait") {
      throw new ForbiddenError(
        "Customer portrait storage is prohibited under compliance safeguards (AGENTS.md).",
      );
    }

    const bucket = env.S3_BUCKET || "assets";
    const defaultFolder = `girvii/shops/${shopId}/collateral`;
    const folder =
      input.folder && input.folder !== "collateral"
        ? input.folder.replace(/^\/+|\/+$/g, "")
        : defaultFolder;
    const key = `${folder}/${crypto.randomUUID()}-${sanitizeFileName(input.fileName)}`;

    if (!isS3Configured()) {
      return {
        mode: "mock",
        bucket,
        key,
        folder,
      };
    }

    const s3 = createS3Client();
    const putCommand = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ...(input.contentType ? { ContentType: input.contentType } : {}),
    });
    const getCommand = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    });

    const [uploadUrl, viewUrl] = await Promise.all([
      getSignedUrl(s3, putCommand, { expiresIn: DEFAULT_EXPIRES_IN_SECONDS }),
      getSignedUrl(s3, getCommand, { expiresIn: DEFAULT_EXPIRES_IN_SECONDS }),
    ]);

    return {
      mode: "s3",
      bucket,
      key,
      folder,
      uploadUrl,
      viewUrl,
    };
  },

  async uploadObject(
    key: string,
    body: string | Uint8Array | Buffer,
    contentType?: string,
  ): Promise<{ bucket: string; key: string; viewUrl: string }> {
    const bucket = env.S3_BUCKET || "assets";
    const s3 = createS3Client();

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ...(contentType ? { ContentType: contentType } : {}),
      }),
    );

    const viewUrl = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), {
      expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
    });

    return { bucket, key, viewUrl };
  },

  async getSignedViewUrl(key: string, expiresIn = DEFAULT_EXPIRES_IN_SECONDS): Promise<string> {
    const bucket = env.S3_BUCKET || "assets";
    const s3 = createS3Client();
    return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn });
  },
};
