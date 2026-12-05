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
import { LanguageProvider } from "../src/components/language-provider";
import type { ReactNode } from "react";
import type { PublicApplicationCard } from "../src/shared/applications";

const { replace, refresh, fetchMock } = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  fetchMock: vi.fn(),
}));

function renderWithLanguage(ui: ReactNode) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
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
});

describe("LandingPage", () => {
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
});

describe("AuthPage", () => {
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
