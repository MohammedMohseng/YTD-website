"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  CircleHelp,
  Command,
  ExternalLink,
  LogOut,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import { accountNavigation, adminNavigation } from "@/src/lib/navigation";
import type { AuthUser } from "@/src/lib/auth";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import {
  LanguageSwitcher,
  useLanguage,
} from "@/src/components/language-provider";

const navigationKeys: Record<string, string> = {
  Overview: "navigation.overview",
  "System overview": "navigation.systemOverview",
  "Catalog & tools": "navigation.catalogTools",
  "Apps & software": "navigation.appsSoftware",
  "Services & features": "navigation.servicesFeatures",
  "Users & economy": "navigation.usersEconomy",
  Platform: "navigation.platform",
  "Users & referrals": "navigation.usersReferrals",
  "Plans & points": "navigation.plansPoints",
  "Payments & receipts": "navigation.paymentsReceipts",
  "Platform settings": "navigation.platformSettings",
  "Audit log": "navigation.auditLog",
  Account: "navigation.account",
  Profile: "navigation.profile",
  Settings: "navigation.settings",
  "Wallet & growth": "navigation.walletGrowth",
  "Points & wallet": "navigation.pointsWallet",
  "Invites & referrals": "navigation.invitesReferrals",
};

type ShellMode = "admin" | "account";

export function AppShell({
  children,
  mode,
  user,
}: {
  children: React.ReactNode;
  mode: ShellMode;
  user: AuthUser;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { t, language } = useLanguage();
  const isAdmin = mode === "admin";
  const groups = isAdmin ? adminNavigation : accountNavigation;
  const role = user.role === "ADMIN" ? t("shell.administrator") : t("shell.member");
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const currentLabel = groups
    .flatMap((group) => group.items)
    .find((item) => item.href === pathname)?.label;
  const locale = language === "ar" ? "ar" : "en-US";

  async function logout() {
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        const result = (await response.json()) as ApiErrorPayload;
        setLogoutError(getApiErrorMessage(result, t));
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(t("shell.logoutError"));
    }
  }

  return (
    <div className={`workspace workspace-${mode}`}>
      {menuOpen && (
        <button
          className="mobile-backdrop"
        aria-label={t("common.closeMenu")}
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand brand-sidebar" href="/">
          <span className="brand-mark">
            <Command size={19} strokeWidth={2.2} />
          </span>
          <span>
            digital<span className="brand-light">hub</span>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-avatar">{isAdmin ? "A" : "M"}</span>
          <span>{isAdmin ? t("shell.adminConsole") : t("shell.memberAccount")}</span>
          <ChevronDown size={15} />
        </div>
        <nav
          className="side-nav"
          aria-label={t(isAdmin ? "shell.adminNavigation" : "shell.accountNavigation")}
        >
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{t(navigationKeys[group.label] ?? group.label)}</p>
              {group.items.map(({ label, href, icon: Icon }) => {
                const active =
                  pathname === href ||
                  (href !== "/admin" &&
                    href !== "/account" &&
                    pathname.startsWith(href));
                return (
                  <Link
                    className={`nav-link ${active ? "nav-link-active" : ""}`}
                    href={href}
                    key={href}
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{t(navigationKeys[label] ?? label)}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link className="nav-link" href="/">
            <ExternalLink size={17} />
            {t("shell.publicHub")}
          </Link>
          <Link className="nav-link" href="/account/settings">
            <CircleHelp size={17} />
            {t("shell.helpSupport")}
          </Link>
          <div className="sidebar-profile">
            <span className="avatar avatar-indigo">{initials}</span>
            <span className="profile-copy">
              <strong>{user.name}</strong>
              <small>{role}</small>
            </span>
            <button
              type="button"
              className="profile-logout-button"
              onClick={logout}
              aria-label={t("common.signOut")}
            >
              <LogOut size={16} />
            </button>
          </div>
          {logoutError && (
            <p className="sidebar-error" role="alert">
              {logoutError}
            </p>
          )}
        </div>
        <button
          className="sidebar-close"
          onClick={() => setMenuOpen(false)}
          aria-label={t("common.closeNavigation")}
        >
          <X size={20} />
        </button>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(true)}
            aria-label={t("common.openNavigation")}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            <span>{isAdmin ? t("shell.admin") : t("shell.account")}</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{currentLabel ? t(navigationKeys[currentLabel] ?? currentLabel) : t("shell.overview")}</strong>
          </div>
          <div className="topbar-actions">
            <LanguageSwitcher />
            {isAdmin && (
              <label className="global-search">
                <Search size={16} />
                <input placeholder={t("shell.searchAnything")} aria-label={t("common.search")} />
                <kbd>⌘ K</kbd>
              </label>
            )}
            <button
              className="icon-button notification-button"
              aria-label={t("common.notifications")}
            >
              <Bell size={18} />
              <i />
            </button>
            {!isAdmin && (
              <div className="wallet-chip">
                ✦ <strong>{new Intl.NumberFormat(locale).format(BigInt(user.creditBalance))}</strong>
                <span>{t("shell.points")}</span>
              </div>
            )}
            <button className="top-avatar" aria-label={t("shell.account")}>
              {initials}
            </button>
          </div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
