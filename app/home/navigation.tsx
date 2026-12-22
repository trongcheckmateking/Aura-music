"use client";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { Compass, Library, Search, X, UserRound } from "lucide-react";
import { signIn } from "@/app/dialogs";
import { ThemeToggle } from "@/app/theme-toggle";
import {go} from "@/lib/routes";
import {parseSourceLink,sourceNames} from "@/lib/sources";
import { GlassNav } from "@/app/liquid-glass";
import { Icon, Portrait } from "./shared";

export function Navigation({view}:HomeProps){
  const t=useText();
  const { query, setQuery, searchRef, liked, search, sources, isHome, isSearch } = view.navigation;
  const value=sources.online?sources.draft:query;
  const write=sources.online?sources.input:search;
  const label=sources.online?sourceNames[sources.source]+" · "+t("Tên bài hoặc liên kết"):t("Tìm bài hát, nghệ sĩ");

  const { account, loaded, me, needProfile } = view.account;

  const section = view.section;
  const nav = (
    <>
      <a
        href="/"
        data-glass-tab
        draggable={false}
        aria-current={section === "home" ? "page" : undefined}
        onClick={() => {
          setQuery("");
          window.scrollTo(0, 0);
        }}
      >
        <span className="tabFace"><Compass />{t("Khám phá")}</span>
      </a>
      <a href="/thu-vien" data-glass-tab draggable={false} aria-current={liked ? "page" : undefined}>
        <span className="tabFace"><Library />{t("Thư viện")}</span>
      </a>
      <a href="/ca-nhan" data-glass-tab draggable={false} aria-current={section === "personal" ? "page" : undefined}>
        <span className="tabFace"><UserRound />{t("Cá nhân")}</span>
      </a>
    </>
  );
  return (<>
      <header>
        <div className="shell topBar">
          <a href="/" className="logo" aria-label={t("Trang chủ AURA")}>
            <span className="auraMark" aria-hidden="true" />
            AURA
          </a>
          <GlassNav current={section}>{nav}</GlassNav>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if(sources.online)sources.submit();else search(query);
              searchRef.current?.blur();
            }}
          >
            <Search />
            <input
              value={value}
              ref={searchRef}
              placeholder={sources.online?label:t("Tìm bài hát, nghệ sĩ…")}
              autoComplete="off"
              maxLength={sources.online?2048:120}
              enterKeyHint="search"
              aria-label={label}
              onPaste={e=>{
                const raw=e.clipboardData.getData("text").trim();
                if(!parseSourceLink(raw))return;
                e.preventDefault();
                if(!isHome&&!isSearch)go("home");
                sources.input(raw);
                window.scrollTo(0,0);
              }}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  write("");
                  searchRef.current?.blur();
                }
              }}
            />
            {value && (
              <Icon
                name={t("Xóa tìm kiếm")}
                click={() => {
                  write("");
                  searchRef.current?.focus();
                }}
              >
                <X />
              </Icon>
            )}
          </form>
          <div className="actions">
            <ThemeToggle />
            {me ? (
              <a href="/ca-nhan" className="userButton" aria-label={t("Tài khoản")}>
                <Portrait person={me} />
              </a>
            ) : (
              <>
                {loaded && !account.authenticated && (
                  <a className="login btn soft" href={signIn} target="_top">
                    {t("Đăng nhập")}
                  </a>
                )}
                <button
                  className="btn mint join"
                  disabled={!loaded}
                  onClick={() => needProfile()}
                >
                  {t("Đăng ký")}
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <GlassNav current={section} mobile>{nav}</GlassNav>
  </>);
}
