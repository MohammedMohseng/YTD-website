"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/src/components/site-header";
import { useLanguage } from "@/src/components/language-provider";
import { ButtonLink, Panel } from "@/src/components/ui";
import type { PublicApplication, PublicApplicationCard } from "@/src/shared/applications";

type AppCategory = { name: string; slug: string };

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function ApplicationCard({ application, index }: { application: PublicApplicationCard; index: number }) {
  const { t } = useLanguage();
  return (
    <Link href={`/apps/${application.slug}`} className="catalog-app-card panel">
      {application.iconUrl ? (
        <img className="catalog-app-icon" src={application.iconUrl} alt="" />
      ) : (
        <span className={`catalog-app-icon catalog-app-icon-${index % 3}`}>
          {initials(application.name)}
        </span>
      )}
      <div className="catalog-app-copy">
        <div className="catalog-app-title">
          <h2>{application.name}</h2>
          {application.featured && <span className="catalog-featured">{t("apps.featured")}</span>}
        </div>
        <p>{application.summary}</p>
        <div className="catalog-app-meta">
          <span>{application.category?.name ?? application.developer}</span>
          <span>{application.platforms.length ? application.platforms.join(" · ") : t("apps.platformsSoon")}</span>
        </div>
      </div>
      <ArrowUpRight className="catalog-app-arrow" size={18} />
    </Link>
  );
}

export function AppCatalog({
  applications,
  categories,
  filters,
}: {
  applications: PublicApplicationCard[];
  categories: AppCategory[];
  filters: { q: string; category: string; platform: string };
}) {
  const { t } = useLanguage();

  return (
    <div className="landing-page">
      <SiteHeader />
      <main className="catalog-page">
        <div className="catalog-heading">
          <span className="section-eyebrow">{t("apps.eyebrow")}</span>
          <h1>{t("apps.title")}</h1>
          <p>{t("apps.description")}</p>
        </div>
        <form className="catalog-filters" action="/apps">
          <label>
            <span className="sr-only">{t("apps.search")}</span>
            <input name="q" type="search" defaultValue={filters.q} placeholder={t("apps.search")} />
          </label>
          <label>
            <span className="sr-only">{t("apps.category")}</span>
            <select name="category" defaultValue={filters.category}>
              <option value="">{t("apps.allCategories")}</option>
              {categories.map((category) => (
                <option value={category.slug} key={category.slug}>{category.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">{t("apps.platform")}</span>
            <select name="platform" defaultValue={filters.platform}>
              <option value="">{t("apps.allPlatforms")}</option>
              <option value="ANDROID">Android</option>
              <option value="WINDOWS">Windows</option>
              <option value="LINUX">Linux</option>
            </select>
          </label>
          <button type="submit" className="button button-primary">{t("apps.filter")}</button>
        </form>
        <div className="catalog-results" aria-live="polite">
          {applications.map((application, index) => (
            <ApplicationCard application={application} index={index} key={application.id} />
          ))}
          {applications.length === 0 && (
            <Panel className="catalog-empty">
              <h2>{t("apps.emptyTitle")}</h2>
              <p>{t("apps.emptyDescription")}</p>
            </Panel>
          )}
        </div>
      </main>
      <footer className="site-footer">
        <Link className="brand" href="/">Digital Hub</Link>
        <span>© 2026 Digital Hub</span>
        <Link href="/">{t("common.backHome")}</Link>
      </footer>
    </div>
  );
}

export function ApplicationDetails({ application }: { application: PublicApplication }) {
  const { t } = useLanguage();

  return (
    <div className="landing-page">
      <SiteHeader />
      <main className="app-details-page">
        <Link className="text-link" href="/apps"><ArrowLeft size={15} /> {t("apps.backToCatalog")}</Link>
        <section className="app-details-hero">
          {application.iconUrl ? (
            <img className="app-details-icon" src={application.iconUrl} alt="" />
          ) : (
            <span className="app-details-icon app-details-icon-fallback">{initials(application.name)}</span>
          )}
          <div>
            <span className="section-eyebrow">{application.category?.name ?? t("apps.software")}</span>
            <h1>{application.name}</h1>
            <p>{application.summary}</p>
            <span className="app-details-developer">{t("apps.developedBy")} {application.developer}</span>
          </div>
        </section>
        <div className="app-details-grid">
          <div className="app-details-main">
            <Panel className="app-details-panel">
              <h2>{t("apps.about")}</h2>
              <p className="app-description">{application.description}</p>
            </Panel>
            {application.screenshots.some((screenshot) => screenshot.url) && (
              <Panel className="app-details-panel">
                <h2>{t("apps.screenshots")}</h2>
                <div className="app-screenshots">
                  {application.screenshots.filter((screenshot) => screenshot.url).map((screenshot) => (
                    <img
                      src={screenshot.url!}
                      alt={screenshot.altText ?? application.name}
                      loading="lazy"
                      key={screenshot.id}
                    />
                  ))}
                </div>
              </Panel>
            )}
            {application.related.length > 0 && (
              <section className="related-apps">
                <h2>{t("apps.related")}</h2>
                <div>{application.related.map((related, index) => (
                  <ApplicationCard application={related} index={index} key={related.id} />
                ))}</div>
              </section>
            )}
          </div>
          <aside className="app-releases">
            <Panel className="app-details-panel">
              <h2><Download size={17} /> {t("apps.downloads")}</h2>
              {application.releases.length ? application.releases.map((release) => (
                <div className="app-release" key={release.id}>
                  <div className="app-release-heading">
                    <strong>{release.platform.name}</strong>
                    <span>v{release.version}</span>
                  </div>
                  <small>{t("apps.fileSize")}: {formatBytes(release.fileSizeBytes)}</small>
                  {release.minimumRequirements && <small>{release.minimumRequirements}</small>}
                  <small className="app-checksum" title={release.checksumSha256}>
                    SHA-256: {release.checksumSha256.slice(0, 16)}…
                  </small>
                  {release.downloadUrl ? (
                    <ButtonLink
                      href={`/api/apps/${encodeURIComponent(application.slug)}/releases/${encodeURIComponent(release.id)}/download`}
                      className="app-download-button"
                    >
                      {t("apps.download")} <Download size={14} />
                    </ButtonLink>
                  ) : (
                    <p className="app-storage-notice" role="status">{t("apps.storageUnavailable")}</p>
                  )}
                  {release.releaseNotes && <p className="app-release-notes">{release.releaseNotes}</p>}
                </div>
              )) : (
                <p className="app-empty-release">{t("apps.noReleases")}</p>
              )}
              <p className="app-verified-note"><ShieldCheck size={15} /> {t("apps.checksumNotice")}</p>
            </Panel>
          </aside>
        </div>
        <Link className="app-back-link" href="/apps"><ArrowRight size={15} /> {t("apps.browseMore")}</Link>
      </main>
    </div>
  );
}

function formatBytes(bytes: string): string {
  const value = Number(bytes);
  if (!Number.isSafeInteger(value) || value <= 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** index;
  return `${Number(amount.toFixed(amount < 10 && index > 0 ? 1 : 0))} ${units[index]}`;
}
