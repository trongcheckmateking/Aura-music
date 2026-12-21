"use client";
import {useText} from "@/app/preferences";

import type { Navigation } from "./use-navigation";
import type { Player } from "./use-player";
import type { Member } from "./use-account";
import { releaseShelf } from "@/lib/shelves";
import { path } from "@/lib/routes";
import { useState, useEffect } from "react";
import { verified, type Song } from "@/lib/music";
import { call, type Feed } from "@/lib/client";

const homeFeed: Feed = { songs: [], person: null, more: false };

export function useCatalog(nav:Navigation,member:Member,player:Player) {
  const t=useText();
  const {route,query,isSearch,isHome,artist,isSong,liked,personal,say,version}=nav;
  const {me,guestLikes}=member;
  const {audio,now,lineup,length,setReady}=player;
  const [feed, setFeed] = useState<Feed>(homeFeed),
    [busy, setBusy] = useState(true),
    [feedErr, setFeedErr] = useState("");
  const [index, setIndex] = useState(0);
  const main = feed.songs.slice(0,3);
  const featured = main[index] ?? main[0],
    person = feed.person;
  const [genre,setGenre]=useState(""),[mood,setMood]=useState("");
  const [trending,setTrending]=useState<Song[]>([]);
  const filters=isHome || route==="all"?new URLSearchParams({genre,mood}).toString():"";
  useEffect(()=>{if(isHome)void call<Song[]>("trending").then(setTrending).catch(()=>{})},[isHome,version]);
  const libraryParams = liked
    ? me ? "liked=1" : "saved=" + encodeURIComponent(guestLikes.join(","))
    : filters;
  useEffect(() => {
    // The account and local likes already contain everything needed here.
    if (personal) {
      setBusy(false);
      setFeedErr("");
      setFeed({songs: [], person: null, more: false});
      return;
    }
    const ctl = new AbortController();
    setIndex(0);
    setBusy(true);
    setFeedErr("");
    const params = isSearch
      ? "q=" + encodeURIComponent(route.slice(7))
      : artist
        ? "artist=" + encodeURIComponent(route.slice(1))
        : isSong
          ? "song=" + encodeURIComponent(route.slice(5))
          : libraryParams;
    setFeed(isHome ? homeFeed : { songs: [], person: null, more: false });
    const wait = setTimeout(
      () => {
        call<Feed>("catalog?" + params, "GET", undefined, ctl.signal)
          .then((d) => {
            if (!ctl.signal.aborted) {
              setFeed(d);
              if(d.songs.length && !audio.current?.getAttribute("src")){
                now(d.songs[0]);lineup(d.songs);length(d.songs[0].duration);
                setReady(true);
              }
            }
          })
          .catch((e) => {
            if (!ctl.signal.aborted) setFeedErr(e.message);
          })
          .finally(() => {
            if (!ctl.signal.aborted) setBusy(false);
          });
      },
      isSearch ? 180 : 0,
    );
    return () => {
      clearTimeout(wait);
      ctl.abort();
    };
  }, [route, version, libraryParams]);
  async function more() {
    if(!feed.after) return;
    const p = encodeURIComponent(feed.after),
      hash = path();
    const params = isSearch
      ? "q=" + encodeURIComponent(route.slice(7))
      : artist
        ? "artist=" + encodeURIComponent(route.slice(1))
        : libraryParams;
    setBusy(true);
    try {
      const d = await call<Feed>("catalog?after=" + p + "&" + params);
      if (path() !== hash) return;

      setFeed((old) => ({
        ...old,
        songs: [...old.songs, ...d.songs],
        more: d.more, after:d.after,
      }));
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const all = feed.songs;
  const result = isSong ? all[0] : null;
  useEffect(()=>{
    const title=artist?person?.name:isSong?result?.title:isSearch?t("Tìm “")+query+"”":
      liked?t("Thư viện"):personal?t("Cá nhân"):isHome?t("Khám phá âm nhạc"):t("Tất cả bài hát");
    if(title)document.title=title+" · AURA Music";
  },[route,person,result,query,t]);
  const lossless = isHome ? all.filter(verified) : [];
  const fresh = isHome ? releaseShelf(all,main[0]?.id,lossless) : [];
  return { feed, busy, feedErr, index, setIndex, main, featured, person, genre, setGenre, mood, setMood, trending, more, all, result, lossless, fresh };
}
export type Catalog = ReturnType<typeof useCatalog>;
