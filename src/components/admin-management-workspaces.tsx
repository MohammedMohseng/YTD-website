"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileClock,
  History,
  LoaderCircle,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  UsersRound,
  WalletCards,
  Wrench,
} from "lucide-react";
import { useLanguage } from "@/src/components/language-provider";
import {
  Button,
  EmptyState,
  PageHeading,
  Panel,
  SectionTitle,
  StatCard,
  StatusBadge,
} from "@/src/components/ui";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";

type UserStatus = "ACTIVE" | "SUSPENDED";
const UserStatus = { ACTIVE: "ACTIVE", SUSPENDED: "SUSPENDED" } as const;
type ReferralStatus = "PENDING" | "QUALIFIED" | "REWARDED" | "REVIEW_REQUIRED";
const ReferralStatus = {
  PENDING: "PENDING",
  QUALIFIED: "QUALIFIED",
  REWARDED: "REWARDED",
  REVIEW_REQUIRED: "REVIEW_REQUIRED",
} as const;
type ServiceCategory = "VIDEO" | "PDF" | "DOWNLOADS";
const ServiceCategory = { VIDEO: "VIDEO", PDF: "PDF", DOWNLOADS: "DOWNLOADS" } as const;

type AdminUser = {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  creditBalance: string;
  createdAt: string;
  referrals: number;
};

type AdminReferral = {
  id: string;
  status: ReferralStatus;
  referralCode: string;
  createdAt: string;
  qualifiedAt: string | null;
  referrer: { name: string; email: string };
  referredUser: { name: string; email: string };
  reward: { credits: string; status: string } | null;
};

type AdminService = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ServiceCategory;
  pointsCost: string;
  isActive: boolean;
  usages: number;
};

type AdminSetting = { key: string; value: unknown; editable: boolean };
type AdminAuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: unknown;
  ipAddress: string | null;
  createdAt: string;
  actorName: string;
  actorEmail: string;
};
type PageResult<T> = { total: number; page: number; pageSize: number };

export type AdminDashboardSummary = {
  totalUsers: number;
  newUsersLastWeek: number;
  applicationCount: number;
  publishedApplications: number;
  activePlatformCount: number;
  circulatingCredits: string;
  pendingPayments: number;
  activeServices: number;
  completedJobsThisMonth: number;
  approvedPaymentsThisMonth: number;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: string;
    actorName: string;
  }>;
};

async function requestJson<T>(
  response: Response,
  t: (key: string) => string,
  fallbackKey: string,
): Promise<T> {
  const payload = (await response.json()) as ApiErrorPayload & T;
  if (!response.ok) {
    throw new Error(getApiErrorMessage(payload, t, fallbackKey));
  }
  return payload;
}

