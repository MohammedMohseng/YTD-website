import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountSection } from "../src/components/account-pages";
import { LanguageProvider } from "../src/components/language-provider";
import { ThemeProvider } from "../src/components/theme-provider";
import type { AuthUser } from "../src/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));

const user: AuthUser = {
  id: "user-1",
  name: "Test User",
  email: "user@example.com",
  role: "USER",
  creditBalance: "100",
  referralCode: "TESTCODE",
};

function renderSettings() {
  return render(
    <LanguageProvider>
      <ThemeProvider>
        <AccountSection section="settings" user={user} />
      </ThemeProvider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  window.localStorage.removeItem("digitalhub-theme");
});

afterEach(() => {
  cleanup();
  window.localStorage.removeItem("digitalhub-theme");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.removeProperty("--theme-accent");
  document.documentElement.style.removeProperty("--theme-accent-contrast");
  document.documentElement.style.removeProperty("color-scheme");
});

describe("Theme settings", () => {
  it("applies and saves a chosen mode and custom accent color", async () => {
    renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /Dark mode/i }));
    fireEvent.change(screen.getByLabelText("Accent color"), {
      target: { value: "#ff5500" },
    });

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(
        JSON.parse(window.localStorage.getItem("digitalhub-theme") ?? "{}"),
      ).toEqual({ mode: "dark", accentColor: "#ff5500" });
      expect(
        document.documentElement.style.getPropertyValue("--theme-accent"),
      ).toBe("#ff5500");
    });
  });

  it("restores saved preferences when settings are reopened", async () => {
    window.localStorage.setItem(
      "digitalhub-theme",
      JSON.stringify({ mode: "dark", accentColor: "#009966" }),
    );
    renderSettings();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Dark mode/i }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByLabelText("Accent color")).toHaveValue("#009966");
    });
  });

  it("resets the theme and persists the defaults", async () => {
    window.localStorage.setItem(
      "digitalhub-theme",
      JSON.stringify({ mode: "dark", accentColor: "#009966" }),
    );
    renderSettings();

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset theme" }));

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(
        JSON.parse(window.localStorage.getItem("digitalhub-theme") ?? "{}"),
      ).toEqual({ mode: "light", accentColor: "#5b61e8" });
    });
  });
});
