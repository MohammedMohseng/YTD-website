import { afterEach, describe, expect, it } from "vitest";
import {
  createApplicationSchema,
  createApplicationUpload,
  createReleaseSchema,
  publicAssetUrl,
  publicReleaseUrl,
} from "../src/lib/applications";

const release = {
  platformCode: "WINDOWS",
  version: "2.1.0",
  fileKey: "releases/studio-cut/installer.zip",
  fileSizeBytes: 1200,
  checksumSha256: "a".repeat(64),
};

afterEach(() => {
  delete process.env.PUBLIC_ASSET_BASE_URL;
  delete process.env.PUBLIC_RELEASE_BASE_URL;
  delete process.env.R2_ACCOUNT_ID;
  delete process.env.R2_ACCESS_KEY_ID;
  delete process.env.R2_SECRET_ACCESS_KEY;
  delete process.env.R2_BUCKET_NAME;
});

describe("application catalog validation", () => {
  it("accepts valid application and release metadata", () => {
    expect(
      createApplicationSchema.safeParse({
        name: "StudioCut",
        summary: "Edit videos.",
        description: "A full description.",
        developer: "Digital Hub",
        category: "Media production",
      }).success,
    ).toBe(true);
    expect(createReleaseSchema.safeParse(release).success).toBe(true);
  });

  it("rejects unsafe file references and malformed checksums", () => {
    expect(createReleaseSchema.safeParse({ ...release, fileKey: "../secret.zip" }).success).toBe(false);
    expect(createReleaseSchema.safeParse({ ...release, checksumSha256: "not-a-checksum" }).success).toBe(false);
    expect(
      createApplicationSchema.safeParse({
        name: "Bad icon",
        summary: "Summary",
        description: "Description",
        developer: "Publisher",
        iconKey: "https://attacker.example/icon.png",
      }).success,
    ).toBe(false);
  });

  it("builds public file URLs only from configured safe storage prefixes", () => {
    process.env.PUBLIC_ASSET_BASE_URL = "https://cdn.example.test/assets";
    process.env.PUBLIC_RELEASE_BASE_URL = "https://cdn.example.test/releases/";

    expect(publicAssetUrl("apps/studio/icon.png")).toBe(
      "https://cdn.example.test/assets/apps/studio/icon.png",
    );
    expect(publicReleaseUrl("studio cut/release.zip")).toBeNull();
    expect(publicReleaseUrl("studio/release.zip")).toBe(
      "https://cdn.example.test/releases/studio/release.zip",
    );
    expect(publicReleaseUrl("../private.zip")).toBeNull();
  });

  it("creates a short-lived R2 upload URL and rejects unsupported or oversized files", async () => {
    process.env.R2_ACCOUNT_ID = "00000000000000000000000000000000";
    process.env.R2_ACCESS_KEY_ID = "test-access-key";
    process.env.R2_SECRET_ACCESS_KEY = "test-secret-key";
    process.env.R2_BUCKET_NAME = "digitalhub-test";

    const upload = await createApplicationUpload(
      "00000000-0000-4000-8000-000000000001",
      {
        area: "assets",
        fileName: "icon.png",
        contentType: "image/png",
        fileSizeBytes: 1200,
      },
    );

    expect(upload.storageKey).toMatch(
      /^apps\/00000000-0000-4000-8000-000000000001\/[0-9a-f-]+\.png$/,
    );
    expect(upload.uploadUrl).toContain("X-Amz-Expires=900");
    expect(upload.uploadUrl).toContain("X-Amz-Signature=");
    expect(upload.headers).toEqual({ "Content-Type": "image/png" });

    await expect(
      createApplicationUpload("00000000-0000-4000-8000-000000000001", {
        area: "assets",
        fileName: "script.svg",
        contentType: "image/svg+xml",
        fileSizeBytes: 100,
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      createApplicationUpload("00000000-0000-4000-8000-000000000001", {
        area: "assets",
        fileName: "large.png",
        contentType: "image/png",
        fileSizeBytes: 10 * 1024 * 1024 + 1,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("reports uploads as unavailable when R2 credentials are missing", async () => {
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;

    await expect(
      createApplicationUpload("00000000-0000-4000-8000-000000000001", {
        area: "assets",
        fileName: "icon.png",
        contentType: "image/png",
        fileSizeBytes: 1200,
      }),
    ).rejects.toMatchObject({ status: 503 });
  });
});