function formattedDate(value: string, locale: string) {
  return new Date(value).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formattedNumber(value: number | string, locale: string) {
  const numeric =
    typeof value === "string" && /^-?\d+$/.test(value) ? BigInt(value) : Number(value);
  return new Intl.NumberFormat(locale).format(numeric);
}

function paginationLabel(
  result: PageResult<unknown>,
  t: (key: string) => string,
  locale: string,
) {
  const start = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const end = Math.min(result.page * result.pageSize, result.total);
  return t("admin.manage.showing")
    .replace("{shown}", new Intl.NumberFormat(locale).format(end - start + (start ? 1 : 0)))
    .replace("{total}", new Intl.NumberFormat(locale).format(result.total));
}

function Pagination({
  result,
  onPage,
  t,
  locale,
}: {
  result: PageResult<unknown>;
  onPage: (page: number) => void;
  t: (key: string) => string;
  locale: string;
}) {
  return (
    <div className="table-footer">
      <span>{paginationLabel(result, t, locale)}</span>
      <div>
        <button
          className="pagination-button"
          disabled={result.page <= 1}
          onClick={() => onPage(result.page - 1)}
        >
          {t("common.previous")}
        </button>
        <button
          className="pagination-button"
          disabled={result.page * result.pageSize >= result.total}
          onClick={() => onPage(result.page + 1)}
        >
          {t("common.next")} <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
}

export function AdminDashboardWorkspace({
  summary,
}: {
  summary: AdminDashboardSummary;
}) {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const number = (value: number | string) => formattedNumber(value, locale);
  const date = new Date().toLocaleDateString(locale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
    <>
      <PageHeading
        eyebrow={date.toLocaleUpperCase(locale)}
        title={t("admin.dashboard.greeting")}
        description={t("admin.dashboard.description")}
      />
      <div className="stats-grid stats-grid-four">
        <StatCard
          label={t("admin.dashboard.totalUsers")}
          value={number(summary.totalUsers)}
          detail={t("admin.dashboard.newThisWeek").replace(
            "{count}",
            number(summary.newUsersLastWeek),
          )}
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label={t("admin.dashboard.apps")}
          value={number(summary.applicationCount)}
          detail={t("admin.dashboard.publishedApps").replace(
            "{count}",
            number(summary.publishedApplications),
          )}
          icon={ShieldCheck}
          tone="purple"
        />
        <StatCard
          label={t("admin.dashboard.pointsCirculating")}
          value={number(summary.circulatingCredits)}
          detail={t("admin.dashboard.activeServicesCount").replace(
            "{count}",
            number(summary.activeServices),
          )}
          icon={WalletCards}
          tone="green"
        />
        <StatCard
          label={t("admin.dashboard.pendingReceipts")}
          value={number(summary.pendingPayments)}
          detail={t("admin.dashboard.awaitingReview")}
          icon={FileClock}
          tone="amber"
        />
      </div>
      <div className="dashboard-grid">
        <Panel className="quick-stats">
          <SectionTitle
            title={t("admin.dashboard.snapshot")}
            detail={t("admin.dashboard.liveLook")}
          />
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-blue">
              <Wrench size={17} />
            </span>
            <span>
              <strong>{number(summary.completedJobsThisMonth)}</strong>
              <small>{t("admin.dashboard.jobsThisMonth")}</small>
            </span>
          </div>
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-green">
              <WalletCards size={17} />
            </span>
            <span>
              <strong>{number(summary.approvedPaymentsThisMonth)}</strong>
              <small>{t("admin.dashboard.approvedPaymentsThisMonth")}</small>
            </span>
          </div>
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-purple">
              <Settings2 size={17} />
            </span>
            <span>
              <strong>{number(summary.activePlatformCount)}</strong>
              <small>{t("admin.dashboard.activePlatformsCount")}</small>
            </span>
          </div>
        </Panel>
        <Panel className="table-panel">
          <SectionTitle
            title={t("admin.dashboard.recentActivity")}
            detail={t("admin.dashboard.recentActivityDescription")}
            action={
              <Link className="text-link" href="/admin/audit-log">
                {t("admin.dashboard.viewAuditLog")} <ArrowRight size={15} />
              </Link>
            }
          />
          {summary.recentActivity.length === 0 ? (
            <EmptyState
              icon={History}
              title={t("admin.manage.empty")}
              description={t("admin.dashboard.noActivity")}
            />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{t("admin.audit.action")}</th>
                    <th>{t("admin.audit.entity")}</th>
                    <th>{t("admin.audit.actor")}</th>
                    <th>{t("admin.audit.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentActivity.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.action.replaceAll("_", " ")}</strong></td>
                      <td>{item.entityType}</td>
                      <td>{item.actorName}</td>
                      <td>{formattedDate(item.createdAt, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

export function AdminUsersWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [tab, setTab] = useState<"users" | "referrals">("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [referrals, setReferrals] = useState<AdminReferral[]>([]);
  const [stats, setStats] = useState({
    registered: 0,
    activeReferrers: 0,
    referredSignups: 0,
    rewardsIssued: "0",
  });
  const [result, setResult] = useState<PageResult<unknown>>({
    total: 0,
    page: 1,
    pageSize: 25,
  });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [walletTarget, setWalletTarget] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: String(page) });
      if (search) query.set("q", search);
      if (status) query.set("status", status);
      if (tab === "users") {
        const payload = await requestJson<{
          result: PageResult<AdminUser> & {
            users: AdminUser[];
            stats: typeof stats;
          };
        }>(
          await fetch(`/api/admin/users?${query}`, { cache: "no-store" }),
          t,
          "admin.manage.loadError",
        );
        setUsers(payload.result.users);
        setStats(payload.result.stats);
        setResult(payload.result);
      } else {
        const payload = await requestJson<{
          result: PageResult<AdminReferral> & { referrals: AdminReferral[] };
        }>(
          await fetch(`/api/admin/referrals?${query}`, { cache: "no-store" }),
          t,
          "admin.manage.loadError",
        );
        setReferrals(payload.result.referrals);
        setResult(payload.result);
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : t("admin.manage.loadError"),
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status, tab, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function changeStatus(user: AdminUser) {
    setSavingId(user.id);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch(`/api/admin/users/${user.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            status:
              user.status === UserStatus.ACTIVE
                ? UserStatus.SUSPENDED
                : UserStatus.ACTIVE,
          }),
        }),
        t,
        "admin.manage.saveError",
      );
      setNotice(t("admin.manage.statusSaved"));
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSavingId("");
    }
  }

  async function adjustWallet(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault();
    setSavingId(userId);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch(`/api/admin/users/${userId}/wallet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ amount, reason }),
        }),
        t,
        "admin.manage.saveError",
      );
      setWalletTarget("");
      setAmount("");
      setReason("");
      setNotice(t("admin.manage.walletSaved"));
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSavingId("");
    }
  }

  async function flagReferral(referralId: string) {
    setSavingId(referralId);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch(`/api/admin/referrals/${referralId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: ReferralStatus.REVIEW_REQUIRED }),
        }),
        t,
        "admin.manage.saveError",
      );
      setNotice(t("admin.manage.reviewSaved"));
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSavingId("");
    }
  }

  const statusTone = (value: string): "success" | "warning" | "danger" | "neutral" => {
    if (value === "ACTIVE" || value === "REWARDED" || value === "PAID") return "success";
    if (value === "SUSPENDED") return "danger";
    if (value === "REVIEW_REQUIRED" || value === "PENDING" || value === "QUALIFIED") {
      return "warning";
    }
    return "neutral";
  };

  return (
    <>
      <PageHeading
        eyebrow={t("admin.users.eyebrow")}
        title={t("admin.users.title")}
        description={t("admin.users.description")}
      />
      <div className="stats-grid stats-grid-three">
        <StatCard
          label={t("admin.users.registered")}
          value={new Intl.NumberFormat(locale).format(stats.registered)}
          detail={t("admin.manage.allRegistered")}
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label={t("admin.users.activeReferrers")}
          value={new Intl.NumberFormat(locale).format(stats.activeReferrers)}
          detail={`${new Intl.NumberFormat(locale).format(stats.referredSignups)} ${t("admin.users.referredSignups")}`}
          icon={UsersRound}
          tone="purple"
        />
        <StatCard
          label={t("admin.users.rewardsIssued")}
          value={`${formattedNumber(stats.rewardsIssued, locale)} ${t("common.pointsAbbreviation")}`}
          detail={t("admin.manage.paidRewards")}
          icon={WalletCards}
          tone="green"
        />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            <button
              className={tab === "users" ? "tab-active" : ""}
              onClick={() => {
                setTab("users");
                setPage(1);
                setStatus("");
              }}
            >
              {t("admin.manage.usersTab")}
            </button>
            <button
              className={tab === "referrals" ? "tab-active" : ""}
              onClick={() => {
                setTab("referrals");
                setPage(1);
                setStatus("");
              }}
            >
              {t("admin.manage.referralsTab")}
            </button>
          </div>
          <div className="table-tools">
            <label className="table-search">
              <Search size={16} />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("admin.users.searchPlaceholder")}
              />
            </label>
            <select
              className="select-control"
              aria-label={t("admin.manage.filterStatus")}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("admin.manage.allStatuses")}</option>
              {tab === "users" ? (
                <>
                  <option value={UserStatus.ACTIVE}>{t("status.active")}</option>
                  <option value={UserStatus.SUSPENDED}>{t("status.suspended")}</option>
                </>
              ) : (
                Object.values(ReferralStatus).map((value) => (
                  <option key={value} value={value}>{t(`admin.manage.referral.${value}`)}</option>
                ))
              )}
            </select>
          </div>
        </div>
        {error && <p className="catalog-admin-error" role="alert">{error}</p>}
        {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
        {loading ? (
          <p className="catalog-admin-loading"><LoaderCircle className="spin" size={17} /> {t("common.loading")}</p>
        ) : tab === "users" ? (
          users.length === 0 ? (
            <EmptyState icon={UsersRound} title={t("admin.manage.empty")} description={t("admin.manage.noUsers")} />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{t("admin.receipts.user")}</th>
                    <th>{t("admin.users.walletBalance")}</th>
                    <th>{t("admin.users.referrals")}</th>
                    <th>{t("admin.users.joined")}</th>
                    <th>{t("admin.services.status")}</th>
                    <th>{t("admin.users.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user, index) => (
                    <tr key={user.id}>
                      <td>
                        <div className="person-cell">
                          <span className={`avatar avatar-${index % 4}`}>
                            {user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                          </span>
                          <span><strong>{user.name}</strong><small>{user.email}</small></span>
                        </div>
                      </td>
                      <td>{formattedNumber(user.creditBalance, locale)} {t("common.pointsAbbreviation")}</td>
                      <td>{new Intl.NumberFormat(locale).format(user.referrals)}</td>
                      <td>{formattedDate(user.createdAt, locale)}</td>
                      <td><StatusBadge tone={statusTone(user.status)}>{t(`status.${user.status.toLowerCase()}`)}</StatusBadge></td>
                      <td>
                        <div className="admin-action-stack">
                          <Button
                            variant="secondary"
                            disabled={savingId === user.id}
                            onClick={() => void changeStatus(user)}
                          >
                            {user.status === UserStatus.ACTIVE ? t("admin.manage.suspend") : t("admin.manage.reactivate")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setWalletTarget(walletTarget === user.id ? "" : user.id);
                              setAmount("");
                              setReason("");
                            }}
                          >
                            {t("admin.manage.adjustWallet")}
                          </Button>
                        </div>
                        {walletTarget === user.id && (
                          <form className="admin-inline-form" onSubmit={(event) => void adjustWallet(event, user.id)}>
                            <input
                              required
                              value={amount}
                              onChange={(event) => setAmount(event.target.value)}
                              placeholder={t("admin.manage.signedAmount")}
                              aria-label={t("admin.manage.signedAmount")}
                            />
                            <input
                              required
                              minLength={5}
                              maxLength={400}
                              value={reason}
                              onChange={(event) => setReason(event.target.value)}
                              placeholder={t("admin.manage.reason")}
                              aria-label={t("admin.manage.reason")}
                            />
                            <Button disabled={savingId === user.id}><Save size={14} /> {t("admin.manage.applyAdjustment")}</Button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : referrals.length === 0 ? (
          <EmptyState icon={UsersRound} title={t("admin.manage.empty")} description={t("admin.manage.noReferrals")} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("admin.manage.referrer")}</th>
                  <th>{t("admin.manage.referredUser")}</th>
                  <th>{t("admin.manage.referralCode")}</th>
                  <th>{t("admin.users.joined")}</th>
                  <th>{t("admin.services.status")}</th>
                  <th>{t("admin.users.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((referral) => (
                  <tr key={referral.id}>
                    <td><strong>{referral.referrer.name}</strong><small className="cell-caption">{referral.referrer.email}</small></td>
                    <td><strong>{referral.referredUser.name}</strong><small className="cell-caption">{referral.referredUser.email}</small></td>
                    <td><span className="mono-text">{referral.referralCode}</span></td>
                    <td>{formattedDate(referral.createdAt, locale)}</td>
                    <td>
                      <StatusBadge tone={statusTone(referral.status)}>
                        {t(`admin.manage.referral.${referral.status}`)}
                      </StatusBadge>
                      {referral.reward && <small className="cell-caption">{formattedNumber(referral.reward.credits, locale)} {t("common.pointsAbbreviation")} · {referral.reward.status}</small>}
                    </td>
                    <td>
                      {referral.status === ReferralStatus.PENDING || referral.status === ReferralStatus.QUALIFIED ? (
                        <Button
                          variant="secondary"
                          disabled={savingId === referral.id}
                          onClick={() => void flagReferral(referral.id)}
                        >
                          {savingId === referral.id ? <LoaderCircle className="spin" size={14} /> : <ShieldCheck size={14} />}
                          {t("admin.manage.flagForReview")}
                        </Button>
                      ) : <span className="cell-caption">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && result.total > result.pageSize && (
          <Pagination result={result} onPage={setPage} t={t} locale={locale} />
        )}
      </Panel>
    </>
  );
}

type ServiceForm = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  category: ServiceCategory;
  pointsCost: string;
  isActive: boolean;
};

const EMPTY_SERVICE: ServiceForm = {
  name: "",
  slug: "",
  description: "",
  category: ServiceCategory.VIDEO,
  pointsCost: "0",
  isActive: true,
};

export function AdminServicesWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [services, setServices] = useState<AdminService[]>([]);
  const [editor, setEditor] = useState<ServiceForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await requestJson<{ services: AdminService[] }>(
        await fetch("/api/admin/services", { cache: "no-store" }),
        t,
        "admin.manage.loadError",
      );
      setServices(payload.services);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("admin.manage.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void loadServices(); }, [loadServices]);

  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch(editor.id ? `/api/admin/services/${editor.id}` : "/api/admin/services", {
          method: editor.id ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: editor.name,
            slug: editor.slug,
            description: editor.description,
            category: editor.category,
            pointsCost: editor.pointsCost,
            isActive: editor.isActive,
          }),
        }),
        t,
        "admin.manage.saveError",
      );
      setEditor(null);
      setNotice(t("admin.manage.serviceSaved"));
      await loadServices();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleService(service: AdminService) {
    setSavingId(service.id);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch(`/api/admin/services/${service.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ isActive: !service.isActive }),
        }),
        t,
        "admin.manage.saveError",
      );
      setNotice(t("admin.manage.serviceSaved"));
      await loadServices();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSavingId("");
    }
  }

  return (
    <>
      <PageHeading
        eyebrow={t("admin.services.eyebrow")}
        title={t("admin.services.title")}
        description={t("admin.services.description")}
        action={<Button onClick={() => setEditor({ ...EMPTY_SERVICE })}><Wrench size={16} /> {t("admin.services.add")}</Button>}
      />
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      {editor && (
        <Panel className="table-panel">
          <SectionTitle title={editor.id ? t("admin.manage.editService") : t("admin.manage.createService")} />
          <form className="admin-editor-form" onSubmit={(event) => void saveService(event)}>
            <label>{t("admin.services.serviceName")}<input required minLength={2} maxLength={160} value={editor.name} onChange={(event) => setEditor({ ...editor, name: event.target.value })} /></label>
            <label>{t("admin.manage.slug")}<input required minLength={2} maxLength={180} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={editor.slug} onChange={(event) => setEditor({ ...editor, slug: event.target.value })} /></label>
            <label>{t("admin.services.category")}
              <select value={editor.category} onChange={(event) => {
                const category = Object.values(ServiceCategory).find((value) => value === event.target.value);
                if (category) setEditor({ ...editor, category });
              }}>
                {Object.values(ServiceCategory).map((category) => <option key={category} value={category}>{t(`admin.manage.category.${category}`)}</option>)}
              </select>
            </label>
            <label>{t("admin.services.pointsCost")}<input required type="number" min="0" max="999999999999999" step="1" value={editor.pointsCost} onChange={(event) => setEditor({ ...editor, pointsCost: event.target.value })} /></label>
            <label className="admin-editor-wide">{t("admin.manage.description")}<textarea required minLength={2} maxLength={20000} value={editor.description} onChange={(event) => setEditor({ ...editor, description: event.target.value })} /></label>
            <label className="admin-checkbox"><input type="checkbox" checked={editor.isActive} onChange={(event) => setEditor({ ...editor, isActive: event.target.checked })} /> {t("admin.manage.active")}</label>
            <div className="admin-editor-actions">
              <Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Save size={15} />} {t("common.save")}</Button>
              <Button type="button" variant="secondary" onClick={() => setEditor(null)}>{t("common.cancel")}</Button>
            </div>
          </form>
        </Panel>
      )}
      <Panel className="table-panel">
        <SectionTitle title={t("admin.services.marketplace")} detail={t("admin.services.marketplaceDescription")} />
        {loading ? (
          <p className="catalog-admin-loading"><LoaderCircle className="spin" size={17} /> {t("common.loading")}</p>
        ) : services.length === 0 ? (
          <EmptyState icon={Wrench} title={t("admin.manage.empty")} description={t("admin.manage.noServices")} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>{t("admin.services.serviceName")}</th><th>{t("admin.services.category")}</th><th>{t("admin.services.pointsCost")}</th><th>{t("admin.manage.usageCount")}</th><th>{t("admin.services.status")}</th><th>{t("admin.users.actions")}</th></tr></thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id}>
                    <td><strong>{service.name}</strong><small className="cell-caption">{service.slug}</small></td>
                    <td>{t(`admin.manage.category.${service.category}`)}</td>
                    <td>{formattedNumber(service.pointsCost, locale)} {t("common.pointsAbbreviation")}</td>
                    <td>{new Intl.NumberFormat().format(service.usages)}</td>
                    <td><StatusBadge tone={service.isActive ? "success" : "neutral"}>{service.isActive ? t("admin.manage.active") : t("admin.manage.disabled")}</StatusBadge></td>
                    <td>
                      <div className="admin-action-stack">
                        <Button variant="secondary" onClick={() => setEditor({
                          id: service.id,
                          name: service.name,
                          slug: service.slug,
                          description: service.description,
                          category: service.category,
                          pointsCost: service.pointsCost,
                          isActive: service.isActive,
                        })}>{t("admin.manage.edit")}</Button>
                        <Button variant="ghost" disabled={savingId === service.id} onClick={() => void toggleService(service)}>
                          {service.isActive ? t("admin.manage.disable") : t("admin.manage.enable")}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

export function AdminSettingsWorkspace() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<AdminSetting[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await requestJson<{ settings: AdminSetting[] }>(
        await fetch("/api/admin/settings", { cache: "no-store" }),
        t,
        "admin.manage.loadError",
      );
      setSettings(payload.settings);
      setValues(Object.fromEntries(payload.settings.map((setting) => [
        setting.key,
        setting.value === null ? "" : String(setting.value),
      ])));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("admin.manage.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void loadSettings(); }, [loadSettings]);

  async function saveSetting(event: FormEvent<HTMLFormElement>, key: string) {
    event.preventDefault();
    setSavingKey(key);
    setError("");
    setNotice("");
    try {
      await requestJson(
        await fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, value: values[key] }),
        }),
        t,
        "admin.manage.saveError",
      );
      setNotice(t("admin.manage.settingSaved"));
      await loadSettings();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("admin.manage.saveError"));
    } finally {
      setSavingKey("");
    }
  }

  const settingLabel = (key: string) =>
    key === "wallet.signup_bonus_credits"
      ? t("admin.manage.signupBonus")
      : key === "referrals.referrer_reward_credits"
        ? t("admin.manage.referralReward")
        : t("admin.manage.referralPolicy");

  return (
    <>
      <PageHeading eyebrow={t("admin.manage.platform")} title={t("admin.manage.settingsTitle")} description={t("admin.manage.settingsDescription")} />
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      {loading ? (
        <Panel><p className="catalog-admin-loading"><LoaderCircle className="spin" size={17} /> {t("common.loading")}</p></Panel>
      ) : settings.map((setting) => (
        <Panel className="settings-panel" key={setting.key}>
          <div className="section-title">
            <div>
              <h2>{settingLabel(setting.key)}</h2>
              <p className="mono-text">{setting.key}</p>
            </div>
            {!setting.editable && <StatusBadge tone="neutral">{t("admin.manage.readOnly")}</StatusBadge>}
          </div>
          {setting.editable ? (
            <form className="admin-setting-form" onSubmit={(event) => void saveSetting(event, setting.key)}>
              <label>
                <span className="sr-only">{settingLabel(setting.key)}</span>
                <input
                  type="number"
                  required
                  min="1"
                  max="999999999"
                  step="1"
                  value={values[setting.key] ?? ""}
                  onChange={(event) => setValues({ ...values, [setting.key]: event.target.value })}
                />
              </label>
              <span>{t("common.pointsAbbreviation")}</span>
              <Button disabled={savingKey === setting.key}>
                {savingKey === setting.key ? <LoaderCircle className="spin" size={15} /> : <Save size={15} />}
                {t("common.save")}
              </Button>
            </form>
          ) : (
            <p className="admin-setting-value">{String(setting.value ?? t("admin.manage.notConfigured"))}</p>
          )}
        </Panel>
      ))}
    </>
  );
}

