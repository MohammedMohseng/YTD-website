"use client";

import { sha256 } from "@noble/hashes/sha2.js";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  PackageOpen,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Button, PageHeading, Panel, StatusBadge } from "@/src/components/ui";
import type { AdminApplication } from "@/src/shared/applications";
import type { PlatformCode } from "@prisma/client";
import {
  APPLICATION_ASSET_CONTENT_TYPES,
  APPLICATION_ASSET_UPLOAD_LIMIT_BYTES,
  APPLICATION_RELEASE_UPLOAD_LIMIT_BYTES,
} from "@/src/shared/applications";

type AdminPlatform = { code: PlatformCode; name: string };

type ApiResult = {
  error?: { message?: string } | string;
  upload?: {
    storageKey: string;
    uploadUrl: string;
    headers: Record<string, string>;
    maxFileSizeBytes: number;
  };
};

type UploadedApplicationFile = {
  storageKey: string;
  checksumSha256: string | null;
};

function assetContentType(file: File): string {
  const contentType = file.type.toLowerCase();
  if (
    APPLICATION_ASSET_CONTENT_TYPES.includes(
      contentType as (typeof APPLICATION_ASSET_CONTENT_TYPES)[number],
    )
  ) {
    return contentType;
  }
  const extension = file.name.split(".").pop()?.toLowerCase();
  return (
    {
      avif: "image/avif",
      jpeg: "image/jpeg",
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    }[extension ?? ""] ?? ""
  );
}

async function fileSha256(file: File): Promise<string> {
  const hash = sha256.create();
  const chunkSize = 4 * 1024 * 1024;
  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const chunk = await file.slice(offset, offset + chunkSize).arrayBuffer();
    hash.update(new Uint8Array(chunk));
  }
  return Array.from(hash.digest(), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function mutate(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method,
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
    let result: ApiResult = {};
    try {
      result = (await response.json()) as ApiResult;
    } catch {
      if (!response.ok) return "The request could not be completed.";
    }
    if (response.ok) return null;
    if (typeof result.error === "string") return result.error;
    return result.error?.message ?? "The request could not be completed.";
  } catch {
    return "Could not reach Digital Hub. Check your connection and try again.";
  }
}

