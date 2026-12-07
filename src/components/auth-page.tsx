"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { Button } from "@/src/components/ui";
import { useLanguage } from "@/src/components/language-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";

export function AuthPage({
  mode,
}: {
  mode: "login" | "register" | "forgot-password";
}) {
  const isLogin = mode === "login";
  const isRegister = mode === "register";
  const isForgotPassword = mode === "forgot-password";
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const router = useRouter();
  const { t } = useLanguage();

  useEffect(() => {
    if (!isRegister) return;
    const code = new URLSearchParams(window.location.search).get("ref");
    if (code) setReferralCode(code.slice(0, 24));
  }, [isRegister]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");

    if (isForgotPassword) {
      setNotice(t("auth.recoveryUnavailable"));
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload = {
      ...(isRegister ? { name: String(formData.get("name") ?? "") } : {}),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      ...(isRegister && formData.get("referralCode")
        ? { referralCode: String(formData.get("referralCode")) }
        : {}),
    };

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `/api/auth/${isRegister ? "register" : "login"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as {
        error?: ApiErrorPayload["error"];
        user?: { role?: "ADMIN" | "USER" };
      };

      if (!response.ok) {
        setErrorMessage(getApiErrorMessage(result, t, "auth.genericError"));
        return;
      }

      if (!result.user || (result.user.role !== "ADMIN" && result.user.role !== "USER")) {
        setErrorMessage(t("auth.genericError"));
        return;
      }

      router.replace(result.user.role === "ADMIN" ? "/admin" : "/account/profile");
      router.refresh();
    } catch {
      setErrorMessage(
        t("auth.networkError"),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-card">
      <span className="section-eyebrow">
        {isLogin
          ? t("auth.welcomeBack")
          : isRegister
            ? t("auth.startHere")
            : t("auth.passwordRecovery")}
      </span>
      <h2>
        {isLogin
          ? t("auth.signInTitle")
          : isRegister
            ? t("auth.registerTitle")
            : t("auth.resetTitle")}
      </h2>
      <p>
        {isLogin
          ? t("auth.signInDescription")
          : isRegister
            ? t("auth.registerDescription")
            : t("auth.resetDescription")}
      </p>
      {!isForgotPassword && (
        <>
          <button
            className="social-signin"
            type="button"
            onClick={() => setNotice(t("auth.socialUnavailable"))}
          >
            <span className="google-mark">G</span>{t("auth.continueGoogle")}
          </button>
          <div className="auth-divider">
            <span />
            {t("auth.orEmail")}
            <span />
          </div>
        </>
      )}
      <form className="auth-form" onSubmit={submit}>
        {isRegister && (
          <label className="field-label">
            {t("common.fullName")}
            <div className="auth-input">
              <input
                name="name"
                placeholder={t("auth.namePlaceholder")}
                autoComplete="name"
                required
              />
            </div>
          </label>
        )}
        <label className="field-label">
          {t("common.email")}
          <div className="auth-input">
            <Mail size={17} />
            <input
              name="email"
              type="email"
              dir="ltr"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
        </label>
        {!isForgotPassword && (
          <label className="field-label">
            {t("common.password")}
            <div className="auth-input">
              <LockKeyhole size={17} />
              <input
                name="password"
                type="password"
                placeholder={t("auth.passwordPlaceholder")}
                autoComplete={isLogin ? "current-password" : "new-password"}
                minLength={8}
                maxLength={128}
                required
              />
            </div>
          </label>
        )}
        {isRegister && (
          <label className="field-label">
            {t("common.referralCode")} <span className="muted-small">{t("common.optional")}</span>
            <div className="auth-input">
              <input
                name="referralCode"
                placeholder={t("auth.referralPlaceholder")}
                value={referralCode}
                onChange={(event) => setReferralCode(event.target.value)}
                maxLength={24}
              />
            </div>
          </label>
        )}
        {isLogin && (
          <div className="forgot-row">
            <label>
              <input type="checkbox" /> {t("common.rememberMe")}
            </label>
            <Link href="/forgot-password">{t("common.forgotPassword")}</Link>
          </div>
        )}
        {isRegister && (
          <label className="terms-check">
            <input type="checkbox" required /> {t("auth.terms")}{" "}
            <a href="#terms">{t("auth.termsOfService")}</a> {t("auth.and")}{" "}
            <a href="#privacy">{t("auth.privacyPolicy")}</a>.
          </label>
        )}
        <Button className="auth-submit" disabled={isSubmitting}>
          {isSubmitting
            ? t("common.pleaseWait")
            : isLogin
              ? t("common.signIn")
              : isRegister
                ? t("common.createAccountButton")
                : t("common.sendResetLink")}{" "}
          <ArrowRight size={16} />
        </Button>
        {errorMessage && (
          <p className="auth-notice" role="alert">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}
      </form>
      <div className="auth-switch">
        {isLogin
          ? t("auth.newToHub")
          : isRegister
            ? t("auth.alreadyHaveAccount")
            : t("auth.rememberPassword")}{" "}
        <Link
          href={
            isRegister ? "/login" : isForgotPassword ? "/login" : "/register"
          }
        >
          {isLogin
            ? t("common.createAccount")
            : isRegister
              ? t("common.signIn")
              : t("common.backToSignIn")}{" "}
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