export function AdminAuditWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [result, setResult] = useState<PageResult<unknown>>({ total: 0, page: 1, pageSize: 50 });
  const [page, setPage] = useState(1);
  const [entityInput, setEntityInput] = useState("");
  const [actionInput, setActionInput] = useState("");
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: String(page) });
      if (entityType) query.set("entityType", entityType);
      if (action) query.set("action", action);
      const payload = await requestJson<{
        result: PageResult<AdminAuditLog> & { logs: AdminAuditLog[] };
      }>(
        await fetch(`/api/admin/audit-logs?${query}`, { cache: "no-store" }),
        t,
        "admin.manage.loadError",
      );
      setLogs(payload.result.logs);
      setResult(payload.result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("admin.manage.loadError"));
    } finally {
      setLoading(false);
    }
  }, [action, entityType, page, t]);

  useEffect(() => { void loadLogs(); }, [loadLogs]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEntityType(entityInput.trim());
    setAction(actionInput.trim());
    setPage(1);
  }

  return (
    <>
      <PageHeading eyebrow={t("admin.manage.platform")} title={t("admin.audit.title")} description={t("admin.audit.description")} />
      <Panel className="table-panel">
        <form className="table-toolbar" onSubmit={applyFilters}>
          <div className="table-tools">
            <label className="table-search"><Search size={16} /><input value={entityInput} onChange={(event) => setEntityInput(event.target.value)} placeholder={t("admin.audit.filterEntity")} /></label>
            <label className="table-search"><Search size={16} /><input value={actionInput} onChange={(event) => setActionInput(event.target.value)} placeholder={t("admin.audit.filterAction")} /></label>
            <Button type="submit"><Search size={15} /> {t("admin.manage.applyFilters")}</Button>
          </div>
        </form>
        {error && <p className="catalog-admin-error" role="alert">{error}</p>}
        {loading ? (
          <p className="catalog-admin-loading"><LoaderCircle className="spin" size={17} /> {t("common.loading")}</p>
        ) : logs.length === 0 ? (
          <EmptyState icon={History} title={t("admin.manage.empty")} description={t("admin.audit.noLogs")} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>{t("admin.audit.action")}</th><th>{t("admin.audit.entity")}</th><th>{t("admin.audit.actor")}</th><th>{t("admin.audit.ip")}</th><th>{t("admin.audit.date")}</th><th>{t("admin.audit.details")}</th></tr></thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td><strong>{log.action.replaceAll("_", " ")}</strong></td>
                    <td>{log.entityType}<small className="cell-caption">{log.entityId ?? "—"}</small></td>
                    <td><strong>{log.actorName}</strong>{log.actorEmail && <small className="cell-caption">{log.actorEmail}</small>}</td>
                    <td><span className="mono-text">{log.ipAddress ?? "—"}</span></td>
                    <td>{formattedDate(log.createdAt, locale)}<small className="cell-caption">{new Date(log.createdAt).toLocaleTimeString(locale)}</small></td>
                    <td><details className="admin-audit-details"><summary>{t("admin.audit.viewDetails")}</summary><pre>{JSON.stringify(log.details, null, 2) ?? "—"}</pre></details></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && result.total > result.pageSize && <Pagination result={result} onPage={setPage} t={t} locale={locale} />}
      </Panel>
    </>
  );
}
