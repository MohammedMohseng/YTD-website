import { afterEach, describe, expect, it } from "vitest";
import {
  createApplicationSchema,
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
});
