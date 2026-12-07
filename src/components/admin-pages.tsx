"use client";

import Link from "next/link";
import { useLanguage } from "@/src/components/language-provider";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUpRightFromSquare,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileCheck2,
  FileClock,
  Filter,
  Layers3,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  UsersRound,
  WalletCards,
  Wrench,
} from "lucide-react";
import {
  Button,
  PageHeading,
  Panel,
  SectionTitle,
  StatCard,
  StatusBadge,
} from "@/src/components/ui";
import { ApplicationsAdmin } from "@/src/components/applications-admin";
import {
  AdminPaymentsWorkspace,
  AdminPlansWorkspace,
} from "@/src/components/admin-payment-workspaces";
import {
  AdminAuditWorkspace,
  AdminDashboardWorkspace,
  AdminServicesWorkspace,
  AdminSettingsWorkspace,
  AdminUsersWorkspace,
  type AdminDashboardSummary,
} from "@/src/components/admin-management-workspaces";
import type { AdminApplication } from "@/src/shared/applications";
import type { PlatformCode } from "@prisma/client";

const receipts = [
  [
    "Nadia Okafor",
    "nadia@pixelcraft.co",
    "Pro Pack · 2,500 pts",
    "Bank transfer",
    "$19.00",
    "Pending",
  ],
  [
    "Marcus Chen",
    "m.chen@linuxmail.org",
    "Studio Pack · 6,000 pts",
    "USDT transfer",
    "$39.00",
    "Pending",
  ],
  [
    "Elena Rostova",
    "elena@rostova.dev",
    "Starter Pack · 500 pts",
    "Bank transfer",
    "$5.00",
    "Approved",
  ],
  [
    "Tariq Al-Mansoor",
    "tariq@mediaflow.ae",
    "Pro Pack · 2,500 pts",
    "Bank transfer",
    "$19.00",
    "Pending",
  ],
];

const users = [
  [
    "NO",
    "Nadia Okafor",
    "nadia@pixelcraft.co",
    "Creator",
    "1,420 pts",
    "6",
    "Oct 14, 2026",
    "Active",
  ],
  [
    "MC",
    "Marcus Chen",
    "m.chen@linuxmail.org",
    "Developer",
    "385 pts",
    "2",
    "Nov 02, 2026",
    "Active",
  ],
  [
    "ER",
    "Elena Rostova",
    "elena@rostova.dev",
    "Member",
    "520 pts",
    "1",
    "Nov 19, 2026",
    "Active",
  ],
  [
    "TM",
    "Tariq Al-Mansoor",
    "tariq@mediaflow.ae",
    "Member",
    "0 pts",
    "0",
    "Nov 28, 2026",
    "Suspended",
  ],
];

const packages = [
  {
    name: "Starter Pack",
    points: "500",
    price: "$5",
    purchases: "1,240",
    color: "blue",
  },
  {
    name: "Pro Pack",
    points: "2,500",
    price: "$19",
    purchases: "3,810",
    color: "purple",
    popular: true,
  },
  {
    name: "Studio Pack",
    points: "6,000",
    price: "$39",
    purchases: "915",
    color: "green",
  },
  {
    name: "Enterprise Pack",
    points: "15,000",
    price: "$89",
    purchases: "210",
    color: "amber",
  },
];

export function AdminDashboard({ summary }: { summary: AdminDashboardSummary }) {
  return <AdminDashboardWorkspace summary={summary} />;
}

export function AdminSection({
  section,
  applicationData,
}: {
  section: string;
  applicationData?: {
    applications: AdminApplication[];
    platforms: Array<{ code: PlatformCode; name: string }>;
    downloadsConfigured: boolean;
    uploadsConfigured: boolean;
  };
}) {
  switch (section) {
    case "payments-receipts":
      return <AdminPaymentsWorkspace />;
    case "apps-software":
      if (!applicationData) throw new Error("Application management data was not loaded.");
      return <ApplicationsAdmin {...applicationData} />;
    case "plans-points":
      return <AdminPlansWorkspace />;
    case "services-features":
      return <AdminServicesWorkspace />;
    case "users-referrals":
      return <AdminUsersWorkspace />;
    case "platform-settings":
      return <AdminSettingsWorkspace />;
    case "audit-log":
      return <AdminAuditWorkspace />;
    default:
      return <NotFoundSection section={section} />;
  }
}

