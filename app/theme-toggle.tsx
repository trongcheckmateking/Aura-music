"use client";
import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

const key = "aura:theme";

export function ThemeToggle() {
  const [light, setLight] = useState(false);

  function apply(isLight: boolean) {
    document.documentElement.dataset.theme = isLight ? "light" : "black";
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", isLight ? "#ffffff" : "#000000");
    setLight(isLight);
  }

  useEffect(() => {
    // The layout sets the theme before first paint. Keep other AURA tabs in sync.
    apply(document.documentElement.dataset.theme === "light");
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) apply(event.newValue === "light");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function toggle() {
    const isLight = document.documentElement.dataset.theme !== "light";
    apply(isLight);
    try {
      localStorage.setItem(key, isLight ? "light" : "black");
    } catch {
      // The switch still works for this visit if storage is disabled.
    }
  }

  const label = light ? "Chuyển sang nền đen OLED" : "Chuyển sang nền trắng";
  return (
    <button
      type="button"
      className="icon themeToggle"
      onClick={toggle}
      title={label}
      aria-label={label}
    >
      <Sun className="sun" aria-hidden="true" />
      <Moon className="moon" aria-hidden="true" />
    </button>
  );
}
