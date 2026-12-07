"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  WalletCards,
} from "lucide-react";
import { useLanguage } from "@/src/components/language-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import {
  Button,
  ButtonLink,
  PageHeading,
  Panel,
  SectionTitle,
  StatusBadge,
} from "@/src/components/ui";

type WalletTransaction = {
  id: string;
  amount: string;
  type: string;
  description: string;
  createdAt: string;
};

type CreditPackage = {
  id: string;
  name: string;
  description: string | null;
  credits: string;
  price: string;
  currency: string;
};

type WalletPayload = {
  creditBalance: string;
  transactions: WalletTransaction[];
  packages: CreditPackage[];
};

type PaymentMethod = {
  id: string;
  name: string;
  logoUrl: string | null;
  transferDetails: Record<string, string>;
  instructions: string;
};

type AccountPayment = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  credits: string;
  price: string;
  currency: string;
  customerNote: string | null;
  reviewerNote: string | null;
  hasReceipt: boolean;
  createdAt: string;
  reviewedAt: string | null;
  packageName: string;
  paymentMethodName: string;
};

type PaymentSetup = {
  packages: CreditPackage[];
  paymentMethods: PaymentMethod[];
  payments: AccountPayment[];
  receiptStorageAvailable: boolean;
};

async function readError(
  response: Response,
  fallbackKey: string,
  t: (key: string) => string,
): Promise<string> {
  const payload = (await response.json()) as ApiErrorPayload;
  return getApiErrorMessage(payload, t, fallbackKey);
}

function points(value: string, locale: string): string {
  return new Intl.NumberFormat(locale).format(BigInt(value));
}

function currency(value: string, code: string, locale: string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(locale, { style: "currency", currency: code }).format(amount)
    : `${value} ${code}`;
}

function paymentTone(status: AccountPayment["status"]): "success" | "warning" | "danger" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

function transactionDescription(
  transaction: WalletTransaction,
  t: (key: string) => string,
  locale: string,
): string {
  const purchase = transaction.description.match(/^Purchased (\d+) credits: (.+)$/);
  if (purchase) {
    return t("wallet.purchaseDescription")
      .replace("{credits}", points(purchase[1], locale))
      .replace("{package}", purchase[2]);
  }
  const serviceUse = transaction.description.match(/^Reserved credits for video: (.+)$/);
  if (serviceUse) {
    return t("wallet.serviceDescription").replace("{title}", serviceUse[1]);
  }
  if (transaction.type === "REFUND") return t("wallet.refundDescription");
  return transaction.description;
}