function PaymentsPage() {
  return (
    <>
      <PageHeading
        eyebrow="USERS & ECONOMY"
        title="Payments & receipts"
        description="Review manual payments and keep your transaction ledger in sync."
        action={
          <Button variant="secondary">
            <Download size={16} /> Export ledger
          </Button>
        }
      />
      <div className="stats-grid stats-grid-three">
        <StatCard
          label="Awaiting review"
          value="7 receipts"
          detail="$142.00 in pending payments"
          icon={FileClock}
          tone="amber"
        />
        <StatCard
          label="Approved this month"
          value="128 receipts"
          detail="$2,840.00 processed"
          icon={FileCheck2}
          tone="green"
        />
        <StatCard
          label="Needs attention"
          value="2 receipts"
          detail="Submitted more than 24h ago"
          icon={ShieldCheck}
          tone="purple"
        />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            <button className="tab-active">
              Pending <span>7</span>
            </button>
            <button>Approved</button>
            <button>Rejected</button>
          </div>
          <div className="table-tools">
            <label className="table-search">
              <Search size={16} />
              <input placeholder="Search reference or user" />
            </label>
            <button className="icon-button bordered">
              <Filter size={16} />
            </button>
          </div>
        </div>
        <ReceiptTable />
      </Panel>
    </>
  );
}

