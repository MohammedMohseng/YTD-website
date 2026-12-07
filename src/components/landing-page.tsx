"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Cloud,
  Command,
  FileText,
  LockKeyhole,
  MonitorDown,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/src/components/site-header";
import { ButtonLink, Panel } from "@/src/components/ui";
import { useLanguage } from "@/src/components/language-provider";
import type { PublicApplicationCard } from "@/src/shared/applications";

const services = [
  {
    icon: Video,
    category: "landing.videoTools",
    name: "landing.videoCompressor",
    points: "25",
    desc: "landing.videoCompressorDesc",
    tone: "service-purple",
    href: "/tools/video-downloader",
  },
  {
    icon: FileText,
    category: "landing.pdfTools",
    name: "landing.pdfMerge",
    points: "15",
    desc: "landing.pdfMergeDesc",
    tone: "service-blue",
    href: "/tools/pdf-editor",
  },
  {
    icon: Sparkles,
    category: "landing.creativeTools",
    name: "landing.audioSplitter",
    points: "35",
    desc: "landing.audioSplitterDesc",
    tone: "service-peach",
    href: "/tools/video-downloader",
  },
];

export function LandingPage({
  applications,
}: {
  applications: PublicApplicationCard[];
}) {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";

  return (
    <div className="landing-page">
      <SiteHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="announcement">
              <span className="announcement-dot" /> {t("landing.announcement")} <ArrowRight size={13} />
            </div>
            <h1>
              {t("landing.titleStart")}
              <br />
              <span>{t("landing.titleEnd")}</span>
            </h1>
            <p className="hero-description">
              {t("landing.description")}
            </p>
            <div className="hero-actions">
              <ButtonLink href="#services">
                {t("landing.exploreServices")} <ArrowUpRight size={16} />
              </ButtonLink>
              <Link href="#apps" className="hero-secondary">
                <span className="play-button">
                  <Play size={13} fill="currentColor" />
                </span>{" "}
                {t("landing.seeHow")}
              </Link>
            </div>
            <div className="hero-proof">
              <div className="proof-avatars">
                <span>AM</span>
                <span>SK</span>
                <span>JM</span>
                <span>+</span>
              </div>
              <span>
                <strong>14,800+</strong> {t("landing.creatorsAlreadyHere")}
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-glow" />
            <div className="visual-orbit orbit-outer" />
            <div className="visual-orbit orbit-inner" />
            <div className="hero-dashboard-card">
              <div className="mock-topbar">
                <span className="mock-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span>{t("landing.yourWorkspace")}</span>
                <span className="mock-avatar">AM</span>
              </div>
              <div className="mock-welcome">
                <small>{t("landing.monday")}</small>
                <strong>{t("landing.ideasInMotion")}</strong>
              </div>
              <div className="mock-balance">
                <div className="mock-balance-icon">
                  <Sparkles size={16} />
                </div>
                <span>
                  <small>{t("landing.pointsBalance")}</small>
                  <strong>
                    {new Intl.NumberFormat(locale).format(1250)} <small>{t("common.pointsAbbreviation")}</small>
                  </strong>
                </span>
                <span className="mock-trend">↗ 12%</span>
              </div>
              <div className="mock-tools-label">{t("landing.pickUp")}</div>
              <div className="mock-tool">
                <span className="mock-tool-icon mock-video">
                  <Video size={16} />
                </span>
                <span>
                  <strong>{t("landing.videoDownloader")}</strong>
                  <small>{t("landing.ready")}</small>
                </span>
                <ArrowRight size={15} />
              </div>
              <div className="mock-tool">
                <span className="mock-tool-icon mock-pdf">
                  <FileText size={16} />
                </span>
                <span>
                  <strong>{t("landing.pdfEditor")}</strong>
                  <small>{t("landing.recentDocuments")}</small>
                </span>
                <ArrowRight size={15} />
              </div>
              <div className="mock-progress">
                <span>{t("landing.workspace")}</span>
                <span>{t("landing.toolsExplored")}</span>
                <div>
                  <i />
                </div>
              </div>
            </div>
            <div className="floating-card floating-verified">
              <span>
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>{t("landing.verifiedSecure")}</strong>
                <small>{t("landing.downloadChecked")}</small>
              </div>
            </div>
            <div className="floating-card floating-speed">
              <span>
                <Zap size={17} fill="currentColor" />
              </span>
              <div>
                <strong>{t("landing.momentum")}</strong>
                <small>{t("landing.toolsWork")}</small>
              </div>
            </div>
          </div>
          <div className="hero-bottom-note">
            <span>↓</span> {t("landing.scroll")}
          </div>
        </section>
        <section className="trust-strip">
          <span>{t("landing.builtForWork")}</span>
          <div>
            <span>
              <Cloud size={17} /> {t("landing.cloudServices")}
            </span>
            <span>
              <MonitorDown size={17} /> {t("landing.desktopPlatforms")}
            </span>
            <span>
              <LockKeyhole size={17} /> {t("landing.privacy")}
            </span>
            <span>
              <ShieldCheck size={17} /> {t("landing.verifiedDownloads")}
            </span>
          </div>
        </section>
        <section className="content-section services-section" id="services">
          <div className="section-intro">
            <div>
              <span className="section-eyebrow">{t("landing.sectionEyebrow")}</span>
              <h2>
                {t("landing.getThingsDone")}
                <br />
                <span>{t("landing.backToCreate")}</span>
              </h2>
            </div>
            <p>
              {t("landing.servicesDescription")}
            </p>
          </div>
          <div className="service-grid">
            {services.map(({ icon: Icon, ...service }) => (
              <Link
                className="service-card"
                href={service.href}
                key={service.name}
              >
                <div className={`service-icon ${service.tone}`}>
                  <Icon size={20} />
                </div>
                <div className="service-meta">
                  <span>{t(service.category)}</span>
                  <span>{new Intl.NumberFormat(locale).format(Number(service.points))} {t("common.pointsAbbreviation")}</span>
                </div>
                <h3>{t(service.name)}</h3>
                <p>{t(service.desc)}</p>
                <span className="service-link">
                  {t("landing.openTool")} <ArrowRight size={14} />
                </span>
              </Link>
            ))}
          </div>
          <div className="section-footer">
            <span>{t("landing.moreTools")}</span>
            <Link href="/tools/pdf-editor" className="text-link">
              {t("landing.allServices")} <ArrowRight size={15} />
            </Link>
          </div>
        </section>
        <section className="apps-section" id="apps">
          <div className="apps-section-inner">
            <div className="section-intro">
              <div>
                <span className="section-eyebrow">
                  {t("landing.softwareEyebrow")}
                </span>
                <h2>
                  {t("landing.toolkit")}
                  <br />
                  <span>{t("landing.handpicked")}</span>
                </h2>
              </div>
              <p>
                {t("landing.appsDescription")}
              </p>
            </div>
            <div className="apps-showcase">
              {applications.map((app, index) => (
                <Link
                  className="software-card panel software-card-link"
                  href={`/apps/${app.slug}`}
                  key={app.id}
                >
                  <div className={`software-mark ${["app-violet", "app-blue", "app-green"][index % 3]}`}>
                    {app.name.slice(0, 2).toUpperCase()}
                  </div>
                  {app.featured && (
                    <span className="verified-tag">
                      <Check size={11} /> {t("landing.featured")}
                    </span>
                  )}
                  <h3>{app.name}</h3>
                  <p>{app.category?.name ?? app.developer}</p>
                  <div className="software-card-bottom">
                    <span>{app.platforms.join(" · ") || t("landing.platformsSoon")}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </Link>
              ))}
              {applications.length === 0 && (
                <Panel className="software-empty">
                  <h3>{t("landing.noApps")}</h3>
                  <p>{t("landing.noAppsDescription")}</p>
                </Panel>
              )}
            </div>
            <div className="apps-callout">
              <span className="callout-shield">
                <ShieldCheck size={21} />
              </span>
              <span>
                <strong>{t("landing.everyFileVerified")}</strong>
                <small>
                  {t("landing.checksumDescription")}
                </small>
              </span>
              <Link href="/apps">
                {t("landing.browseApps")} <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>
        <section className="pricing-section" id="pricing">
          <div className="pricing-copy">
            <span className="section-eyebrow">{t("landing.fairDesign")}</span>
            <h2>
              {t("landing.payOnly")}
              <br />
              {t("landing.whatUseStart")} <span>{t("landing.whatUseHighlight")}</span>
            </h2>
            <p>
              {t("landing.pricingDescription")}
            </p>
            <Link href="/account/points-wallet" className="text-link">
              {t("landing.pointsPricing")} <ArrowRight size={15} />
            </Link>
          </div>
          <div className="pricing-card">
            <div className="pricing-spark">✦</div>
            <span className="eyebrow">{t("landing.flexiblePoints")}</span>
            <h3>{t("landing.yourWorkPace")}</h3>
            <p>
              {t("landing.simplePoints")}
            </p>
            <div className="pricing-example">
              <span>
                <FileText size={17} /> {t("landing.pdfToolsLabel")}
              </span>
              <strong>{t("landing.fromPoints").replace("{count}", new Intl.NumberFormat(locale).format(15))}</strong>
            </div>
            <div className="pricing-example">
              <span>
                <Video size={17} /> {t("landing.videoToolsLabel")}
              </span>
              <strong>{t("landing.fromPoints").replace("{count}", new Intl.NumberFormat(locale).format(25))}</strong>
            </div>
            <div className="pricing-example">
              <span>
                <MonitorDown size={17} /> {t("landing.desktopApps")}
              </span>
              <strong>{t("landing.alwaysFree")}</strong>
            </div>
            <ButtonLink href="/register" className="full-button">
              {t("landing.freeAccount")} <ArrowRight size={15} />
            </ButtonLink>
          </div>
        </section>
        <section className="final-cta">
          <div className="cta-star">✳</div>
          <span className="section-eyebrow">{t("landing.goodWork")}</span>
          <h2>
            {t("landing.lessSwitching")}
            <br />
            <span>{t("landing.moreProgress")}</span>
          </h2>
          <p>{t("landing.nextIdea")}</p>
          <ButtonLink href="/register">
            {t("landing.startFree")} <ArrowRight size={16} />
          </ButtonLink>
        </section>
      </main>
      <footer className="site-footer">
        <Link className="brand" href="/">
          <span className="brand-mark">
            <Command size={17} />
          </span>
          <span>
            digital<span className="brand-light">hub</span>
          </span>
        </Link>
        <span>© 2026 Digital Hub. {t("landing.footer")}</span>
        <div>
          <Link href="/login">{t("common.login")}</Link>
          <Link href="/admin">{t("landing.adminConsole")}</Link>
          <Link href="/account/profile">{t("landing.myAccount")}</Link>
        </div>
      </footer>
    </div>
  );
}
