import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "../src/components/auth-page";
import { LandingPage } from "../src/components/landing-page";
import { AppCatalog } from "../src/components/app-catalog";
import { ApplicationsAdmin } from "../src/components/applications-admin";
import { AccountSection } from "../src/components/account-pages";
import {
  LanguageProvider,
  LanguageSwitcher,
  useLanguage,
} from "../src/components/language-provider";
import { AccountPaymentsWorkspace } from "../src/components/wallet-payment-workspaces";
import { getApiErrorMessage } from "../src/lib/api-errors";
import english from "../public/langs/en.json";
import arabic from "../public/langs/ar.json";
import type { ReactNode } from "react";
import type { AuthUser } from "../src/lib/auth";
import type {
  AdminApplication,
  PublicApplicationCard,
} from "../src/shared/applications";

const { replace, refresh, fetchMock } = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  fetchMock: vi.fn(),
}));

function renderWithLanguage(ui: ReactNode) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

function ApiErrorTranslationProbe() {
  const { t } = useLanguage();
  return (
    <p>
      {getApiErrorMessage(
        {
          error: {
            code: "STORAGE_UNAVAILABLE",
            message: "Private receipt storage is not configured.",
          },
        },
        t,
      )}
    </p>
  );
}

const featuredApplication: PublicApplicationCard = {
  id: "app-1",
  slug: "studiocut",
  name: "StudioCut Pro",
  summary: "A video editing application.",
  developer: "Digital Hub",
  iconUrl: null,
  featured: true,
  category: { name: "Media production", slug: "media-production" },
  platforms: ["Windows", "Linux"],
  latestVersion: "1.2.0",
  releasedPlatforms: 2,
};

const adminApplication: AdminApplication = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "sample-editor",
  name: "Sample Editor",
  summary: "A sample application.",
  description: "A full sample application description.",
  developer: "Digital Hub",
  iconKey: null,
  status: "DRAFT",
  featured: false,
  category: null,
  screenshots: [],
  releases: [],
};

const accountUser: AuthUser = {
  id: "user-1",
  name: "Test User",
  email: "user@example.com",
  role: "USER",
  creditBalance: "100",
  referralCode: "TESTCODE",
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.localStorage.removeItem("digitalhub-language");
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  window.history.replaceState({}, "", "/");
});

describe("Catalog and admin interfaces", () => {
  it("keeps English and Arabic translation keys in sync", () => {
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(english).sort());
  });

  it("localizes API error codes when the language changes", async () => {
    renderWithLanguage(
      <>
        <LanguageSwitcher />
        <ApiErrorTranslationProbe />
      </>,
    );
    expect(screen.getByText("Private receipt storage is not configured.")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "ar" },
    });

    expect(
      await screen.findByText("لم يتم إعداد التخزين الخاص بإيصالات الدفع."),
    ).toBeInTheDocument();
  });

  it("shows localized payment API errors in the account workspace", async () => {
    const unavailableResponse = () => ({
      ok: false,
      json: async () => ({
        error: {
          code: "STORAGE_UNAVAILABLE",
          message: "Private receipt storage is not configured.",
        },
      }),
    });
    fetchMock
      .mockResolvedValueOnce(unavailableResponse())
      .mockResolvedValueOnce(unavailableResponse());
    renderWithLanguage(
      <>
        <LanguageSwitcher />
        <AccountPaymentsWorkspace />
      </>,
    );

    expect(
      await screen.findByText("Private receipt storage is not configured."),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "ar" },
    });

    expect(
      await screen.findByText("لم يتم إعداد التخزين الخاص بإيصالات الدفع."),
    ).toBeInTheDocument();
  });

  it("renders primary navigation, services, apps, and pricing", () => {
    renderWithLanguage(<LandingPage applications={[featuredApplication]} />);
    expect(
      screen.getByRole("heading", { name: /Everything you need/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("4K Video Compressor")).toBeInTheDocument();
    expect(screen.getByText("StudioCut Pro")).toBeInTheDocument();
    expect(screen.getByText(/Only pay for/i)).toBeInTheDocument();
  });

  it("switches the landing page to Arabic and right-to-left layout", async () => {
    renderWithLanguage(<LandingPage applications={[]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "ar" },
    });

    expect(
      screen.getByRole("heading", { name: /كل ما تحتاجه\.?\s*منصة واحدة مترابطة\./ }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dir).toBe("rtl");
    });
  });
  it("renders catalog data from the published application list", () => {
    renderWithLanguage(
      <AppCatalog
        applications={[featuredApplication]}
        categories={[{ name: "Media production", slug: "media-production" }]}
        filters={{ q: "", category: "", platform: "" }}
      />,
    );

    expect(screen.getByRole("heading", { name: "Apps & software" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /StudioCut Pro/i })).toHaveAttribute(
      "href",
      "/apps/studiocut",
    );
    expect(screen.getByRole("option", { name: "Media production" })).toBeInTheDocument();
  });

  it("creates an application through the admin catalog API", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true }),
    });
    renderWithLanguage(
      <ApplicationsAdmin
        applications={[]}
        platforms={[]}
        downloadsConfigured={false}
        uploadsConfigured={false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Add application/i }));
    fireEvent.change(screen.getByLabelText("Application name"), {
      target: { value: "Sample Editor" },
    });
    fireEvent.change(screen.getByLabelText("Developer"), {
      target: { value: "Digital Hub" },
    });
    fireEvent.change(screen.getByLabelText("Short description"), {
      target: { value: "A sample application." },
    });
    fireEvent.change(screen.getByLabelText("Full description"), {
      target: { value: "A full sample application description." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create draft/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/apps",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            name: "Sample Editor",
            slug: undefined,
            summary: "A sample application.",
            description: "A full sample application description.",
            developer: "Digital Hub",
            category: null,
            iconKey: null,
            featured: false,
          }),
        }),
      );
      expect(refresh).toHaveBeenCalled();
    });
  });

  it("uploads a screenshot to R2 and saves its generated storage key", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          upload: {
            storageKey: "apps/sample/screen.png",
            uploadUrl: "https://r2.example.test/signed-upload",
            headers: { "Content-Type": "image/png" },
          },
        }),
      })
      .mockResolvedValueOnce({ ok: true });

    renderWithLanguage(
      <ApplicationsAdmin
        applications={[adminApplication]}
        platforms={[]}
        downloadsConfigured={false}
        uploadsConfigured
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Screenshots \(0\)/i }));
    fireEvent.change(screen.getByLabelText("Upload screenshot"), {
      target: { files: [new File(["image"], "screen.png", { type: "image/png" })] },
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Storage key")).toHaveValue("apps/sample/screen.png");
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `/api/admin/apps/${adminApplication.id}/uploads`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://r2.example.test/signed-upload",
      expect.objectContaining({ method: "PUT" }),
    );
  });

  it("calculates release file size and SHA-256 during R2 upload", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          upload: {
            storageKey: "releases/sample/installer.zip",
            uploadUrl: "https://r2.example.test/signed-upload",
            headers: { "Content-Type": "application/octet-stream" },
          },
        }),
      })
      .mockResolvedValueOnce({ ok: true });

    renderWithLanguage(
      <ApplicationsAdmin
        applications={[adminApplication]}
        platforms={[{ code: "WINDOWS", name: "Windows" }]}
        downloadsConfigured={false}
        uploadsConfigured
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Releases \(0\)/i }));
    fireEvent.change(screen.getByLabelText("Upload release file"), {
      target: { files: [new File(["hello"], "installer.zip")] },
    });

    await waitFor(() => {
      expect(screen.getByLabelText("File storage key")).toHaveValue(
        "releases/sample/installer.zip",
      );
      expect(screen.getByLabelText("File size (bytes)")).toHaveValue(5);
      expect(screen.getByLabelText("SHA-256 checksum")).toHaveValue(
        "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
      );
    });
  });
});

