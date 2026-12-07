"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  FileText,
  Laptop,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  UsersRound,
  WalletCards,
} from "lucide-react";
import type { AuthUser } from "@/src/lib/auth";
import {
  Button,
  ButtonLink,
  PageHeading,
  Panel,
  SectionTitle,
  StatCard,
  StatusBadge,
} from "@/src/components/ui";
import { useLanguage } from "@/src/components/language-provider";
import { useTheme } from "@/src/components/theme-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import {
  AccountPaymentsWorkspace,
  WalletWorkspace,
} from "@/src/components/wallet-payment-workspaces";

export function AccountSection({
  section,
  user,
}: {
  section: string;
  user: AuthUser;
}) {
  switch (section) {
    case "profile":
      return <ProfilePage user={user} />;
    case "settings":
      return <SettingsPage user={user} />;
    case "points-wallet":
      return <WalletWorkspace />;
    case "payments-receipts":
      return <AccountPaymentsWorkspace />;
    case "invites-referrals":
      return <ReferralsPage />;
    default:
      return <AccountNotFound section={section} />;
  }
}

function ProfilePage({ user }: { user: AuthUser }) {
  const { t, language } = useLanguage();
  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(language === "ar" ? "ar" : "en-US", {
      month: "short",
      day: "numeric",
    });

  return (
    <>
      <PageHeading
        title={t("account.profile.title")}
        description={t("account.profile.description")}
        action={<Button variant="secondary">{t("common.editProfile")}</Button>}
      />
      <div className="profile-hero panel">
        <div className="profile-hero-main">
          <div className="profile-large-avatar">
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase()}
            <span>
              <BadgeCheck size={16} fill="currentColor" />
            </span>
          </div>
          <div>
            <div className="profile-name-row">
              <h2>{user.name}</h2>
              <StatusBadge tone={user.role === "ADMIN" ? "purple" : "success"}>
                {user.role === "ADMIN" ? t("shell.administrator") : t("shell.member")}
              </StatusBadge>
            </div>
            <p>{user.email}</p>
            <small>{t("account.profile.accountId")} · {user.id}</small>
          </div>
        </div>
        <Button variant="secondary">{t("common.editProfile")}</Button>
      </div>
      <div className="stats-grid stats-grid-three">
        <StatCard
          label={t("account.profile.availablePoints")}
          value={`${new Intl.NumberFormat(language === "ar" ? "ar" : "en-US").format(BigInt(user.creditBalance))} ${t("common.pointsAbbreviation")}`}
          detail={t("account.profile.currentBalance")}
          icon={WalletCards}
          tone="purple"
        />
        <StatCard
          label={t("account.profile.jobsCompleted")}
          value="84"
          detail={t("account.profile.jobBreakdown")}
          icon={Sparkles}
          tone="blue"
        />
        <StatCard
          label={t("account.profile.linkedDevices")}
          value={`3 ${t("account.profile.devices")}`}
          detail={t("account.profile.deviceNames")}
          icon={Laptop}
          tone="green"
        />
      </div>
      <div className="dashboard-grid">
        <Panel>
          <SectionTitle
            title={t("account.profile.personalDetails")}
            action={
              <button className="text-link">
                {t("common.editDetails")} <ArrowRight size={14} />
              </button>
            }
          />
          <div className="detail-grid">
            <div>
              <small>{t("common.fullName")}</small>
              <strong>{user.name}</strong>
            </div>
            <div>
              <small>{t("common.email")}</small>
              <strong>{user.email}</strong>
            </div>
            <div>
              <small>{t("common.referralCode")}</small>
              <strong>{user.referralCode}</strong>
            </div>
            <div>
              <small>{t("account.profile.accountStatus")}</small>
              <strong>
                <ShieldCheck size={16} className="inline-icon" /> {t("status.active")}
              </strong>
            </div>
          </div>
        </Panel>
        <Panel>
          <SectionTitle
            title={t("account.profile.recentDownloads")}
            action={
              <Link className="text-link" href="/admin/apps-software">
                {t("account.profile.browseAll")} <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="download-row">
            <span className="download-icon download-violet">SC</span>
            <span>
              <strong>StudioCut Desktop</strong>
              <small>v3.2.0 · Windows x64</small>
            </span>
            <small>{t("account.profile.twoDaysAgo")}</small>
          </div>
          <div className="download-row">
            <span className="download-icon download-blue">DF</span>
            <span>
              <strong>DocFlow Reader</strong>
              <small>v2.1.4 · Android APK</small>
            </span>
            <small>{formatDate("2026-11-28")}</small>
          </div>
          <div className="download-row">
            <span className="download-icon download-green">NP</span>
            <span>
              <strong>NetPulse Monitor</strong>
              <small>v1.8.0 · Linux AppImage</small>
            </span>
            <small>{formatDate("2026-11-19")}</small>
          </div>
        </Panel>
      </div>
    </>
  );
}

