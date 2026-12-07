"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CircleAlert,
  CreditCard,
  FileCheck2,
  FileClock,
  LoaderCircle,
  Plus,
  Save,
  ShieldCheck,
  WalletCards,
  X,
} from "lucide-react";
import { useLanguage } from "@/src/components/language-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import {
  Button,
  PageHeading,
  Panel,
  SectionTitle,
  StatusBadge,
  StatCard,
} from "@/src/components/ui";

type CreditPackage = {
  id: string;
  name: string;
  description: string | null;
  credits: string;
  price: string;
  currency: string;
  isActive: boolean;
  sortOrder: number;
  purchases: number;
};

type PaymentMethod = {
  id: string;
  name: string;
  logoKey: string | null;
  transferDetails: Record<string, string>;
  instructions: string;
  isActive: boolean;
  sortOrder: number;
  purchases: number;
};

type AdminPayment = {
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
  user?: { name: string; email: string };
};

type PackageForm = {
  id?: string;
  name: string;
  description: string;
  credits: string;
  price: string;
  currency: string;
  isActive: boolean;
  sortOrder: number;
};

type MethodForm = {
  id?: string;
  name: string;
  logoKey: string;
  transferDetails: string;
  instructions: string;
  isActive: boolean;
  sortOrder: number;
};

const EMPTY_PACKAGE: PackageForm = {
  name: "",
  description: "",
  credits: "",
  price: "",
  currency: "USD",
  isActive: true,
  sortOrder: 0,
};

const EMPTY_METHOD: MethodForm = {
  name: "",
  logoKey: "",
  transferDetails: '{\n  "Account name": "",\n  "Account number": ""\n}',
  instructions: "",
  isActive: true,
  sortOrder: 0,
};

async function responseError(
  response: Response,
  fallbackKey: string,
  t: (key: string) => string,
): Promise<string> {
  const payload = (await response.json()) as ApiErrorPayload;
  return getApiErrorMessage(payload, t, fallbackKey);
}

function packageBody(form: PackageForm) {
  return {
    name: form.name,
    description: form.description || null,
    credits: form.credits,
    price: form.price,
    currency: form.currency,
    isActive: form.isActive,
    sortOrder: Number(form.sortOrder),
  };
}

function packageForm(item: CreditPackage): PackageForm {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    credits: item.credits,
    price: item.price,
    currency: item.currency,
    isActive: item.isActive,
    sortOrder: item.sortOrder,
  };
}

function methodForm(method: PaymentMethod): MethodForm {
  return {
    id: method.id,
    name: method.name,
    logoKey: method.logoKey ?? "",
    transferDetails: JSON.stringify(method.transferDetails, null, 2),
    instructions: method.instructions,
    isActive: method.isActive,
    sortOrder: method.sortOrder,
  };
}

function packageCurrency(price: string, currency: string, locale: string): string {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount)
    : `${price} ${currency}`;
}

function statusTone(status: AdminPayment["status"]): "success" | "warning" | "danger" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