function formValue(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function ApplicationsAdmin({
  applications,
  platforms,
  downloadsConfigured,
  uploadsConfigured,
}: {
  applications: AdminApplication[];
  platforms: AdminPlatform[];
  downloadsConfigured: boolean;
  uploadsConfigured: boolean;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function createApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    const message = await mutate("/api/admin/apps", "POST", {
      name: formValue(values, "name"),
      slug: formValue(values, "slug") || undefined,
      summary: formValue(values, "summary"),
      description: formValue(values, "description"),
      developer: formValue(values, "developer"),
      category: formValue(values, "category") || null,
      iconKey: formValue(values, "iconKey") || null,
      featured: values.get("featured") === "on",
    });
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    form.reset();
    setCreateOpen(false);
    setNotice("Application saved as a draft.");
    router.refresh();
  }

  return (
    <>
      <PageHeading
        eyebrow="CATALOG & TOOLS"
        title="Apps & software"
        description="Manage published application information, screenshots, and platform-specific releases."
        action={
          <Button onClick={() => setCreateOpen((open) => !open)}>
            <Plus size={16} /> {createOpen ? "Close form" : "Add application"}
          </Button>
        }
      />
      {!downloadsConfigured && (
        <p className="catalog-admin-warning" role="status">
          Public release downloads are not configured. Set PUBLIC_RELEASE_BASE_URL to serve R2 release files.
        </p>
      )}
      {!uploadsConfigured && (
        <p className="catalog-admin-warning" role="status">
          File uploads are unavailable until the Cloudflare R2 credentials are configured.
        </p>
      )}
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      {createOpen && (
        <Panel className="catalog-admin-form">
          <h2>New application</h2>
          <form onSubmit={createApplication}>
            <div className="form-grid">
              <label className="field-label">Application name<input name="name" minLength={2} maxLength={160} required /></label>
              <label className="field-label">URL slug <input name="slug" placeholder="generated-from-name" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={180} /></label>
              <label className="field-label">Developer<input name="developer" minLength={2} maxLength={160} required /></label>
              <label className="field-label">Category<input name="category" maxLength={100} placeholder="Media production" /></label>
              <label className="field-label">Icon storage key<input name="iconKey" maxLength={512} placeholder="apps/example/icon.png" /></label>
              <p className="catalog-admin-muted catalog-field-wide">Create the draft first, then upload an icon from its details.</p>
              <label className="field-label catalog-admin-checkbox"><input type="checkbox" name="featured" /> Feature this application</label>
              <label className="field-label catalog-field-wide">Short description<textarea name="summary" minLength={2} maxLength={280} required rows={2} /></label>
              <label className="field-label catalog-field-wide">Full description<textarea name="description" minLength={2} maxLength={20000} required rows={4} /></label>
            </div>
            <div className="form-actions"><Button disabled={busy}>{busy ? "Saving..." : "Create draft"}</Button></div>
          </form>
        </Panel>
      )}
      {applications.length === 0 && !createOpen ? (
        <Panel className="catalog-admin-empty">
          <PackageOpen size={23} />
          <h2>No applications yet</h2>
          <p>Create an application to start building the public software catalog.</p>
        </Panel>
      ) : (
        <div className="catalog-admin-list">
          {applications.map((application) => (
            <ApplicationEditor
              application={application}
              platforms={platforms}
              key={application.id}
              onError={setError}
              onNotice={setNotice}
              downloadsConfigured={downloadsConfigured}
              uploadsConfigured={uploadsConfigured}
            />
          ))}
        </div>
      )}
    </>
  );
}

function ApplicationEditor({
  application,
  platforms,
  onError,
  onNotice,
  downloadsConfigured,
  uploadsConfigured,
}: {
  application: AdminApplication;
  platforms: AdminPlatform[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  downloadsConfigured: boolean;
  uploadsConfigured: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [screenshotsOpen, setScreenshotsOpen] = useState(false);
  const apiPath = `/api/admin/apps/${application.id}`;

  async function uploadFile(
    file: File,
    area: "assets" | "releases",
  ): Promise<UploadedApplicationFile> {
    if (!uploadsConfigured) throw new Error("Cloudflare R2 uploads are not configured.");
    const maxFileSizeBytes =
      area === "assets"
        ? APPLICATION_ASSET_UPLOAD_LIMIT_BYTES
        : APPLICATION_RELEASE_UPLOAD_LIMIT_BYTES;
    if (file.size < 1 || file.size > maxFileSizeBytes) {
      throw new Error(
        `Choose a file smaller than ${area === "assets" ? "10 MB" : "1 GB"}.`,
      );
    }
    const contentType =
      area === "assets" ? assetContentType(file) : "application/octet-stream";
    if (area === "assets" && !contentType) {
      throw new Error("Choose a PNG, JPEG, WebP, or AVIF image.");
    }

    const checksumSha256 = area === "releases" ? await fileSha256(file) : null;
    const response = await fetch(`${apiPath}/uploads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        area,
        fileName: file.name,
        contentType,
        fileSizeBytes: file.size,
      }),
    });
    let result: ApiResult = {};
    try {
      result = (await response.json()) as ApiResult;
    } catch {
      if (!response.ok) throw new Error("Could not prepare the R2 upload.");
    }
    if (!response.ok) {
      if (typeof result.error === "string") throw new Error(result.error);
      throw new Error(result.error?.message ?? "Could not prepare the R2 upload.");
    }
    if (!result.upload) throw new Error("The upload service returned an invalid response.");

    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(result.upload.uploadUrl, {
        method: "PUT",
        headers: result.upload.headers,
        body: file,
      });
    } catch {
      throw new Error("Could not reach R2. Check the bucket CORS policy and try again.");
    }
    if (!uploadResponse.ok) {
      throw new Error("R2 rejected the file. Check the bucket CORS policy and upload permissions.");
    }
    return {
      storageKey: result.upload.storageKey,
      checksumSha256,
    };
  }

  async function uploadAsset(
    event: ChangeEvent<HTMLInputElement>,
    fieldName: "iconKey" | "storageKey",
    label: string,
  ) {
    const input = event.currentTarget;
    const form = input.form;
    const file = input.files?.[0];
    if (!form || !file) return;
    setBusy(true);
    onError("");
    onNotice("");
    try {
      const upload = await uploadFile(file, "assets");
      const keyInput = form.elements.namedItem(fieldName);
      if (!(keyInput instanceof HTMLInputElement)) {
        throw new Error("The storage key field is missing.");
      }
      keyInput.value = upload.storageKey;
      onNotice(`${label} uploaded to R2.`);
    } catch (error) {
      onError(error instanceof Error ? error.message : "The file could not be uploaded.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  async function uploadRelease(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const form = input.form;
    const file = input.files?.[0];
    if (!form || !file) return;
    setBusy(true);
    onError("");
    onNotice("");
    try {
      const upload = await uploadFile(file, "releases");
      const fields: Record<string, string> = {
        fileKey: upload.storageKey,
        fileSizeBytes: String(file.size),
        checksumSha256: upload.checksumSha256 ?? "",
      };
      for (const [name, value] of Object.entries(fields)) {
        const field = form.elements.namedItem(name);
        if (!(field instanceof HTMLInputElement)) {
          throw new Error("Release metadata fields are missing.");
        }
        field.value = value;
      }
      onNotice("Release file uploaded to R2 and verified with SHA-256.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "The release file could not be uploaded.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    onError("");
    const message = await mutate(apiPath, "PATCH", {
      name: formValue(values, "name"),
      slug: formValue(values, "slug"),
      summary: formValue(values, "summary"),
      description: formValue(values, "description"),
      developer: formValue(values, "developer"),
      category: formValue(values, "category") || null,
      iconKey: formValue(values, "iconKey") || null,
      featured: values.get("featured") === "on",
      status: formValue(values, "status"),
    });
    setBusy(false);
    if (message) {
      onError(message);
      return;
    }
    onNotice("Application details updated.");
    router.refresh();
  }

  async function archive() {
    if (!window.confirm(`Archive ${application.name}? It will no longer appear in the public catalog.`)) return;
    setBusy(true);
    onError("");
    const message = await mutate(apiPath, "DELETE");
    setBusy(false);
    if (message) {
      onError(message);
      return;
    }
    onNotice("Application archived.");
    router.refresh();
  }

  async function addRelease(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const message = await mutate(`${apiPath}/releases`, "POST", {
      platformCode: formValue(values, "platformCode"),
      version: formValue(values, "version"),
      releaseNotes: formValue(values, "releaseNotes") || null,
      fileKey: formValue(values, "fileKey"),
      fileSizeBytes: Number(formValue(values, "fileSizeBytes")),
      checksumSha256: formValue(values, "checksumSha256"),
      minimumRequirements: formValue(values, "minimumRequirements") || null,
      status: "DRAFT",
    });
    if (message) {
      onError(message);
      return;
    }
    form.reset();
    onNotice("Draft release added.");
    router.refresh();
  }

  async function addScreenshot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const message = await mutate(`${apiPath}/screenshots`, "POST", {
      storageKey: formValue(values, "storageKey"),
      altText: formValue(values, "altText") || null,
      sortOrder: Number(formValue(values, "sortOrder") || "0"),
    });
    if (message) {
      onError(message);
      return;
    }
    form.reset();
    onNotice("Screenshot reference added.");
    router.refresh();
  }

  async function setReleaseAvailability(releaseId: string, isAvailable: boolean) {
    const message = await mutate(
      `${apiPath}/releases/${releaseId}`,
      isAvailable ? "DELETE" : "PATCH",
      isAvailable ? undefined : { status: "AVAILABLE" },
    );
    if (message) {
      onError(message);
      return;
    }
    onNotice(isAvailable ? "Release disabled." : "Release marked available.");
    router.refresh();
  }

  async function deleteScreenshot(screenshotId: string) {
    const message = await mutate(`${apiPath}/screenshots/${screenshotId}`, "DELETE");
    if (message) {
      onError(message);
      return;
    }
    onNotice("Screenshot reference removed.");
    router.refresh();
  }

  return (
    <Panel className="catalog-admin-card">
      <div className="catalog-admin-card-head">
        <div className="catalog-admin-icon">{application.name.slice(0, 2).toUpperCase()}</div>
        <div className="catalog-admin-card-title">
          <h2>{application.name}</h2>
          <p>/{application.slug} · {application.developer}</p>
          <div className="catalog-admin-badges">
            <StatusBadge tone={application.status === "PUBLISHED" ? "success" : application.status === "ARCHIVED" ? "neutral" : "warning"}>
              {application.status}
            </StatusBadge>
            {application.featured && <StatusBadge tone="purple">Featured</StatusBadge>}
          </div>
        </div>
        <div className="catalog-admin-head-actions">
          <button type="button" className="catalog-admin-toggle" onClick={() => setDetailsOpen((open) => !open)}>
            {detailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />} Details
          </button>
          {application.status !== "ARCHIVED" && (
            <button type="button" className="catalog-admin-icon-button" onClick={archive} disabled={busy} aria-label={`Archive ${application.name}`}>
              <Archive size={16} />
            </button>
          )}
        </div>
      </div>
      <p className="catalog-admin-summary">{application.summary}</p>
      <div className="catalog-admin-controls">
        <button type="button" onClick={() => setReleaseOpen((open) => !open)}>
          <PackageOpen size={15} /> Releases ({application.releases.length})
        </button>
        <button type="button" onClick={() => setScreenshotsOpen((open) => !open)}>
          <ImagePlus size={15} /> Screenshots ({application.screenshots.length})
        </button>
      </div>
      {detailsOpen && (
        <form className="catalog-admin-details" onSubmit={saveDetails}>
          <div className="form-grid">
            <label className="field-label">Name<input name="name" defaultValue={application.name} minLength={2} maxLength={160} required /></label>
            <label className="field-label">Slug<input name="slug" defaultValue={application.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={180} required /></label>
            <label className="field-label">Developer<input name="developer" defaultValue={application.developer} minLength={2} maxLength={160} required /></label>
            <label className="field-label">Category<input name="category" defaultValue={application.category?.name ?? ""} maxLength={100} /></label>
            <label className="field-label">Icon storage key<input name="iconKey" defaultValue={application.iconKey ?? ""} maxLength={512} /></label>
            <label className="field-label">Upload icon<input type="file" accept={APPLICATION_ASSET_CONTENT_TYPES.join(",")} disabled={busy || !uploadsConfigured} onChange={(event) => uploadAsset(event, "iconKey", "Icon")} /></label>
            <label className="field-label">Visibility<select name="status" defaultValue={application.status}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></label>
            <label className="field-label catalog-field-wide">Short description<textarea name="summary" defaultValue={application.summary} minLength={2} maxLength={280} rows={2} required /></label>
            <label className="field-label catalog-field-wide">Full description<textarea name="description" defaultValue={application.description} minLength={2} maxLength={20000} rows={4} required /></label>
            <label className="field-label catalog-admin-checkbox"><input type="checkbox" name="featured" defaultChecked={application.featured} /> Featured application</label>
          </div>
          <div className="form-actions">
            <Button disabled={busy}><Save size={14} /> {busy ? "Saving..." : "Save details"}</Button>
          </div>
        </form>
      )}
      {releaseOpen && (
        <div className="catalog-admin-subsection">
          <h3>Application releases</h3>
          {application.releases.map((release) => (
            <div className="catalog-admin-release" key={release.id}>
              <span><strong>{release.platform.name}</strong> · v{release.version}</span>
              <StatusBadge tone={release.status === "AVAILABLE" ? "success" : release.status === "DISABLED" ? "neutral" : "warning"}>{release.status}</StatusBadge>
              <button type="button" className="catalog-admin-icon-button" onClick={() => setReleaseAvailability(release.id, release.status === "AVAILABLE")} aria-label={release.status === "AVAILABLE" ? "Disable release" : "Publish release"}>
                {release.status === "AVAILABLE" ? <Archive size={15} /> : <Check size={15} />}
              </button>
            </div>
          ))}
          <form className="catalog-admin-inline-form" onSubmit={addRelease}>
            <label className="field-label catalog-field-wide">Upload release file<input type="file" disabled={busy || !uploadsConfigured} onChange={uploadRelease} /></label>
            <label className="field-label">Platform<select name="platformCode" required defaultValue=""><option value="" disabled>Select platform</option>{platforms.map((platform) => <option value={platform.code} key={platform.code}>{platform.name}</option>)}</select></label>
            <label className="field-label">Version<input name="version" maxLength={60} required /></label>
            <label className="field-label">File size (bytes)<input name="fileSizeBytes" type="number" min={1} required /></label>
            <label className="field-label">File storage key<input name="fileKey" maxLength={512} placeholder="releases/app/file.zip" required /></label>
            <label className="field-label catalog-field-wide">SHA-256 checksum<input name="checksumSha256" minLength={64} maxLength={64} pattern="[a-fA-F0-9]{64}" required /></label>
            <label className="field-label catalog-field-wide">Release notes<textarea name="releaseNotes" maxLength={20000} rows={2} /></label>
            <label className="field-label catalog-field-wide">Minimum requirements<input name="minimumRequirements" maxLength={500} /></label>
            <div className="form-actions catalog-field-wide"><Button variant="secondary"><Plus size={14} /> Add draft release</Button></div>
          </form>
          <p className="catalog-admin-muted">Upload a release up to 1 GB. Its SHA-256 checksum and size are filled in automatically.</p>
          {!downloadsConfigured && <p className="catalog-admin-muted">Releases can be prepared, but downloads remain unavailable until storage is configured.</p>}
        </div>
      )}
      {screenshotsOpen && (
        <div className="catalog-admin-subsection">
          <h3>Screenshot references</h3>
          {application.screenshots.map((screenshot) => (
            <div className="catalog-admin-release" key={screenshot.id}>
              <span><strong>{screenshot.storageKey}</strong>{screenshot.altText ? ` · ${screenshot.altText}` : ""}</span>
              <button type="button" className="catalog-admin-icon-button" onClick={() => deleteScreenshot(screenshot.id)} aria-label="Remove screenshot reference"><Trash2 size={15} /></button>
            </div>
          ))}
          <form className="catalog-admin-inline-form" onSubmit={addScreenshot}>
            <label className="field-label">Upload screenshot<input type="file" accept={APPLICATION_ASSET_CONTENT_TYPES.join(",")} disabled={busy || !uploadsConfigured} onChange={(event) => uploadAsset(event, "storageKey", "Screenshot")} /></label>
            <label className="field-label">Storage key<input name="storageKey" maxLength={512} placeholder="apps/example/screen-1.png" required /></label>
            <label className="field-label">Alt text<input name="altText" maxLength={240} /></label>
            <label className="field-label">Sort order<input name="sortOrder" type="number" min={0} defaultValue={0} /></label>
            <div className="form-actions"><Button variant="secondary"><ImagePlus size={14} /> Add reference</Button></div>
          </form>
          <p className="catalog-admin-muted">Images must be PNG, JPEG, WebP, or AVIF and no larger than 10 MB.</p>
        </div>
      )}
    </Panel>
  );
}
