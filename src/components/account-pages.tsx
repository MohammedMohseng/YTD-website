"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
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
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";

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
      return <WalletPage />;
    case "payments-receipts":
      return <PaymentsPage />;
    case "invites-referrals":
      return <ReferralsPage />;
    default:
      return <AccountNotFound section={section} />;
  }
}

function ProfilePage({ user }: { user: AuthUser }) {
  return (
    <>
      <PageHeading
        title="My profile"
        description="Your personal details and Digital Hub activity."
        action={<Button variant="secondary">Edit profile</Button>}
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
                {user.role === "ADMIN" ? "Administrator" : "Member"}
              </StatusBadge>
            </div>
            <p>{user.email}</p>
            <small>Account ID · {user.id}</small>
          </div>
        </div>
        <Button variant="secondary">Edit profile</Button>
      </div>
      <div className="stats-grid stats-grid-three">
        <StatCard
          label="Available points"
          value={`${user.creditBalance} pts`}
          detail="Current wallet balance"
          icon={WalletCards}
          tone="purple"
        />
        <StatCard
          label="Jobs completed"
          value="84"
          detail="52 video · 32 PDF tools"
          icon={Sparkles}
          tone="blue"
        />
        <StatCard
          label="Linked devices"
          value="3 devices"
          detail="Windows 11, Ubuntu, Android"
          icon={Laptop}
          tone="green"
        />
      </div>
      <div className="dashboard-grid">
        <Panel>
          <SectionTitle
            title="Personal details"
            action={
              <button className="text-link">
                Edit details <ArrowRight size={14} />
              </button>
            }
          />
          <div className="detail-grid">
            <div>
              <small>Full name</small>
              <strong>{user.name}</strong>
            </div>
            <div>
              <small>Email address</small>
              <strong>{user.email}</strong>
            </div>
            <div>
              <small>Referral code</small>
              <strong>{user.referralCode}</strong>
            </div>
            <div>
              <small>Account status</small>
              <strong>
                <ShieldCheck size={16} className="inline-icon" /> Active
              </strong>
            </div>
          </div>
        </Panel>
        <Panel>
          <SectionTitle
            title="Recent downloads"
            action={
              <Link className="text-link" href="/admin/apps-software">
                Browse all <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="download-row">
            <span className="download-icon download-violet">SC</span>
            <span>
              <strong>StudioCut Desktop</strong>
              <small>v3.2.0 · Windows x64</small>
            </span>
            <small>2 days ago</small>
          </div>
          <div className="download-row">
            <span className="download-icon download-blue">DF</span>
            <span>
              <strong>DocFlow Reader</strong>
              <small>v2.1.4 · Android APK</small>
            </span>
            <small>Nov 28</small>
          </div>
          <div className="download-row">
            <span className="download-icon download-green">NP</span>
            <span>
              <strong>NetPulse Monitor</strong>
              <small>v1.8.0 · Linux AppImage</small>
            </span>
            <small>Nov 19</small>
          </div>
        </Panel>
      </div>
    </>
  );
}

function SettingsPage({ user }: { user: AuthUser }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toggles, setToggles] = useState([true, true, false]);
  const [name, setName] = useState(user.name);
  const [profileFeedback, setProfileFeedback] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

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
        title="Account settings"
        description="Personalize how Digital Hub looks and keeps you in the loop."
      />
      <Panel className="settings-panel">
        <SectionTitle
          title="Appearance & theme"
          detail="Choose a theme for your workspace."
        />
        <div className="theme-options">
          <button
            className={`theme-option ${theme === "light" ? "theme-selected" : ""}`}
            onClick={() => setTheme("light")}
          >
            <span className="theme-preview theme-preview-light">
              <Sun size={18} />
            </span>
            <span>
              <strong>Light mode</strong>
              <small>Crisp daylight workspace</small>
            </span>
            {theme === "light" && <Check size={17} />}
          </button>
          <button
            className={`theme-option ${theme === "dark" ? "theme-selected" : ""}`}
            onClick={() => setTheme("dark")}
          >
            <span className="theme-preview theme-preview-dark">
              <Moon size={18} />
            </span>
            <span>
              <strong>Dark mode</strong>
              <small>Low-glare navy slate</small>
            </span>
            {theme === "dark" && <Check size={17} />}
          </button>
        </div>
      </Panel>
      <Panel className="settings-panel">
        <SectionTitle
          title="Profile information"
          detail="Manage the details associated with your account."
        />
        <form onSubmit={saveProfile}>
          <div className="form-grid">
            <label className="field-label">
              Full name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <label className="field-label">
              Email address
              <input value={user.email} type="email" disabled />
            </label>
          </div>
          <div className="form-actions">
            <Button disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save changes"}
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
          title="Change password"
          detail="Choose a new password for your account."
        />
        <form onSubmit={changePassword}>
          <div className="form-grid">
            <label className="field-label">
              Current password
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
              New password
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
              {savingPassword ? "Updating..." : "Update password"}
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
          title="Notifications & security"
          detail="Choose which updates you receive."
        />
        {[
          [
            "Job completion alerts",
            "Notify when video downloads or PDF exports finish",
          ],
          [
            "Referral bonus emails",
            "Get notified when a friend joins and earns points",
          ],
          [
            "Two-factor authentication",
            "Require an authenticator code on new device sign-ins",
          ],
        ].map(([title, detail], i) => (
          <div className="toggle-row" key={title}>
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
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

function ReferralsPage() {
  const [copied, setCopied] = useState(false);
  const inviteUrl = "digitalhub.io/join/ALEX-40912";
  async function copyInvite() {
    await navigator.clipboard.writeText(`https://${inviteUrl}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }
  return (
    <>
      <PageHeading
        title="Invites & referrals"
        description="Share Digital Hub with a friend. You both earn when they get started."
      />
      <Panel className="referral-hero">
        <div className="referral-copy">
          <span className="referral-kicker">
            <Sparkles size={15} /> YOUR REFERRAL PROGRAM
          </span>
          <h2>
            Invite friends,
            <br />
            <span>earn 100 points each.</span>
          </h2>
          <p>
            When a friend registers and completes their first service job, you
            both receive 100 bonus points.
          </p>
          <div className="invite-link-box">
            <span>{inviteUrl}</span>
            <button onClick={copyInvite}>
              {copied ? (
                <>
                  <Check size={16} /> Copied
                </>
              ) : (
                <>
                  <Copy size={16} /> Copy invite link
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
          label="Invites sent"
          value="6 friends"
          detail="Share your link to grow"
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label="Verified sign-ups"
          value="4 friends"
          detail="2 invites still pending"
          icon={ShieldCheck}
          tone="green"
        />
        <StatCard
          label="Points earned"
          value="400 pts"
          detail="100 points per referral"
          icon={Sparkles}
          tone="purple"
        />
      </div>
      <Panel>
        <SectionTitle
          title="Invited friends"
          detail="See who joined through your invite link."
        />
        <div className="invite-list">
          {[
            [
              "SJ",
              "Sarah Jenkins",
              "Joined Dec 03, 2026",
              "+100 pts",
              "success",
            ],
            ["DK", "Daniel Kim", "Joined Nov 25, 2026", "+100 pts", "success"],
            ["MP", "Maya Patel", "Joined Nov 14, 2026", "+100 pts", "success"],
            ["LT", "Lucas Torres", "Pending first job", "Pending", "warning"],
          ].map(([initials, name, date, points, status]) => (
            <div className="invite-row" key={name}>
              <span className={`avatar avatar-${name.length % 3}`}>
                {initials}
              </span>
              <span>
                <strong>{name}</strong>
                <small>{date}</small>
              </span>
              <StatusBadge tone={status as "success" | "warning"}>
                {points}
              </StatusBadge>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

function AccountNotFound({ section }: { section: string }) {
  return (
    <Panel className="not-found">
      <span className="empty-icon">
        <FileText size={23} />
      </span>
      <h1>Page not found</h1>
      <p>“{section}” is not an account page.</p>
      <Link className="text-link" href="/account/profile">
        Back to profile <ArrowRight size={15} />
      </Link>
    </Panel>
  );
}