export function WalletWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [wallet, setWallet] = useState<WalletPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/account/wallet", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readError(response, "payments.loadWalletError", t));
        }
        return (await response.json()) as WalletPayload;
      })
      .then((payload) => {
        if (active) setWallet(payload);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("payments.loadWalletError"));
        }
      });
    return () => {
      active = false;
    };
  }, [t]);

  return (
    <>
      <PageHeading
        title={t("wallet.title")}
        description={t("wallet.description")}
      />
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      <Panel className="wallet-hero">
        <div>
          <span className="wallet-kicker">
            <Sparkles size={15} /> {t("wallet.balanceLabel")}
          </span>
          <strong>
            {wallet ? points(wallet.creditBalance, locale) : "—"} <small>{t("common.pointsAbbreviation")}</small>
          </strong>
          <p>{t("wallet.creditsAfterApproval")}</p>
        </div>
        <div className="wallet-hero-actions">
          <ButtonLink href="/account/invites-referrals" variant="secondary">
            <ShieldCheck size={16} /> {t("wallet.earnFreePoints")}
          </ButtonLink>
          <ButtonLink href="/account/payments-receipts">
            <Plus size={16} /> {t("wallet.topUp")}
          </ButtonLink>
        </div>
        <div className="wallet-decoration">✦</div>
      </Panel>

      <SectionTitle title={t("wallet.packages")} detail={t("wallet.choosePackage")} />
      {!wallet || wallet.packages.length === 0 ? (
        <Panel className="catalog-admin-empty">
          <WalletCards size={24} />
          <h2>{t("wallet.noPackagesTitle")}</h2>
          <p>{t("wallet.noPackagesDescription")}</p>
        </Panel>
      ) : (
        <div className="quick-packs">
          {wallet.packages.map((creditPackage, index) => (
            <Panel
              className={`quick-pack ${index === 1 ? "quick-pack-featured" : ""}`}
              key={creditPackage.id}
            >
              <span className="eyebrow">{creditPackage.name}</span>
              <strong>{points(creditPackage.credits, locale)} {t("common.pointsAbbreviation")}</strong>
              <div><b>{currency(creditPackage.price, creditPackage.currency, locale)}</b></div>
              {creditPackage.description && <p>{creditPackage.description}</p>}
              <ButtonLink
                href={`/account/payments-receipts?package=${encodeURIComponent(creditPackage.id)}`}
                variant={index === 1 ? "primary" : "secondary"}
                className="full-button"
              >
                {t("wallet.selectPackage")}
              </ButtonLink>
            </Panel>
          ))}
        </div>
      )}

      <Panel className="table-panel">
        <SectionTitle
          title={t("wallet.pointsActivity")}
          detail={t("wallet.recentLedger")}
          action={<Link className="text-link" href="/account/payments-receipts">{t("payments.history")} <ArrowRight size={14} /></Link>}
        />
        {!wallet || wallet.transactions.length === 0 ? (
          <div className="catalog-admin-empty">
            <CreditCard size={22} />
            <h2>{t("wallet.noActivityTitle")}</h2>
            <p>{t("wallet.noActivityDescription")}</p>
          </div>
        ) : (
          <div className="activity-list">
            {wallet.transactions.map((transaction) => {
              const isCredit = BigInt(transaction.amount) >= 0n;
              return (
                <div className="activity-row" key={transaction.id}>
                  <span className={`activity-icon activity-${isCredit ? "in" : "out"}`}>
                    {isCredit ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                  </span>
                  <span>
                    <strong>{transactionDescription(transaction, t, locale)}</strong>
                    <small>{new Date(transaction.createdAt).toLocaleString(locale)}</small>
                  </span>
                  <strong className={`activity-amount amount-${isCredit ? "in" : "out"}`}>
                    {isCredit ? "+" : "−"}{points((BigInt(transaction.amount) < 0n
                      ? -BigInt(transaction.amount)
                      : BigInt(transaction.amount)).toString(), locale)} {t("common.pointsAbbreviation")}
                  </strong>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}

export function AccountPaymentsWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [setup, setSetup] = useState<PaymentSetup | null>(null);
  const [packageId, setPackageId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [customerNote, setCustomerNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadSetup() {
    const response = await fetch("/api/account/payments", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(await readError(response, "payments.loadOptionsError", t));
    }
    const payload = (await response.json()) as PaymentSetup;
    setSetup(payload);
    const requestedPackageId = new URLSearchParams(window.location.search).get("package");
    const requestedPackage = payload.packages.find((item) => item.id === requestedPackageId);
    setPackageId((current) => current || requestedPackage?.id || payload.packages[0]?.id || "");
    setPaymentMethodId((current) => current || payload.paymentMethods[0]?.id || "");
  }

  useEffect(() => {
    let active = true;
    void loadSetup()
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("payments.loadOptionsError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const selectedMethod = setup?.paymentMethods.find((method) => method.id === paymentMethodId);
  const selectedPackage = setup?.packages.find((item) => item.id === packageId);

  function chooseReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setReceipt(file);
    setError("");
    setNotice("");
  }

  async function submitPayment() {
    if (!setup?.receiptStorageAvailable) {
      setError(t("payments.storageUnavailableError"));
      return;
    }
    if (!selectedPackage || !selectedMethod || !receipt) {
      setError(t("payments.selectPackageAndMethod"));
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const uploadResponse = await fetch("/api/account/payments/receipt-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: receipt.type, fileSize: receipt.size }),
      });
      if (!uploadResponse.ok) {
        throw new Error(await readError(uploadResponse, "payments.prepareUploadError", t));
      }
      const { upload } = (await uploadResponse.json()) as {
        upload: { key: string; uploadUrl: string; headers: Record<string, string> };
      };
      const binaryResponse = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: upload.headers,
        body: receipt,
      });
      if (!binaryResponse.ok) throw new Error(t("payments.uploadFailed"));

      const paymentResponse = await fetch("/api/account/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId,
          paymentMethodId,
          receiptKey: upload.key,
          customerNote,
        }),
      });
      if (!paymentResponse.ok) {
        throw new Error(await readError(paymentResponse, "payments.submitFailed", t));
      }
      setReceipt(null);
      setCustomerNote("");
      setNotice(t("payments.submitted"));
      await loadSetup();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("payments.submitFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title={t("payments.title")}
        description={t("payments.description")}
        action={<ButtonLink href="/account/points-wallet" variant="secondary"><Plus size={16} /> {t("payments.wallet")}</ButtonLink>}
      />
      {error && <p className="catalog-admin-error" role="alert"><CircleAlert size={14} />{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}

      <div className="dashboard-grid">
        <Panel className="payment-flow-panel">
          <SectionTitle title={t("payments.createRequest")} detail={t("payments.createRequestDescription")} />
          {loading ? (
            <p className="catalog-admin-muted"><LoaderCircle className="spin" size={15} /> {t("payments.loadingOptions")}</p>
          ) : !setup || setup.packages.length === 0 || setup.paymentMethods.length === 0 ? (
            <div className="catalog-admin-empty">
              <CreditCard size={22} />
              <h2>{t("payments.notConfiguredTitle")}</h2>
              <p>{t("payments.notConfiguredDescription")}</p>
            </div>
          ) : (
            <div className="payment-form">
              <label className="payment-field">
                <span>{t("payments.creditPackage")}</span>
                <select value={packageId} onChange={(event) => setPackageId(event.target.value)}>
                  {setup.packages.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {points(item.credits, locale)} {t("common.pointsAbbreviation")} · {currency(item.price, item.currency, locale)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="payment-field">
                <span>{t("payments.paymentMethod")}</span>
                <select value={paymentMethodId} onChange={(event) => setPaymentMethodId(event.target.value)}>
                  {setup.paymentMethods.map((method) => (
                    <option key={method.id} value={method.id}>{method.name}</option>
                  ))}
                </select>
              </label>
              {selectedPackage && (
                <div className="payment-package-summary">
                  <strong>{points(selectedPackage.credits, locale)} {t("payments.credits")}</strong>
                  <span>{currency(selectedPackage.price, selectedPackage.currency, locale)}</span>
                  {selectedPackage.description && <small>{selectedPackage.description}</small>}
                </div>
              )}
              {selectedMethod && (
                <div className="payment-instructions">
                  <h3>{selectedMethod.name} {t("payments.transferDetails")}</h3>
                  <dl>
                    {Object.entries(selectedMethod.transferDetails).map(([label, value]) => (
                      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                    ))}
                  </dl>
                  <p>{selectedMethod.instructions}</p>
                </div>
              )}
              {!setup.receiptStorageAvailable && (
                <p className="catalog-admin-warning">
                  {t("payments.storageUnavailable")}
                </p>
              )}
              <label className="payment-field">
                <span>{t("payments.receiptLabel")}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={chooseReceipt} />
                {receipt && <small>{receipt.name} · {(receipt.size / 1024 / 1024).toFixed(2)} MB</small>}
              </label>
              <label className="payment-field">
                <span>{t("payments.noteOptional")}</span>
                <textarea value={customerNote} maxLength={1000} onChange={(event) => setCustomerNote(event.target.value)} />
              </label>
              <Button onClick={submitPayment} disabled={busy || loading || !setup.receiptStorageAvailable}>
                {busy ? <LoaderCircle className="spin" size={15} /> : <Upload size={15} />}
                {t("payments.submitRequest")}
              </Button>
            </div>
          )}
        </Panel>

        <Panel className="payment-history-panel">
          <SectionTitle title={t("payments.history")} detail={t("payments.historyDescription")} />
          {!setup || setup.payments.length === 0 ? (
            <div className="catalog-admin-empty">
              <CreditCard size={22} />
              <h2>{t("payments.noRequestsTitle")}</h2>
              <p>{t("payments.noRequestsDescription")}</p>
            </div>
          ) : (
            <div className="payment-history-list">
              {setup.payments.map((payment) => (
                <article className="payment-history-item" key={payment.id}>
                  <div>
                    <strong>{payment.packageName} · {points(payment.credits, locale)} {t("common.pointsAbbreviation")}</strong>
                    <small>{payment.paymentMethodName} · {new Date(payment.createdAt).toLocaleString(locale)}</small>
                    <small>{currency(payment.price, payment.currency, locale)}</small>
                    {payment.reviewerNote && <p>{payment.reviewerNote}</p>}
                  </div>
                  <StatusBadge tone={paymentTone(payment.status)}>{t(`status.${payment.status.toLowerCase()}`)}</StatusBadge>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
