"use client";
import {useText} from "@/app/preferences";

import type { Navigation } from "./use-navigation";
import { go } from "@/lib/routes";
import { useState, useRef, useEffect } from "react";
import { Heart } from "lucide-react";
import { blankAccount, type Account, type Profile, type Song } from "@/lib/music";
import { call } from "@/lib/client";
import { Icon } from "./shared";

const guestKey = "aura:guest-library";
const guestLimit = 40;

export function useAccount(nav:Navigation) {
  const t=useText();
  const {open,say,close,refresh,personal,liked}=nav;
  const [account, setAccount] = useState<Account>(blankAccount),
    [loaded, setLoaded] = useState(false);
  const me = account.profile;
  const [guestLikes, setGuestLikes] = useState<string[]>([]);
  const likes = me ? account.likes : guestLikes;
  const postJoin = useRef(""),
    likeBusy = useRef(new Set<string>());
  useEffect(()=>{
    try{
      if(!document.cookie.split("; ").some(v=>v.startsWith("aura_sid=")))
        document.cookie="aura_sid="+crypto.randomUUID()+"; Path=/; Secure; SameSite=Lax";
    }catch{}
    try {
      const saved = JSON.parse(localStorage.getItem(guestKey) ?? "[]");
      if (Array.isArray(saved)) setGuestLikes([...new Set<string>(
        saved.filter((id): id is string => typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id))
      )].slice(0, guestLimit));
    } catch {}
    const join = location.search.includes("join=1");
    if (join) history.replaceState(null, "", location.pathname + location.hash);
    call<Account>("me")
      .then((a) => {
        setAccount(a);
        if (a.profile && a.mediaStorage!==false && new URLSearchParams(location.search).has("resubmit")) {
          history.replaceState(null,"",location.pathname+location.hash);
          open("upload");
        }
        if (join && a.authenticated) {
          if (!a.profile) open("profile");
          else {
            say(t("Đã đăng nhập với tên")+" " + a.profile.name);
            const next = localStorage.getItem("aura:after");
            if (next === "upload" && a.mediaStorage!==false) open("upload");
            else if (next === "library") go("library");
            else if (next === "personal") go("personal");
            else if (next?.startsWith("fav/")) {
              const songID = next.slice(4);
              void call("favorite/" + songID, "PUT")
                .then(() => {
                  setAccount((a) => ({
                    ...a,
                    likes: [songID, ...a.likes.filter((i) => i !== songID)],
                  }));
                  say(t("Đã lưu vào thư viện"));
                })
                .catch((e) => say(e.message));
            }
            localStorage.removeItem("aura:after");
          }
        }
      })
      .catch((e) => { if (navigator.onLine) say(e.message); })
      .finally(() => setLoaded(true));
  },[]);
  useEffect(()=>{
    if(!loaded||!me)return;
    const refreshSession=()=>{
      if(document.hidden||!navigator.onLine||likeBusy.current.size)return;
      void call<Account>("me").then(next=>{
        if(!likeBusy.current.size){
          setAccount(next);
          if(liked)refresh();
        }
      }).catch(()=>{});
    };
    document.addEventListener("visibilitychange",refreshSession);
    return ()=>document.removeEventListener("visibilitychange",refreshSession);
  },[loaded,me?.handle,liked]);
  function needProfile(after = "") {
    if (me) return false;
    postJoin.current = after;
    try {
      localStorage.setItem("aura:after", after);
    } catch {}
    open("profile");
    return true;
  }
  const upload = () => {
    if (!needProfile("upload")) open("upload");
  };
  const joined = (profile: Profile) => {
    setAccount((old) => ({ ...old, authenticated: true, profile }));
    close();
    let dest = postJoin.current;
    postJoin.current = "";
    try {
      dest = dest || localStorage.getItem("aura:after") || "";
      localStorage.removeItem("aura:after");
    } catch {}
    say(me ? t("Đã cập nhật hồ sơ") : t("Chào mừng")+" " + profile.name + " "+t("đến AURA!"));
    if (dest === "upload" && account.mediaStorage!==false) open("upload");
    else if (dest === "library") go("library");
    else if (dest === "personal" || (me && personal)) go("personal");
    else if (!dest || me) go("@" + profile.handle);
    if (dest?.startsWith("fav/"))
      void call("favorite/" + dest.slice(4), "PUT")
        .then(() =>
          setAccount((a) => ({ ...a, likes: [dest.slice(4), ...a.likes] })),
        )
        .catch((e) => say(e.message));
    refresh();
  };
  async function fav(s: Song) {
    if (!me) {
      const saved = guestLikes.includes(s.id);
      if (!saved && guestLikes.length >= guestLimit) {
        say(t("Thư viện trên thiết bị đã đủ 40 bài."));
        return;
      }
      const next = saved ? guestLikes.filter((id) => id !== s.id) : [s.id, ...guestLikes];
      setGuestLikes(next);
      try {
        localStorage.setItem(guestKey, JSON.stringify(next));
        say(saved ? t("Đã bỏ khỏi thư viện") : t("Đã lưu trên thiết bị này"));
      } catch {
        say(saved ? t("Đã bỏ khỏi thư viện") : t("Đã lưu cho phiên nghe này"));
      }
      return;
    }
    if (likeBusy.current.has(s.id)) return;
    const yes = account.likes.includes(s.id);
    likeBusy.current.add(s.id);
    try {
      await call("favorite/" + s.id, yes ? "DELETE" : "PUT");
      setAccount((a) => ({
        ...a,
        likes: yes ? a.likes.filter((id) => id !== s.id) : [s.id, ...a.likes],
      }));
      if (liked) refresh();
      say(yes ? t("Đã bỏ khỏi thư viện") : t("Đã lưu vào thư viện"));
    } catch (e) {
      say((e as Error).message);
    } finally {
      likeBusy.current.delete(s.id);
    }
  }
  const heart = (s: Song) => {
    const on = likes.includes(s.id);
    return (
      <Icon
        name={on ? t("Bỏ yêu thích") : t("Lưu vào thư viện")}
        active={on}
        click={() => fav(s)}
      >
        <Heart fill={on ? "currentColor" : "none"} />
      </Icon>
    );
  };
  return { account, setAccount, loaded, me, guestLikes, likes, postJoin, needProfile, upload, joined, heart };
}
export type Member = ReturnType<typeof useAccount>;
