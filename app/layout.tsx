import type { Metadata } from "next";
import "./globals.css";
import "./aura-glass.css";
import "./discover.css";
import "./navigation.css";
import "./material.css";
import "./pwa.css";
import "./bars.css";
import "./shelves.css";
import "./preferences.css";
import "./music-tools.css";
import "./albums.css";
import "./sources.css";
import { LiquidInteractions } from "./liquid-glass";
import { Preferences } from "./preferences";
export const metadata: Metadata = {
  title: "AURA Music • Khám phá âm nhạc",
  description:
    "Nghe nhạc không cần đăng nhập, khám phá nghệ sĩ độc lập và chia sẻ bản thu của bạn.",
  icons: { icon: "/favicon.svg" },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="black" suppressHydrationWarning>
      <head>
        <script type="module" src="/pwa/media.js" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/pwa/aura-180.png" />
        <meta name="apple-mobile-web-app-title" content="AURA" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="theme-color" content="#000000" suppressHydrationWarning />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('beforeinstallprompt',function(e){
                e.preventDefault(); window.auraPrompt=e; window.dispatchEvent(new Event('aura-install'));
              });
              window.addEventListener('appinstalled',function(){delete window.auraPrompt;window.auraInstalled=true;});
              try{if(localStorage.getItem('aura:theme')==='light'){document.documentElement.dataset.theme='light';document.querySelector('meta[name="theme-color"]').content='#ffffff'}}catch{}
              try {
                const [level, reduced, bounce]=JSON.parse(localStorage.getItem('aura:material')||'[]');
                if(Number.isFinite(level) && level>=0 && level<=100)
                  document.documentElement.style.setProperty('--clarity', String(level/100));
                if(Number.isFinite(bounce) && bounce>=0 && bounce<=100)
                  document.documentElement.style.setProperty('--bounce-level',String(bounce/100));
                if(reduced===true) document.documentElement.dataset.motion='reduce';
              }catch{}`,
          }}
        />
      </head>
      <body><Preferences>{children}<LiquidInteractions /></Preferences></body>
    </html>
  );
}