describe("AuthPage", () => {
  it("prefills a referral code from an invite link", async () => {
    window.history.replaceState({}, "", "/register?ref=INVITE123");
    renderWithLanguage(<AuthPage mode="register" />);

    await waitFor(() => {
      expect(screen.getByRole("textbox", { name: /Referral code/i })).toHaveValue(
        "INVITE123",
      );
    });
  });

  it("sends login details to the authentication endpoint", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: { id: "user-1", role: "USER" } }),
    });

    renderWithLanguage(<AuthPage mode="login" />);
    expect(
      screen.getByRole("heading", { name: "Sign in to your hub" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/login",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            email: "user@example.com",
            password: "password123",
          }),
        }),
      );
      expect(replace).toHaveBeenCalledWith("/account/profile");
    });
  });

  it("sends administrators to the admin dashboard after login", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: { id: "admin-1", role: "ADMIN" } }),
    });
    renderWithLanguage(<AuthPage mode="login" />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "admin@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/admin");
    });
  });

  it("shows an error instead of redirecting when the response has no role", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: { id: "user-1" } }),
    });
    renderWithLanguage(<AuthPage mode="login" />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to complete your request.",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows authentication errors returned by the server", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        },
      }),
    });
    renderWithLanguage(<AuthPage mode="login" />);
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("At least 8 characters"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
  });

  it("explains when Google sign-in is not configured", () => {
    renderWithLanguage(<AuthPage mode="login" />);
    fireEvent.click(
      screen.getByRole("button", { name: /Continue with Google/i }),
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Google sign-in is not configured yet.",
    );
  });

  it("renders registration-only fields and switches to login", () => {
    renderWithLanguage(<AuthPage mode="register" />);
    expect(screen.getByPlaceholderText("Alex Mercer")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Create account/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in/i })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});

describe("Referral dashboard", () => {
  it("renders the signed-in user's link, referral stats, and qualified friends", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        referralCode: "OWNER42",
        rewardCredits: "120",
        totalReferrals: 2,
        qualifiedReferrals: 1,
        pendingReferrals: 1,
        earnedCredits: "120",
        referrals: [
          {
            id: "referral-1",
            name: "Referral User",
            joinedAt: "2026-12-01T00:00:00.000Z",
            status: "REWARDED",
            rewardCredits: "120",
          },
        ],
      }),
    });

    renderWithLanguage(
      <AccountSection section="invites-referrals" user={accountUser} />,
    );

    expect(
      await screen.findByText(`${window.location.origin}/register?ref=OWNER42`),
    ).toBeInTheDocument();
    expect(screen.getByText("Referral User")).toBeInTheDocument();
    expect(screen.getByText("+120 pts")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account/referrals",
      expect.objectContaining({ cache: "no-store" }),
    );
  });
});