function SettingsPage({ user }: { user: AuthUser }) {
  const router = useRouter();
  const { t } = useLanguage();
  const {
    preferences: theme,
    setMode,
    setAccentColor,
    resetTheme,
  } = useTheme();
  const [themeFeedback, setThemeFeedback] = useState("");
  const [toggles, setToggles] = useState([true, true, false]);
  const [name, setName] = useState(user.name);
  const [profileFeedback, setProfileFeedback] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  function updateTheme(change: () => void) {
    setThemeFeedback("");
    try {
      change();
    } catch {
      setThemeFeedback(t("settings.themeSaveError"));
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileFeedback("");
    setSavingProfile(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result = (await response.json()) as {
        user?: AuthUser;
        error?: ApiErrorPayload["error"];
      };
      if (!response.ok || !result.user) {
        setProfileFeedback(getApiErrorMessage(result, t, "profile.saveError"));
        return;
      }
      setName(result.user.name);
      setProfileFeedback(t("profile.saved"));
      router.refresh();
    } catch {
      setProfileFeedback(t("profile.networkError"));
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordFeedback("");
    setSavingPassword(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: String(formData.get("currentPassword") ?? ""),
          newPassword: String(formData.get("newPassword") ?? ""),
        }),
      });
      const result = (await response.json()) as ApiErrorPayload;
      if (!response.ok) {
        setPasswordFeedback(getApiErrorMessage(result, t, "profile.passwordError"));
        return;
      }
      form.reset();
      setPasswordFeedback(
        t("profile.passwordUpdated"),
      );
    } catch {
      setPasswordFeedback(t("profile.networkError"));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <>
      <PageHeading
        title={t("account.settings.title")}
        description={t("account.settings.description")}
      />
      <Panel className="settings-panel">
        <SectionTitle
          title={t("account.settings.appearance")}
          detail={t("settings.themeDescription")}
        />
        <div className="theme-options">
          <button
            type="button"
            className={`theme-option ${theme.mode === "light" ? "theme-selected" : ""}`}
            aria-pressed={theme.mode === "light"}
            onClick={() => updateTheme(() => setMode("light"))}
          >
            <span className="theme-preview theme-preview-light">
              <Sun size={18} />
            </span>
            <span>
              <strong>{t("settings.lightMode")}</strong>
              <small>{t("settings.lightModeDescription")}</small>
            </span>
            {theme.mode === "light" && <Check size={17} />}
          </button>
          <button
            type="button"
            className={`theme-option ${theme.mode === "dark" ? "theme-selected" : ""}`}
            aria-pressed={theme.mode === "dark"}
            onClick={() => updateTheme(() => setMode("dark"))}
          >
            <span className="theme-preview theme-preview-dark">
              <Moon size={18} />
            </span>
            <span>
              <strong>{t("settings.darkMode")}</strong>
              <small>{t("settings.darkModeDescription")}</small>
            </span>
            {theme.mode === "dark" && <Check size={17} />}
          </button>
        </div>
        <div className="theme-customize">
          <label className="theme-color-control">
            <span>{t("settings.accentColor")}</span>
            <input
              type="color"
              aria-label={t("settings.accentColor")}
              value={theme.accentColor}
              onChange={(event) =>
                updateTheme(() => setAccentColor(event.target.value))
              }
            />
            <code>{theme.accentColor.toUpperCase()}</code>
          </label>
          <button
            type="button"
            className="theme-reset-button"
            onClick={() => updateTheme(resetTheme)}
          >
            {t("settings.resetTheme")}
          </button>
        </div>
        {themeFeedback && (
          <p className="theme-feedback" role="alert">
            {themeFeedback}
          </p>
        )}
      </Panel>
      <Panel className="settings-panel">
        <SectionTitle
          title={t("account.settings.profileInformation")}
          detail={t("account.settings.manageDetails")}
        />
        <form onSubmit={saveProfile}>
          <div className="form-grid">
            <label className="field-label">
              {t("common.fullName")}
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <label className="field-label">
              {t("common.email")}
              <input value={user.email} type="email" disabled />
            </label>
          </div>
          <div className="form-actions">
            <Button disabled={savingProfile}>
              {savingProfile ? t("common.saving") : t("common.saveChanges")}
            </Button>
          </div>
          {profileFeedback && (
            <p className="auth-notice" role="status">
              {profileFeedback}
            </p>
          )}
        </form>
      </Panel>
      <Panel className="settings-panel">
        <SectionTitle
          title={t("account.settings.changePassword")}
          detail={t("account.settings.choosePassword")}
        />
        <form onSubmit={changePassword}>
          <div className="form-grid">
            <label className="field-label">
              {t("account.settings.currentPassword")}
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            <label className="field-label">
              {t("account.settings.newPassword")}
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
          </div>
          <div className="form-actions">
            <Button disabled={savingPassword}>
              {savingPassword ? t("common.updating") : t("common.updatePassword")}
            </Button>
          </div>
          {passwordFeedback && (
            <p className="auth-notice" role="status">
              {passwordFeedback}
            </p>
          )}
        </form>
      </Panel>
      <Panel className="settings-panel">
        <SectionTitle
          title={t("account.settings.notificationsSecurity")}
          detail={t("account.settings.chooseUpdates")}
        />
        {[
          [
            "account.settings.jobAlerts",
            "account.settings.jobAlertsDescription",
          ],
          [
            "account.settings.referralEmails",
            "account.settings.referralEmailsDescription",
          ],
          [
            "account.settings.twoFactor",
            "account.settings.twoFactorDescription",
          ],
        ].map(([titleKey, detailKey], i) => (
          <div className="toggle-row" key={titleKey}>
            <span>
              <strong>{t(titleKey)}</strong>
              <small>{t(detailKey)}</small>
            </span>
            <button
              aria-pressed={toggles[i]}
              className={`toggle ${toggles[i] ? "toggle-on" : ""}`}
              onClick={() =>
                setToggles((current) =>
                  current.map((value, index) => (index === i ? !value : value)),
                )
              }
            >
              <i />
            </button>
          </div>
        ))}
      </Panel>
    </>
  );
}

