"use client";

import Link from "next/link";
import { ArrowLeft, Command, ShieldCheck } from "lucide-react";
import {
  LanguageSwitcher,
  useLanguage,
} from "@/src/components/language-provider";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { t } = useLanguage();

  return (
    <main className="auth-page">
      <section className="auth-left">
        <Link className="brand auth-brand" href="/">
          <span className="brand-mark"><Command size={18} /></span>
          <span>digital<span className="brand-light">hub</span></span>
        </Link>
        <div className="auth-left-copy">
          <span className="section-eyebrow">{t("auth.yourWorkspace")}</span>
          <h1>
            {t("auth.heroTitleStart")}
            <br />
            <span>{t("auth.heroTitleNext")}</span>
          </h1>
          <p>{t("auth.heroDescription")}</p>
          <div className="auth-proof"><ShieldCheck size={17} /> {t("auth.trustedBy")}</div>
        </div>
        <span className="auth-orb auth-orb-one" />
        <span className="auth-orb auth-orb-two" />
        <small className="auth-copyright">© 2026 Digital Hub</small>
      </section>
      <section className="auth-right">
        <div className="auth-tools">
          <LanguageSwitcher />
          <Link className="auth-back" href="/"><ArrowLeft size={15} /> {t("common.backHome")}</Link>
        </div>
        {children}
        <div className="auth-security"><ShieldCheck size={14} /> {t("auth.secureData")}</div>
      </section>
    </main>
  );
}
