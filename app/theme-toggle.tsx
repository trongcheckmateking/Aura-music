"use client";
import {useText} from "@/app/preferences";
import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

const key = "aura:theme";

function paintTheme(light:boolean) {
  const theme=light?"light":"black";
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",light?"#ffffff":"#000000");
}

export function setTheme(light:boolean) {
  paintTheme(light);
  try {localStorage.setItem(key,light?"light":"black")} catch {}
}

export function ThemeToggle() {
  const t=useText();
  const [light, setLight] = useState(false);

  useEffect(() => {
    // The layout sets the theme before first paint. Keep other AURA tabs in sync.
    setLight(document.documentElement.dataset.theme === "light");
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) paintTheme(event.newValue === "light");
    };
    const watch=new MutationObserver(()=>setLight(document.documentElement.dataset.theme==="light"));
    watch.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
    window.addEventListener("storage", sync);
    return () => {watch.disconnect();window.removeEventListener("storage", sync);};
  }, []);

  const label = light ? t("Chuyển sang nền đen OLED") : t("Chuyển sang nền trắng");
  return (
    <button
      type="button"
      className="icon themeToggle"
      onClick={()=>setTheme(!light)}
      title={label}
      aria-label={label}
    >
      <Sun className="sun" aria-hidden="true" />
      <Moon className="moon" aria-hidden="true" />
    </button>
  );
}