export function AdminPlansWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [packageEditor, setPackageEditor] = useState<PackageForm | null>(null);
  const [methodEditor, setMethodEditor] = useState<MethodForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    const [packageResponse, methodResponse] = await Promise.all([
      fetch("/api/admin/credit-packages", { cache: "no-store" }),
      fetch("/api/admin/payment-methods", { cache: "no-store" }),
    ]);
    if (!packageResponse.ok) {
      throw new Error(await responseError(packageResponse, "admin.plans.loadPackagesError", t));
    }
    if (!methodResponse.ok) {
      throw new Error(await responseError(methodResponse, "admin.plans.loadMethodsError", t));
    }
    const packageData = (await packageResponse.json()) as { packages: CreditPackage[] };
    const methodData = (await methodResponse.json()) as { paymentMethods: PaymentMethod[] };
    setPackages(packageData.packages);
    setMethods(methodData.paymentMethods);
  }, [t]);

  useEffect(() => {
    let active = true;
    void loadData()
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("admin.plans.loadError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadData]);

  async function savePackage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!packageEditor) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        packageEditor.id
          ? `/api/admin/credit-packages/${packageEditor.id}`
          : "/api/admin/credit-packages",
        {
          method: packageEditor.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(packageBody(packageEditor)),
        },
      );
      if (!response.ok) {
        throw new Error(await responseError(response, "admin.plans.savePackageError", t));
      }
      await loadData();
      setPackageEditor(null);
      setNotice(t("admin.plans.packageSaved"));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("admin.plans.savePackageError"));
    } finally {
      setSaving(false);
    }
  }

  async function saveMethod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!methodEditor) return;
    let transferDetails: Record<string, string>;
    try {
      const parsed: unknown = JSON.parse(methodEditor.transferDetails);
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed) ||
        Object.values(parsed).some((value) => typeof value !== "string")
      ) {
        throw new Error(t("admin.plans.invalidTransferDetails"));
      }
      transferDetails = parsed as Record<string, string>;
    } catch (parseError) {
      setError(
        parseError instanceof Error &&
          parseError.message === t("admin.plans.invalidTransferDetails")
          ? parseError.message
          : t("admin.plans.enterTransferDetails"),
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        methodEditor.id
          ? `/api/admin/payment-methods/${methodEditor.id}`
          : "/api/admin/payment-methods",
        {
          method: methodEditor.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: methodEditor.name,
            logoKey: methodEditor.logoKey || null,
            transferDetails,
            instructions: methodEditor.instructions,
            isActive: methodEditor.isActive,
            sortOrder: Number(methodEditor.sortOrder),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(await responseError(response, "admin.plans.saveMethodError", t));
      }
      await loadData();
      setMethodEditor(null);
      setNotice(t("admin.plans.methodSaved"));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("admin.plans.saveMethodError"));
    } finally {
      setSaving(false);
    }
  }

  async function togglePackage(item: CreditPackage) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/credit-packages/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...packageForm(item), isActive: !item.isActive }),
      });
      if (!response.ok) {
        throw new Error(await responseError(response, "admin.plans.packageStatusError", t));
      }
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("admin.plans.packageStatusError"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleMethod(method: PaymentMethod) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/payment-methods/${method.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: method.name,
          logoKey: method.logoKey,
          transferDetails: method.transferDetails,
          instructions: method.instructions,
          isActive: !method.isActive,
          sortOrder: method.sortOrder,
        }),
      });
      if (!response.ok) {
        throw new Error(await responseError(response, "admin.plans.methodStatusError", t));
      }
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("admin.plans.methodStatusError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow={t("admin.plans.eyebrow")}
        title={t("admin.plans.title")}
        description={t("admin.plans.description")}
        action={<Button onClick={() => setPackageEditor({ ...EMPTY_PACKAGE })}><Plus size={16} /> {t("admin.plans.createPackage")}</Button>}
      />
      {error && <p className="catalog-admin-error" role="alert">{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      {packageEditor && (
        <Panel className="payment-admin-form">
          <div className="payment-admin-form-heading">
            <h2>{packageEditor.id ? t("admin.plans.editPackage") : t("admin.plans.createCreditPackage")}</h2>
            <button type="button" className="catalog-admin-icon-button" onClick={() => setPackageEditor(null)} aria-label={t("admin.plans.closePackageEditor")}><X size={15} /></button>
          </div>
          <form className="payment-admin-grid" onSubmit={savePackage}>
            <label className="payment-admin-field"><span>{t("common.name")}</span><input required minLength={2} maxLength={120} value={packageEditor.name} onChange={(event) => setPackageEditor({ ...packageEditor, name: event.target.value })} /></label>
            <label className="payment-admin-field"><span>{t("payments.credits")}</span><input required inputMode="numeric" pattern="[1-9][0-9]{0,14}" value={packageEditor.credits} onChange={(event) => setPackageEditor({ ...packageEditor, credits: event.target.value })} /></label>
            <label className="payment-admin-field"><span>{t("common.price")}</span><input required inputMode="decimal" pattern="[0-9]{1,10}(\.[0-9]{1,2})?" value={packageEditor.price} onChange={(event) => setPackageEditor({ ...packageEditor, price: event.target.value })} /></label>
            <label className="payment-admin-field"><span>{t("common.currency")}</span><input required maxLength={3} value={packageEditor.currency} onChange={(event) => setPackageEditor({ ...packageEditor, currency: event.target.value.toUpperCase() })} /></label>
            <label className="payment-admin-field"><span>{t("common.sortOrder")}</span><input type="number" min={-10000} max={10000} value={packageEditor.sortOrder} onChange={(event) => setPackageEditor({ ...packageEditor, sortOrder: Number(event.target.value) })} /></label>
            <label className="payment-admin-field payment-admin-wide"><span>{t("common.description")}</span><textarea maxLength={500} value={packageEditor.description} onChange={(event) => setPackageEditor({ ...packageEditor, description: event.target.value })} /></label>
            <label className="payment-admin-check"><input type="checkbox" checked={packageEditor.isActive} onChange={(event) => setPackageEditor({ ...packageEditor, isActive: event.target.checked })} /> {t("admin.plans.activeForRequests")}</label>
            <div className="payment-admin-actions"><Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Save size={15} />} {t("admin.plans.savePackage")}</Button></div>
          </form>
        </Panel>
      )}
      <div className="package-grid">
        {packages.map((item) => (
          <Panel className="package-card" key={item.id}>
            <span className="eyebrow">{item.name}</span>
            <strong className="package-points">{BigInt(item.credits).toLocaleString(locale)} <span>{t("common.points")}</span></strong>
            <div className="package-price"><strong>{packageCurrency(item.price, item.currency, locale)}</strong></div>
            <div className="package-purchases">{t("admin.plans.packagePurchases").replace("{count}", new Intl.NumberFormat(locale).format(item.purchases))} · {item.isActive ? t("status.active") : t("status.inactive")}</div>
            <div className="payment-admin-actions">
              <Button variant="secondary" onClick={() => setPackageEditor(packageForm(item))}>{t("common.edit")}</Button>
              <Button variant="ghost" onClick={() => togglePackage(item)} disabled={saving}>{item.isActive ? t("admin.plans.deactivate") : t("admin.plans.activate")}</Button>
            </div>
          </Panel>
        ))}
        {!loading && packages.length === 0 && (
          <Panel className="catalog-admin-empty"><WalletCards size={22} /><h2>{t("admin.plans.noPackages")}</h2><p>{t("admin.plans.noPackagesDescription")}</p></Panel>
        )}
      </div>

      <PageHeading
        eyebrow={t("admin.plans.paymentSettingsEyebrow")}
        title={t("admin.plans.paymentMethods")}
        description={t("admin.plans.paymentMethodsDescription")}
        action={<Button variant="secondary" onClick={() => setMethodEditor({ ...EMPTY_METHOD, transferDetails: JSON.stringify({ [t("admin.plans.sampleAccountName")]: "", [t("admin.plans.sampleAccountNumber")]: "" }, null, 2) })}><Plus size={16} /> {t("admin.plans.addMethod")}</Button>}
      />
      {methodEditor && (
        <Panel className="payment-admin-form">
          <div className="payment-admin-form-heading">
            <h2>{methodEditor.id ? t("admin.plans.editMethod") : t("admin.plans.addPaymentMethod")}</h2>
            <button type="button" className="catalog-admin-icon-button" onClick={() => setMethodEditor(null)} aria-label={t("admin.plans.closeMethodEditor")}><X size={15} /></button>
          </div>
          <form className="payment-admin-grid" onSubmit={saveMethod}>
            <label className="payment-admin-field"><span>{t("common.name")}</span><input required minLength={2} maxLength={120} value={methodEditor.name} onChange={(event) => setMethodEditor({ ...methodEditor, name: event.target.value })} /></label>
            <label className="payment-admin-field"><span>{t("admin.plans.logoKey")}</span><input maxLength={512} value={methodEditor.logoKey} onChange={(event) => setMethodEditor({ ...methodEditor, logoKey: event.target.value })} /></label>
            <label className="payment-admin-field payment-admin-wide"><span>{t("admin.plans.transferDetails")}</span><textarea required value={methodEditor.transferDetails} onChange={(event) => setMethodEditor({ ...methodEditor, transferDetails: event.target.value })} /></label>
            <label className="payment-admin-field payment-admin-wide"><span>{t("admin.plans.instructions")}</span><textarea required maxLength={5000} value={methodEditor.instructions} onChange={(event) => setMethodEditor({ ...methodEditor, instructions: event.target.value })} /></label>
            <label className="payment-admin-field"><span>{t("common.sortOrder")}</span><input type="number" min={-10000} max={10000} value={methodEditor.sortOrder} onChange={(event) => setMethodEditor({ ...methodEditor, sortOrder: Number(event.target.value) })} /></label>
            <label className="payment-admin-check"><input type="checkbox" checked={methodEditor.isActive} onChange={(event) => setMethodEditor({ ...methodEditor, isActive: event.target.checked })} /> {t("admin.plans.availableToUsers")}</label>
            <div className="payment-admin-actions"><Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Save size={15} />} {t("admin.plans.saveMethod")}</Button></div>
          </form>
        </Panel>
      )}
      <div className="payment-admin-list">
        {methods.map((method) => (
          <Panel className="payment-admin-card" key={method.id}>
            <div className="payment-admin-card-heading">
              <span className="service-icon"><CreditCard size={16} /></span>
              <div><strong>{method.name}</strong><small>{t("admin.plans.paymentRequests").replace("{count}", new Intl.NumberFormat(locale).format(method.purchases))} · {method.isActive ? t("status.active") : t("status.inactive")}</small></div>
              <Button variant="secondary" onClick={() => setMethodEditor(methodForm(method))}>{t("common.edit")}</Button>
              <Button variant="ghost" onClick={() => toggleMethod(method)} disabled={saving}>{method.isActive ? t("admin.plans.deactivate") : t("admin.plans.activate")}</Button>
            </div>
            <p>{method.instructions}</p>
            <dl>{Object.entries(method.transferDetails).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </Panel>
        ))}
        {!loading && methods.length === 0 && (
          <Panel className="catalog-admin-empty"><CreditCard size={22} /><h2>{t("admin.plans.noMethods")}</h2><p>{t("admin.plans.noMethodsDescription")}</p></Panel>
        )}
      </div>
    </>
  );
}