function WalletPage() {
  return (
    <>
      <PageHeading
        title="Points & wallet"
        description="Your points balance, purchases, and recent activity."
      />
      <Panel className="wallet-hero">
        <div>
          <span className="wallet-kicker">
            <Sparkles size={15} /> CURRENT WALLET BALANCE
          </span>
          <strong>
            1,250 <small>pts</small>
          </strong>
          <p>Enough for 62 video downloads or 125 PDF operations</p>
        </div>
        <div className="wallet-hero-actions">
          <ButtonLink href="/account/invites-referrals" variant="secondary">
            <UsersRound size={16} /> Earn free points
          </ButtonLink>
          <ButtonLink href="/account/payments-receipts">
            <Plus size={16} /> Top up wallet
          </ButtonLink>
        </div>
        <div className="wallet-decoration">✦</div>
      </Panel>
      <SectionTitle
        title="Quick points packs"
        detail="Choose a pack that works for you."
      />
      <div className="quick-packs">
        {[
          ["Starter pack", "500 pts", "$6.50"],
          ["Creator pack", "1,500 pts", "$15.00"],
          ["Studio pack", "5,000 pts", "$42.00"],
        ].map(([name, points, price], i) => (
          <Panel
            className={`quick-pack ${i === 1 ? "quick-pack-featured" : ""}`}
            key={name}
          >
            {i === 1 && <span className="popular-label">POPULAR</span>}
            <span className="eyebrow">{name}</span>
            <strong>{points}</strong>
            <div>
              <b>{price}</b>
              <span> USD</span>
            </div>
            <ButtonLink
              href="/account/payments-receipts"
              variant={i === 1 ? "primary" : "secondary"}
              className="full-button"
            >
              {i === 1 ? "Buy 1,500 pts" : "Select pack"}
            </ButtonLink>
          </Panel>
        ))}
      </div>
      <Panel className="table-panel">
        <SectionTitle
          title="Points activity"
          detail="Your wallet ledger for the last 30 days."
          action={
            <button className="select-control">
              Last 30 days <ChevronRight size={14} />
            </button>
          }
        />
        <div className="activity-list">
          {[
            [
              "Video downloader (1080p MP4)",
              "Dec 05, 2026 · 10:14 AM",
              "−20 pts",
              "out",
            ],
            [
              "Referral bonus — Sarah Jenkins joined",
              "Dec 03, 2026 · 04:42 PM",
              "+100 pts",
              "in",
            ],
            [
              "1,000 points pack purchase",
              "Dec 02, 2026 · 09:20 AM",
              "+1,000 pts",
              "in",
            ],
            [
              "PDF merge & compress",
              "Nov 30, 2026 · 02:05 PM",
              "−10 pts",
              "out",
            ],
          ].map(([name, date, amount, direction]) => (
            <div className="activity-row" key={name}>
              <span className={`activity-icon activity-${direction}`}>
                {direction === "in" ? (
                  <ArrowDownLeft size={17} />
                ) : (
                  <ArrowUpRight size={17} />
                )}
              </span>
              <span>
                <strong>{name}</strong>
                <small>{date}</small>
              </span>
              <strong className={`activity-amount amount-${direction}`}>
                {amount}
              </strong>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

function PaymentsPage() {
  return (
    <>
      <PageHeading
        title="Payments & receipts"
        description="Manage your plan, payment methods, and receipts."
        action={
          <ButtonLink href="/account/points-wallet">
            <Plus size={16} /> Buy points
          </ButtonLink>
        }
      />
      <div className="dashboard-grid">
        <Panel className="subscription-card">
          <div className="subscription-top">
            <span className="subscription-icon">
              <Sparkles size={19} />
            </span>
            <StatusBadge>Active</StatusBadge>
          </div>
          <span className="eyebrow">ACTIVE SUBSCRIPTION</span>
          <h2>Pro Creator Plan</h2>
          <p>Renews Dec 15, 2026 · $19.00 / month</p>
          <div className="subscription-actions">
            <Button variant="secondary">Manage plan</Button>
            <Link className="text-link" href="/account/points-wallet">
              Buy points <ArrowRight size={14} />
            </Link>
          </div>
        </Panel>
        <Panel>
          <SectionTitle
            title="Payment method"
            action={<span className="card-brand">VISA</span>}
          />
          <div className="payment-card-number">
            <CreditCard size={19} /> •••• •••• •••• 4821
          </div>
          <p className="muted-small">Expires 09/2028 · Auto-topup disabled</p>
          <div className="payment-card-actions">
            <Button variant="secondary">Update card</Button>
            <Button variant="ghost">Upload bank receipt</Button>
          </div>
        </Panel>
      </div>
      <Panel className="table-panel">
        <SectionTitle
          title="Payment history"
          detail="Invoices and receipt status for your account."
          action={
            <Button variant="secondary">
              <Download size={15} /> Download all
            </Button>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Description</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[
                [
                  "INV-2026-884",
                  "1,000 points pack",
                  "Dec 02, 2026",
                  "$12.00",
                  "Paid",
                ],
                [
                  "INV-2026-812",
                  "Pro Creator plan (monthly)",
                  "Nov 15, 2026",
                  "$19.00",
                  "Paid",
                ],
                [
                  "INV-2026-749",
                  "500 points pack (bank transfer)",
                  "Nov 04, 2026",
                  "$6.50",
                  "Pending",
                ],
                [
                  "INV-2026-690",
                  "Pro Creator plan (monthly)",
                  "Oct 15, 2026",
                  "$19.00",
                  "Paid",
                ],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="mono-text">{row[0]}</td>
                  <td>{row[1]}</td>
                  <td>{row[2]}</td>
                  <td>
                    <strong>{row[3]}</strong>
                  </td>
                  <td>
                    <StatusBadge
                      tone={row[4] === "Paid" ? "success" : "warning"}
                    >
                      {row[4]}
                    </StatusBadge>
                  </td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`Download ${row[0]}`}
                    >
                      <Download size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

type ReferralDashboard = {
  referralCode: string;
  rewardCredits: string;
  totalReferrals: number;
  qualifiedReferrals: number;
  pendingReferrals: number;
  earnedCredits: string;
  referrals: Array<{
    id: string;
    name: string;
    joinedAt: string;
    status: "PENDING" | "QUALIFIED" | "REWARDED" | "REVIEW_REQUIRED";
    rewardCredits: string | null;
  }>;
};

function ReferralsPage() {
  const [copied, setCopied] = useState(false);
  const [dashboard, setDashboard] = useState<ReferralDashboard | null>(null);
  const [origin, setOrigin] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const inviteUrl =
    dashboard && origin
      ? `${origin}/register?ref=${encodeURIComponent(dashboard.referralCode)}`
      : "";
  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  const formatPoints = (value: string) =>
    new Intl.NumberFormat(locale).format(BigInt(value));

  useEffect(() => {
    let active = true;
    setOrigin(window.location.origin);
    void fetch("/api/account/referrals", { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as ReferralDashboard & ApiErrorPayload;
        if (!response.ok) {
          throw new Error(
            getApiErrorMessage(payload, t, "account.referrals.loadError"),
          );
        }
        return payload;
      })
      .then((payload) => {
        if (active) setDashboard(payload);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("account.referrals.loadError"),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function copyInvite() {
    if (!inviteUrl) return;
    setError("");
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(t("account.referrals.copyError"));
    }
  }
  const rewardCount = dashboard
    ? formatPoints(dashboard.rewardCredits)
    : "—";
  return (
    <>
      <PageHeading
        title={t("account.referrals.title")}
        description={t("account.referrals.description")}
      />
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      <Panel className="referral-hero">
        <div className="referral-copy">
          <span className="referral-kicker">
            <Sparkles size={15} /> {t("account.referrals.program")}
          </span>
          <h2>
            {t("account.referrals.inviteFriends")}
            <br />
            <span>
              {t("account.referrals.earnPoints").replace("{credits}", rewardCount)}
            </span>
          </h2>
          <p>
            {t("account.referrals.rewardDescription").replace(
              "{credits}",
              rewardCount,
            )}
          </p>
          <div className="invite-link-box">
            <span>{inviteUrl || (loading ? "…" : "—")}</span>
            <button type="button" onClick={copyInvite} disabled={!inviteUrl}>
              {copied ? (
                <>
                  <Check size={16} /> {t("account.referrals.copied")}
                </>
              ) : (
                <>
                  <Copy size={16} /> {t("account.referrals.copyLink")}
                </>
              )}
            </button>
          </div>
        </div>
        <div className="referral-graphic">
          <div className="referral-star">✦</div>
          <div className="referral-person person-one">AM</div>
          <div className="referral-person person-two">SJ</div>
          <div className="referral-person person-three">DK</div>
          <div className="referral-orbit" />
        </div>
      </Panel>
      <div className="stats-grid stats-grid-three">
        <StatCard
          label={t("account.referrals.invitesSent")}
          value={dashboard ? formatPoints(String(dashboard.totalReferrals)) : "—"}
          detail={t("account.referrals.shareLink")}
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label={t("account.referrals.verifiedSignups")}
          value={dashboard ? formatPoints(String(dashboard.qualifiedReferrals)) : "—"}
          detail={
            dashboard
              ? `${formatPoints(String(dashboard.pendingReferrals))} ${t("account.referrals.invitesPending")}`
              : t("account.referrals.invitesPending")
          }
          icon={ShieldCheck}
          tone="green"
        />
        <StatCard
          label={t("account.referrals.pointsEarned")}
          value={
            dashboard
              ? `${formatPoints(dashboard.earnedCredits)} ${t("common.pointsAbbreviation")}`
              : "—"
          }
          detail={t("account.referrals.perReferral").replace("{credits}", rewardCount)}
          icon={Sparkles}
          tone="purple"
        />
      </div>
      <Panel>
        <SectionTitle
          title={t("account.referrals.invitedFriends")}
          detail={t("account.referrals.invitedFriendsDescription")}
        />
        <div className="invite-list">
          {dashboard?.referrals.map((referral) => {
            const initials = referral.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0] ?? "")
              .join("")
              .toUpperCase();
            const rewardCredits = referral.rewardCredits;
            const rewarded = rewardCredits !== null;
            return (
              <div className="invite-row" key={referral.id}>
                <span className={`avatar avatar-${referral.name.length % 3}`}>
                  {initials}
                </span>
                <span>
                  <strong>{referral.name}</strong>
                  <small>
                    {t("account.referrals.joined").replace(
                      "{date}",
                      formatDate(referral.joinedAt),
                    )}
                  </small>
                </span>
                <StatusBadge tone={rewarded ? "success" : "warning"}>
                  {rewarded
                    ? `+${formatPoints(rewardCredits)} ${t("common.pointsAbbreviation")}`
                    : referral.status === "REVIEW_REQUIRED"
                      ? t("account.referrals.underReview")
                      : t("account.referrals.pendingFirstPurchase")}
                </StatusBadge>
              </div>
            );
          })}
          {!loading && dashboard?.referrals.length === 0 && (
            <p className="catalog-admin-muted">{t("account.referrals.empty")}</p>
          )}
        </div>
      </Panel>
    </>
  );
}

function AccountNotFound({ section }: { section: string }) {
  const { t } = useLanguage();
  return (
    <Panel className="not-found">
      <span className="empty-icon">
        <FileText size={23} />
      </span>
      <h1>{t("account.notFound.title")}</h1>
      <p>{t("account.notFound.description").replace("{section}", section)}</p>
      <Link className="text-link" href="/account/profile">
        {t("account.notFound.back")} <ArrowRight size={15} />
      </Link>
    </Panel>
  );
}
