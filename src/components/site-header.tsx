"use client";

import Link from "next/link";
import { ArrowUpRight, Command } from "lucide-react";
import { ButtonLink } from "@/src/components/ui";
import { LanguageSwitcher, useLanguage } from "@/src/components/language-provider";

export function SiteHeader() {
  const { t } = useLanguage();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" href="/">
          <span className="brand-mark">
            <Command size={18} strokeWidth={2.2} />
          </span>
          <span>
            digital<span className="brand-light">hub</span>
          </span>
        </Link>
        <nav className="public-nav" aria-label={t("common.services")}>
          <Link className="public-nav-active" href="/">
            {t("common.home")}
          </Link>
          <a href="#services">{t("common.services")}</a>
          <Link href="/apps">{t("common.appsSoftware")}</Link>
          <a href="#pricing">{t("common.pricing")}</a>
        </nav>
        <div className="site-actions">
          <LanguageSwitcher />
          <Link className="login-link" href="/login">
            {t("common.login")}
          </Link>
          <ButtonLink href="/register" className="header-cta">
            {t("common.getStarted")} <ArrowUpRight size={15} />
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