export function AdminPaymentsWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [status, setStatus] = useState<AdminPayment["status"] | "ALL">("PENDING");
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPayments = useCallback(async () => {
    const query = status === "ALL" ? "" : `?status=${status}`;
    const response = await fetch(`/api/admin/payments${query}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(await responseError(response, "admin.payments.loadError", t));
    }
    const payload = (await response.json()) as { payments: AdminPayment[] };
    setPayments(payload.payments);
  }, [status, t]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadPayments()
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("admin.payments.loadError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadPayments]);

  async function review(paymentId: string, action: "approve" | "reject") {
    setBusyId(paymentId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reviewerNote: reviewNotes[paymentId] ?? "" }),
      });
      if (!response.ok) {
        throw new Error(await responseError(response, "admin.payments.reviewError", t));
      }
      await loadPayments();
      setNotice(
        action === "approve"
          ? t("admin.payments.approvedNotice")
          : t("admin.payments.rejectedNotice"),
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("admin.payments.reviewError"));
    } finally {
      setBusyId("");
    }
  }

  const pendingCount = payments.filter((payment) => payment.status === "PENDING").length;
  const approvedCount = payments.filter((payment) => payment.status === "APPROVED").length;

  return (
    <>
      <PageHeading
        eyebrow={t("admin.payments.eyebrow")}
        title={t("admin.payments.title")}
        description={t("admin.payments.description")}
      />
      {error && <p className="catalog-admin-error" role="alert"><CircleAlert size={14} />{error}</p>}
      {notice && <p className="catalog-admin-notice" role="status">{notice}</p>}
      <div className="stats-grid stats-grid-three">
        <StatCard label={t("admin.payments.requestsShown")} value={new Intl.NumberFormat(locale).format(payments.length)} detail={t("admin.payments.latestRequests")} icon={FileClock} tone="amber" />
        <StatCard label={t("admin.payments.pending")} value={new Intl.NumberFormat(locale).format(pendingCount)} detail={t("admin.payments.awaitingReview")} icon={ShieldCheck} tone="purple" />
        <StatCard label={t("admin.payments.approved")} value={new Intl.NumberFormat(locale).format(approvedCount)} detail={t("admin.payments.creditsDeposited")} icon={FileCheck2} tone="green" />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((filter) => (
              <button
                type="button"
                key={filter}
                className={status === filter ? "tab-active" : ""}
                onClick={() => setStatus(filter)}
              >
                {filter === "ALL" ? t("admin.payments.all") : t(`status.${filter.toLowerCase()}`)}
              </button>
            ))}
          </div>
          {loading && <LoaderCircle className="spin" size={17} />}
        </div>
        {payments.length === 0 && !loading ? (
          <div className="catalog-admin-empty"><FileCheck2 size={22} /><h2>{t("admin.payments.noRequests")}</h2><p>{t("admin.payments.noRequestsDescription")}</p></div>
        ) : (
          <div className="payment-admin-list">
            {payments.map((payment) => (
              <article className="payment-admin-card panel" key={payment.id}>
                <div className="payment-admin-card-heading">
                  <span className="service-icon"><CreditCard size={16} /></span>
                  <div>
                    <strong>{payment.user?.name ?? t("admin.payments.unknownUser")} · {payment.packageName}</strong>
                    <small>{payment.user?.email} · {new Date(payment.createdAt).toLocaleString(locale)}</small>
                  </div>
                  <StatusBadge tone={statusTone(payment.status)}>{t(`status.${payment.status.toLowerCase()}`)}</StatusBadge>
                </div>
                <div className="payment-admin-summary">
                  <span>{new Intl.NumberFormat(locale).format(BigInt(payment.credits))} {t("payments.credits")}</span>
                  <span>{packageCurrency(payment.price, payment.currency, locale)}</span>
                  <span>{payment.paymentMethodName}</span>
                  {payment.hasReceipt && <a className="text-link" href={`/api/admin/payments/${payment.id}/receipt`} target="_blank" rel="noreferrer">{t("admin.payments.viewReceipt")}</a>}
                </div>
                {payment.customerNote && <p className="payment-admin-note"><b>{t("admin.payments.customerNote")}</b> {payment.customerNote}</p>}
                {payment.reviewerNote && <p className="payment-admin-note"><b>{t("admin.payments.reviewNote")}</b> {payment.reviewerNote}</p>}
                {payment.status === "PENDING" && (
                  <>
                    <label className="payment-admin-field">
                      <span>{t("admin.payments.reviewNoteOptional")}</span>
                      <textarea maxLength={1000} value={reviewNotes[payment.id] ?? ""} onChange={(event) => setReviewNotes((current) => ({ ...current, [payment.id]: event.target.value }))} />
                    </label>
                    <div className="payment-admin-actions">
                      <Button onClick={() => review(payment.id, "approve")} disabled={busyId === payment.id}>{busyId === payment.id ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />} {t("admin.payments.approveDeposit")}</Button>
                      <Button variant="secondary" onClick={() => review(payment.id, "reject")} disabled={busyId === payment.id}>{busyId === payment.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />} {t("admin.payments.reject")}</Button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
