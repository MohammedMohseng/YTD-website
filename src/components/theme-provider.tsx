"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemeMode = "light" | "dark";

export interface ThemePreferences {
  mode: ThemeMode;
  accentColor: string;
}

const STORAGE_KEY = "digitalhub-theme";
const DEFAULT_PREFERENCES: ThemePreferences = {
  mode: "light",
  accentColor: "#5b61e8",
};
const COLOR_PATTERN = /^#[\da-f]{6}$/i;

const ThemeContext = createContext<{
  preferences: ThemePreferences;
  setMode: (mode: ThemeMode) => void;
  setAccentColor: (color: string) => void;
  resetTheme: () => void;
} | null>(null);

function isThemePreferences(value: unknown): value is ThemePreferences {
  if (typeof value !== "object" || value === null) return false;
  const preferences = value as Record<string, unknown>;
  return (
    (preferences.mode === "light" || preferences.mode === "dark") &&
    typeof preferences.accentColor === "string" &&
    COLOR_PATTERN.test(preferences.accentColor)
  );
}

function contrastColor(color: string): string {
  const channels = color.slice(1).match(/.{2}/g);
  if (!channels) return "#ffffff";

  const luminance = channels
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    )
    .reduce((total, value, index) => {
      return total + value * [0.2126, 0.7152, 0.0722][index]!;
    }, 0);

  return luminance > 0.179 ? "#172033" : "#ffffff";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return;

      const parsed: unknown = JSON.parse(saved);
      if (isThemePreferences(parsed)) setPreferences(parsed);
      else console.error("Saved theme settings have an unsupported format.");
    } catch (error) {
      console.error("Could not load saved theme settings.", error);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = preferences.mode;
    root.style.colorScheme = preferences.mode;
    root.style.setProperty("--theme-accent", preferences.accentColor);
    root.style.setProperty(
      "--theme-accent-contrast",
      contrastColor(preferences.accentColor),
    );
  }, [preferences]);

  const savePreferences = useCallback((next: ThemePreferences) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.error("Could not save theme settings.", error);
      throw new Error("Could not save theme settings.", { cause: error });
    }
    setPreferences(next);
  }, []);

  const setMode = useCallback(
    (mode: ThemeMode) => {
      if (mode !== "light" && mode !== "dark") {
        throw new TypeError("Unsupported theme mode.");
      }
      savePreferences({ ...preferences, mode });
    },
    [preferences, savePreferences],
  );

  const setAccentColor = useCallback(
    (accentColor: string) => {
      if (!COLOR_PATTERN.test(accentColor)) {
        throw new TypeError("Theme color must be a six-digit hexadecimal color.");
      }
      savePreferences({ ...preferences, accentColor: accentColor.toLowerCase() });
    },
    [preferences, savePreferences],
  );

  const resetTheme = useCallback(
    () => savePreferences(DEFAULT_PREFERENCES),
    [savePreferences],
  );

  const value = useMemo(
    () => ({ preferences, setMode, setAccentColor, resetTheme }),
    [preferences, setMode, setAccentColor, resetTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}
