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
import { useLanguage } from "@/src/components/language-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import type { AdminApplication } from "@/src/shared/applications";
import type { PlatformCode } from "@prisma/client";
import {
  APPLICATION_ASSET_CONTENT_TYPES,
  APPLICATION_ASSET_UPLOAD_LIMIT_BYTES,
  APPLICATION_RELEASE_UPLOAD_LIMIT_BYTES,
} from "@/src/shared/applications";

type AdminPlatform = { code: PlatformCode; name: string };

type ApiResult = ApiErrorPayload & {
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
  body: unknown | undefined,
  t: (key: string) => string,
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
      if (!response.ok) return t("admin.apps.requestFailed");
    }
    if (response.ok) return null;
    return getApiErrorMessage(result, t, "admin.apps.requestFailed");
  } catch {
    return t("admin.apps.networkError");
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
  const { t } = useLanguage();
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
    }, t);
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    form.reset();
    setCreateOpen(false);
    setNotice(t("admin.apps.applicationSaved"));
    router.refresh();
  }

  return (
    <>
      <PageHeading
        eyebrow={t("admin.apps.eyebrow")}
        title={t("admin.apps.title")}
        description={t("admin.apps.description")}
        action={
          <Button onClick={() => setCreateOpen((open) => !open)}>
            <Plus size={16} /> {createOpen ? t("admin.apps.closeForm") : t("admin.apps.addApplication")}
          </Button>
        }
      />
      {!downloadsConfigured && (
        <p className="catalog-admin-warning" role="status">
          {t("admin.apps.downloadsUnavailable")}
        </p>
      )}
      {!uploadsConfigured && (
        <p className="catalog-admin-warning" role="status">
          {t("admin.apps.uploadsUnavailable")}
        </p>
      )}
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      {createOpen && (
        <Panel className="catalog-admin-form">
          <h2>{t("admin.apps.newApplication")}</h2>
          <form onSubmit={createApplication}>
            <div className="form-grid">
              <label className="field-label">{t("admin.apps.name")}<input name="name" minLength={2} maxLength={160} required /></label>
              <label className="field-label">{t("admin.apps.urlSlug")} <input name="slug" placeholder={t("admin.apps.generatedSlug")} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={180} /></label>
              <label className="field-label">{t("admin.apps.developer")}<input name="developer" minLength={2} maxLength={160} required /></label>
              <label className="field-label">{t("admin.apps.category")}<input name="category" maxLength={100} placeholder={t("admin.apps.categoryPlaceholder")} /></label>
              <label className="field-label">{t("admin.apps.iconStorageKey")}<input name="iconKey" maxLength={512} placeholder={t("admin.apps.iconKeyPlaceholder")} /></label>
              <p className="catalog-admin-muted catalog-field-wide">{t("admin.apps.createDraftFirst")}</p>
              <label className="field-label catalog-admin-checkbox"><input type="checkbox" name="featured" /> {t("admin.apps.featureApplication")}</label>
              <label className="field-label catalog-field-wide">{t("admin.apps.shortDescription")}<textarea name="summary" minLength={2} maxLength={280} required rows={2} /></label>
              <label className="field-label catalog-field-wide">{t("admin.apps.fullDescription")}<textarea name="description" minLength={2} maxLength={20000} required rows={4} /></label>
            </div>
            <div className="form-actions"><Button disabled={busy}>{busy ? t("common.saving") : t("admin.apps.createDraft")}</Button></div>
          </form>
        </Panel>
      )}
      {applications.length === 0 && !createOpen ? (
        <Panel className="catalog-admin-empty">
          <PackageOpen size={23} />
          <h2>{t("admin.apps.noApplications")}</h2>
          <p>{t("admin.apps.emptyDescription")}</p>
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
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [screenshotsOpen, setScreenshotsOpen] = useState(false);
  const apiPath = `/api/admin/apps/${application.id}`;

  async function uploadFile(
    file: File,
    area: "assets" | "releases",
  ): Promise<UploadedApplicationFile> {
    if (!uploadsConfigured) throw new Error(t("admin.apps.uploadNotConfigured"));
    const maxFileSizeBytes =
      area === "assets"
        ? APPLICATION_ASSET_UPLOAD_LIMIT_BYTES
        : APPLICATION_RELEASE_UPLOAD_LIMIT_BYTES;
    if (file.size < 1 || file.size > maxFileSizeBytes) {
      throw new Error(
        t(area === "assets" ? "admin.apps.uploadLimitAssets" : "admin.apps.uploadLimitReleases"),
      );
    }
    const contentType =
      area === "assets" ? assetContentType(file) : "application/octet-stream";
    if (area === "assets" && !contentType) {
      throw new Error(t("admin.apps.invalidImage"));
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
      if (!response.ok) throw new Error(t("admin.apps.prepareUploadError"));
    }
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, t, "admin.apps.prepareUploadError"));
    }
    if (!result.upload) throw new Error(t("admin.apps.invalidUploadResponse"));

    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(result.upload.uploadUrl, {
        method: "PUT",
        headers: result.upload.headers,
        body: file,
      });
    } catch {
      throw new Error(t("admin.apps.r2ConnectionError"));
    }
    if (!uploadResponse.ok) {
      throw new Error(t("admin.apps.r2Rejected"));
    }
    return {
      storageKey: result.upload.storageKey,
      checksumSha256,
    };
  }

  async function uploadAsset(
    event: ChangeEvent<HTMLInputElement>,
    fieldName: "iconKey" | "storageKey",
    noticeKey: "admin.apps.iconUploaded" | "admin.apps.screenshotUploaded",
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
        throw new Error(t("admin.apps.storageKeyMissing"));
      }
      keyInput.value = upload.storageKey;
      onNotice(t(noticeKey));
    } catch (error) {
      onError(error instanceof Error ? error.message : t("admin.apps.uploadFailed"));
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
          throw new Error(t("admin.apps.releaseMetadataMissing"));
        }
        field.value = value;
      }
      onNotice(t("admin.apps.releaseUploaded"));
    } catch (error) {
      onError(error instanceof Error ? error.message : t("admin.apps.releaseUploadFailed"));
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
    }, t);
    setBusy(false);
    if (message) {
      onError(message);
      return;
    }
    onNotice(t("admin.apps.detailsUpdated"));
    router.refresh();
  }

  async function archive() {
    if (!window.confirm(t("admin.apps.archiveConfirm").replace("{name}", application.name))) return;
    setBusy(true);
    onError("");
    const message = await mutate(apiPath, "DELETE", undefined, t);
    setBusy(false);
    if (message) {
      onError(message);
      return;
    }
    onNotice(t("admin.apps.applicationArchived"));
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
    }, t);
    if (message) {
      onError(message);
      return;
    }
    form.reset();
    onNotice(t("admin.apps.draftReleaseAdded"));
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
    }, t);
    if (message) {
      onError(message);
      return;
    }
    form.reset();
    onNotice(t("admin.apps.screenshotAdded"));
    router.refresh();
  }

  async function setReleaseAvailability(releaseId: string, isAvailable: boolean) {
    const message = await mutate(
      `${apiPath}/releases/${releaseId}`,
      isAvailable ? "DELETE" : "PATCH",
      isAvailable ? undefined : { status: "AVAILABLE" },
      t,
    );
    if (message) {
      onError(message);
      return;
    }
    onNotice(t(isAvailable ? "admin.apps.releaseDisabled" : "admin.apps.releaseAvailable"));
    router.refresh();
  }

  async function deleteScreenshot(screenshotId: string) {
    const message = await mutate(`${apiPath}/screenshots/${screenshotId}`, "DELETE", undefined, t);
    if (message) {
      onError(message);
      return;
    }
    onNotice(t("admin.apps.screenshotRemoved"));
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
              {t(`status.${application.status.toLowerCase()}`)}
            </StatusBadge>
            {application.featured && <StatusBadge tone="purple">{t("admin.apps.featured")}</StatusBadge>}
          </div>
        </div>
        <div className="catalog-admin-head-actions">
          <button type="button" className="catalog-admin-toggle" onClick={() => setDetailsOpen((open) => !open)}>
            {detailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {t("admin.apps.details")}
          </button>
          {application.status !== "ARCHIVED" && (
            <button type="button" className="catalog-admin-icon-button" onClick={archive} disabled={busy} aria-label={t("admin.apps.archive").replace("{name}", application.name)}>
              <Archive size={16} />
            </button>
          )}
        </div>
      </div>
      <p className="catalog-admin-summary">{application.summary}</p>
      <div className="catalog-admin-controls">
        <button type="button" onClick={() => setReleaseOpen((open) => !open)}>
          <PackageOpen size={15} /> {t("admin.apps.releases")} ({application.releases.length})
        </button>
        <button type="button" onClick={() => setScreenshotsOpen((open) => !open)}>
          <ImagePlus size={15} /> {t("admin.apps.screenshots")} ({application.screenshots.length})
        </button>
      </div>
      {detailsOpen && (
        <form className="catalog-admin-details" onSubmit={saveDetails}>
          <div className="form-grid">
            <label className="field-label">{t("admin.apps.name")}<input name="name" defaultValue={application.name} minLength={2} maxLength={160} required /></label>
            <label className="field-label">{t("admin.apps.slug")}<input name="slug" defaultValue={application.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={180} required /></label>
            <label className="field-label">{t("admin.apps.developer")}<input name="developer" defaultValue={application.developer} minLength={2} maxLength={160} required /></label>
            <label className="field-label">{t("admin.apps.category")}<input name="category" defaultValue={application.category?.name ?? ""} maxLength={100} /></label>
            <label className="field-label">{t("admin.apps.iconStorageKey")}<input name="iconKey" defaultValue={application.iconKey ?? ""} maxLength={512} /></label>
            <label className="field-label">{t("admin.apps.uploadIcon")}<input type="file" accept={APPLICATION_ASSET_CONTENT_TYPES.join(",")} disabled={busy || !uploadsConfigured} onChange={(event) => uploadAsset(event, "iconKey", "admin.apps.iconUploaded")} /></label>
            <label className="field-label">{t("admin.apps.visibility")}<select name="status" defaultValue={application.status}><option value="DRAFT">{t("status.draft")}</option><option value="PUBLISHED">{t("status.published")}</option><option value="ARCHIVED">{t("status.archived")}</option></select></label>
            <label className="field-label catalog-field-wide">{t("admin.apps.shortDescription")}<textarea name="summary" defaultValue={application.summary} minLength={2} maxLength={280} rows={2} required /></label>
            <label className="field-label catalog-field-wide">{t("admin.apps.fullDescription")}<textarea name="description" defaultValue={application.description} minLength={2} maxLength={20000} rows={4} required /></label>
            <label className="field-label catalog-admin-checkbox"><input type="checkbox" name="featured" defaultChecked={application.featured} /> {t("admin.apps.featuredApplication")}</label>
          </div>
          <div className="form-actions">
            <Button disabled={busy}><Save size={14} /> {busy ? t("common.saving") : t("admin.apps.saveDetails")}</Button>
          </div>
        </form>
      )}
      {releaseOpen && (
        <div className="catalog-admin-subsection">
          <h3>{t("admin.apps.applicationReleases")}</h3>
          {application.releases.map((release) => (
            <div className="catalog-admin-release" key={release.id}>
              <span><strong>{release.platform.name}</strong> · v{release.version}</span>
              <StatusBadge tone={release.status === "AVAILABLE" ? "success" : release.status === "DISABLED" ? "neutral" : "warning"}>{t(`status.${release.status.toLowerCase()}`)}</StatusBadge>
              <button type="button" className="catalog-admin-icon-button" onClick={() => setReleaseAvailability(release.id, release.status === "AVAILABLE")} aria-label={release.status === "AVAILABLE" ? t("admin.apps.disableRelease") : t("admin.apps.publishRelease")}>
                {release.status === "AVAILABLE" ? <Archive size={15} /> : <Check size={15} />}
              </button>
            </div>
          ))}
          <form className="catalog-admin-inline-form" onSubmit={addRelease}>
            <label className="field-label catalog-field-wide">{t("admin.apps.uploadReleaseFile")}<input type="file" disabled={busy || !uploadsConfigured} onChange={uploadRelease} /></label>
            <label className="field-label">{t("admin.apps.platform")}<select name="platformCode" required defaultValue=""><option value="" disabled>{t("admin.apps.selectPlatform")}</option>{platforms.map((platform) => <option value={platform.code} key={platform.code}>{platform.name}</option>)}</select></label>
            <label className="field-label">{t("admin.apps.version")}<input name="version" maxLength={60} required /></label>
            <label className="field-label">{t("admin.apps.fileSizeBytes")}<input name="fileSizeBytes" type="number" min={1} required /></label>
            <label className="field-label">{t("admin.apps.fileStorageKey")}<input name="fileKey" maxLength={512} placeholder={t("admin.apps.releaseStoragePlaceholder")} required /></label>
            <label className="field-label catalog-field-wide">{t("admin.apps.checksum")}<input name="checksumSha256" minLength={64} maxLength={64} pattern="[a-fA-F0-9]{64}" required /></label>
            <label className="field-label catalog-field-wide">{t("admin.apps.releaseNotes")}<textarea name="releaseNotes" maxLength={20000} rows={2} /></label>
            <label className="field-label catalog-field-wide">{t("admin.apps.minimumRequirements")}<input name="minimumRequirements" maxLength={500} /></label>
            <div className="form-actions catalog-field-wide"><Button variant="secondary"><Plus size={14} /> {t("admin.apps.addDraftRelease")}</Button></div>
          </form>
          <p className="catalog-admin-muted">{t("admin.apps.releaseUploadLimit")}</p>
          {!downloadsConfigured && <p className="catalog-admin-muted">{t("admin.apps.downloadsUnavailableForRelease")}</p>}
        </div>
      )}
      {screenshotsOpen && (
        <div className="catalog-admin-subsection">
          <h3>{t("admin.apps.screenshotReferences")}</h3>
          {application.screenshots.map((screenshot) => (
            <div className="catalog-admin-release" key={screenshot.id}>
              <span><strong>{screenshot.storageKey}</strong>{screenshot.altText ? ` · ${screenshot.altText}` : ""}</span>
              <button type="button" className="catalog-admin-icon-button" onClick={() => deleteScreenshot(screenshot.id)} aria-label={t("admin.apps.removeScreenshot")}><Trash2 size={15} /></button>
            </div>
          ))}
          <form className="catalog-admin-inline-form" onSubmit={addScreenshot}>
            <label className="field-label">{t("admin.apps.uploadScreenshot")}<input type="file" accept={APPLICATION_ASSET_CONTENT_TYPES.join(",")} disabled={busy || !uploadsConfigured} onChange={(event) => uploadAsset(event, "storageKey", "admin.apps.screenshotUploaded")} /></label>
            <label className="field-label">{t("admin.apps.storageKey")}<input name="storageKey" maxLength={512} placeholder={t("admin.apps.screenshotStoragePlaceholder")} required /></label>
            <label className="field-label">{t("admin.apps.altText")}<input name="altText" maxLength={240} /></label>
            <label className="field-label">{t("common.sortOrder")}<input name="sortOrder" type="number" min={0} defaultValue={0} /></label>
            <div className="form-actions"><Button variant="secondary"><ImagePlus size={14} /> {t("admin.apps.addReference")}</Button></div>
          </form>
          <p className="catalog-admin-muted">{t("admin.apps.imageRequirements")}</p>
        </div>
      )}
    </Panel>
  );
}