function ReceiptTable({ compact = false }: { compact?: boolean }) {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  return (
    <div className={`table-scroll ${compact ? "table-compact" : ""}`}>
      <table>
        <thead>
          <tr>
            <th>{t("admin.receipts.reference")}</th>
            <th>{t("admin.receipts.user")}</th>
            <th>{t("admin.receipts.package")}</th>
            <th>{t("admin.receipts.method")}</th>
            <th>{t("admin.receipts.amount")}</th>
            <th>{t("admin.services.status")}</th>
            <th>{compact ? t("admin.receipts.review") : t("admin.receipts.action")}</th>
          </tr>
        </thead>
        <tbody>
          {receipts.slice(0, compact ? 3 : undefined).map((row, i) => (
            <tr key={row[0]}>
              <td>
                <span className="mono-text">PAY-90{42 - i}</span>
                <small className="cell-caption">{new Date(Date.UTC(2026, 11, 5 - i)).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</small>
              </td>
              <td>
                <div className="person-cell">
                  <span className={`avatar avatar-${i % 3}`}>
                    {row[0]
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <span>
                    <strong>{row[0]}</strong>
                    <small>{row[1]}</small>
                  </span>
                </div>
              </td>
              <td>{row[2]}</td>
              <td>{row[3]}</td>
              <td>
                <strong>{row[4]}</strong>
              </td>
              <td>
                <StatusBadge
                  tone={row[5] === "Approved" ? "success" : "warning"}
                >
                  {t(`status.${row[5].toLowerCase()}`)}
                </StatusBadge>
              </td>
              <td>
                <button className="table-action">
                  {row[5] === "Pending" ? t("admin.receipts.review") : t("admin.receipts.view")}{" "}
                  <ArrowUpRightFromSquare size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!compact && (
        <div className="table-footer">
          <span>{t("admin.receipts.showing")}</span>
          <div>
            <button className="pagination-button" disabled>
              {t("common.previous")}
            </button>
            <button className="pagination-button">
              {t("common.next")} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlansPage() {
  return (
    <>
      <PageHeading
        eyebrow="USERS & ECONOMY"
        title="Plans & points"
        description="Configure points packages and the rewards that bring your community back."
        action={
          <Button>
            <Plus size={16} /> Create package
          </Button>
        }
      />
      <div className="package-grid">
        {packages.map((item) => (
          <Panel className="package-card" key={item.name}>
            {item.popular && (
              <span className="popular-label">MOST POPULAR</span>
            )}
            <div className={`package-mark package-${item.color}`}>
              <WalletCards size={19} />
            </div>
            <h2>{item.name}</h2>
            <p className="package-points">
              {item.points} <span>points</span>
            </p>
            <div className="package-price">
              <strong>{item.price}</strong>
              <span>USD</span>
            </div>
            <div className="package-purchases">{item.purchases} purchases</div>
            <Button variant="secondary" className="full-button">
              Edit package
            </Button>
          </Panel>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel>
          <SectionTitle
            title="Points economy rules"
            detail="Reward members for growing the community."
            action={<Button variant="secondary">Update rules</Button>}
          />
          <div className="rule-row">
            <div className="rule-symbol">✦</div>
            <div>
              <strong>Welcome bonus</strong>
              <small>New user account verified</small>
            </div>
            <strong className="rule-value">50 pts</strong>
          </div>
          <div className="rule-row">
            <div className="rule-symbol">↗</div>
            <div>
              <strong>Referral reward</strong>
              <small>Per qualified signup</small>
            </div>
            <strong className="rule-value">100 pts</strong>
          </div>
        </Panel>
        <Panel className="economy-summary">
          <div className="economy-orb">
            <WalletCards size={23} />
          </div>
          <span className="eyebrow">TOTAL POINTS ISSUED</span>
          <strong>2.48M</strong>
          <p>Points distributed across 14,820 members</p>
          <div className="mini-progress">
            <i />
          </div>
          <small>Wallet activity is up 8.2% this month</small>
        </Panel>
      </div>
    </>
  );
}

function ServicesPage() {
  const { t } = useLanguage();
  const rows = [
    ["4K Video Compressor", "Video tools", "25 pts", "2 GB", "Active"],
    ["PDF Merge & OCR", "PDF tools", "15 pts", "250 MB", "Active"],
    ["LUT & Preset Packs", "Downloads", "40 pts", "ZIP archive", "Active"],
    ["AI Audio Stem Splitter", "Future tools", "35 pts", "500 MB", "Beta"],
  ];
  return (
    <>
      <PageHeading
        eyebrow={t("admin.services.eyebrow")}
        title={t("admin.services.title")}
        description={t("admin.services.description")}
        action={
          <Button>
            <Plus size={16} /> {t("admin.services.add")}
          </Button>
        }
      />
      <Panel className="table-panel">
        <SectionTitle
          title={t("admin.services.marketplace")}
          detail={t("admin.services.marketplaceDescription")}
          action={
            <button className="select-control">
              <Settings2 size={15} /> {t("admin.services.settings")}
            </button>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("admin.services.serviceName")}</th>
                <th>{t("admin.services.category")}</th>
                <th>{t("admin.services.pointsCost")}</th>
                <th>{t("admin.services.inputLimit")}</th>
                <th>{t("admin.services.status")}</th>
                <th>{t("admin.services.action")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[0]}>
                  <td>
                    <div className="service-name">
                      <span className="service-icon">
                        <Wrench size={16} />
                      </span>
                      <strong>{row[0]}</strong>
                    </div>
                  </td>
                  <td>{t(`admin.services.${row[1] === "Video tools" ? "videoTools" : row[1] === "PDF tools" ? "pdfTools" : row[1] === "Downloads" ? "downloads" : "futureTools"}`)}</td>
                  <td>
                    <strong>{row[2]}</strong>
                  </td>
                  <td>{row[3]}</td>
                  <td>
                    <StatusBadge
                      tone={row[4] === "Beta" ? "purple" : "success"}
                    >
                      {t(`status.${row[4].toLowerCase()}`)}
                    </StatusBadge>
                  </td>
                  <td>
                    <button className="table-action">
                      {t("admin.services.configure")} <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel className="feature-flags">
        <SectionTitle
          title={t("admin.services.featureFlags")}
          detail={t("admin.services.featureFlagsDescription")}
        />
        <div className="feature-row">
          <span className="feature-flag-icon">
            <UsersRound size={17} />
          </span>
          <div>
            <strong>{t("admin.services.referralProgram")}</strong>
            <small>{t("admin.services.referralDescription")}</small>
          </div>
          <StatusBadge>{t("status.enabled")}</StatusBadge>
        </div>
        <div className="feature-row">
          <span className="feature-flag-icon">
            <FileCheck2 size={17} />
          </span>
          <div>
            <strong>{t("admin.services.manualReceipts")}</strong>
            <small>{t("admin.services.manualReceiptsDescription")}</small>
          </div>
          <StatusBadge>{t("status.enabled")}</StatusBadge>
        </div>
      </Panel>
    </>
  );
}

function UsersPage() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  return (
    <>
      <PageHeading
        eyebrow={t("admin.users.eyebrow")}
        title={t("admin.users.title")}
        description={t("admin.users.description")}
        action={
          <Button>
            <Plus size={16} /> {t("admin.users.invite")}
          </Button>
        }
      />
      <div className="stats-grid stats-grid-three">
        <StatCard
          label={t("admin.users.registered")}
          value={new Intl.NumberFormat(locale).format(14820)}
          detail={t("admin.users.verifiedEmails")}
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label={t("admin.users.activeReferrers")}
          value={new Intl.NumberFormat(locale).format(1940)}
          detail={`${new Intl.NumberFormat(locale).format(3410)} ${t("admin.users.referredSignups")}`}
          icon={ArrowUpRight}
          tone="purple"
        />
        <StatCard
          label={t("admin.users.rewardsIssued")}
          value={`${new Intl.NumberFormat(locale).format(341000)} ${t("common.pointsAbbreviation")}`}
          detail={t("admin.users.perQualifiedInvite")}
          icon={WalletCards}
          tone="green"
        />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            <button className="tab-active">
              {t("admin.users.allUsers")} <span>{new Intl.NumberFormat(locale).format(14820)}</span>
            </button>
            <button>{t("status.active")}</button>
            <button>{t("status.suspended")}</button>
          </div>
          <div className="table-tools">
            <label className="table-search">
              <Search size={16} />
              <input placeholder={t("admin.users.searchPlaceholder")} />
            </label>
            <button className="icon-button bordered">
              <Filter size={16} />
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("admin.receipts.user")}</th>
                <th>{t("admin.users.role")}</th>
                <th>{t("admin.users.walletBalance")}</th>
                <th>{t("admin.users.referrals")}</th>
                <th>{t("admin.users.joined")}</th>
                <th>{t("admin.services.status")}</th>
                <th>{t("admin.users.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((row, i) => (
                <tr key={row[1]}>
                  <td>
                    <div className="person-cell">
                      <span className={`avatar avatar-${i}`}>{row[0]}</span>
                      <span>
                        <strong>{row[1]}</strong>
                        <small>{row[2]}</small>
                      </span>
                    </div>
                  </td>
                  <td>{t(`admin.users.role${row[3]}`)}</td>
                  <td>{new Intl.NumberFormat(locale).format(Number(row[4].replace(/[^\d]/g, "")))} {t("common.pointsAbbreviation")}</td>
                  <td>{new Intl.NumberFormat(locale).format(Number(row[5]))}</td>
                  <td>{new Date(row[6]).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })}</td>
                  <td>
                    <StatusBadge
                      tone={row[7] === "Active" ? "success" : "danger"}
                    >
                      {t(`status.${row[7].toLowerCase()}`)}
                    </StatusBadge>
                  </td>
                  <td>
                    <button className="table-action">
                      {t("admin.users.manage")} <ChevronRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>{t("admin.users.showing").replace("{shown}", new Intl.NumberFormat(locale).format(4)).replace("{total}", new Intl.NumberFormat(locale).format(14820))}</span>
          <div>
            <button className="pagination-button" disabled>
              {t("common.previous")}
            </button>
            <button className="pagination-button">
              {t("common.next")} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}

function NotFoundSection({ section }: { section: string }) {
  const { t } = useLanguage();
  return (
    <div className="not-found">
      <span className="empty-icon">
        <Settings2 size={24} />
      </span>
      <h1>{t("admin.notFound.title")}</h1>
      <p>{t("admin.notFound.description").replace("{section}", section)}</p>
      <Link className="text-link" href="/admin">
        {t("admin.notFound.back")} <ArrowRight size={15} />
      </Link>
    </div>
  );
}
