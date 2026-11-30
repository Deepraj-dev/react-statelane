"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setTheme((resolvedTheme ?? document.documentElement.dataset.theme) === "dark" ? "light" : "dark")}
    >
      <span className="theme-toggle-dark">
        <Moon size={18} aria-hidden="true" />
        <span className="visually-hidden">Switch to dark mode</span>
      </span>
      <span className="theme-toggle-light">
        <Sun size={18} aria-hidden="true" />
        <span className="visually-hidden">Switch to light mode</span>
      </span>
    </button>
  );
}
