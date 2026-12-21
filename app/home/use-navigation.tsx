"use client";

import {useSources} from "./use-sources";
import type {AlbumRequest} from "@/lib/albums";
import { linkFor, go, path, navigate } from "@/lib/routes";
import { useState, useRef, useEffect } from "react";
import { originals, type Profile, type Song } from "@/lib/music";

type Modal =
  | "playlist"
  | "album"
  | "profile"
  | "upload"
  | "queue"
  | "share"
  | "remove"
  | "report"
  | "report-artist"
  | "install"
  | "settings"
  | "material"
  | "studio"
  | "transitions"
  | "quality"
  | "player"
  | "sign"
  | null;

export function useNavigation() {
  const sources=useSources();
  const [route, setRoute] = useState("home"),
    [query, setQuery] = useState(""),
    [version, reload] = useState(0);
  const [modal, open] = useState<Modal>(null),
    [selected, select] = useState(originals[0]),
    [share, setShare] = useState(""),
    [error, setError] = useState(""),
    [notice, say] = useState("");
  const [reportedArtist, setReportedArtist] = useState<Profile | null>(null);
  const [libraryTab,setLibraryTab]=useState<"albums"|"likes"|"lists">("albums");
  const [album,setAlbum]=useState<AlbumRequest>();
  const showAlbum=(request:AlbumRequest)=>{setAlbum(request);open("album")};
  const searchRef = useRef<HTMLInputElement>(null);
  const isHome = route === "home",
    artist = route.startsWith("@"),
    isSong = route.startsWith("song/"),
    isSearch = route.startsWith("search/"),
    liked = route === "library",
    personal = route === "personal";
  const close = () => {
    setAlbum(undefined);
    open(null);
    setError("");
  };
  const refresh = () => reload((n) => n + 1);
  useEffect(() => {
    const sync = () => {
      const install = path() === "install";
      const p = install ? "personal" : path();
      if (location.hash || install) history.replaceState(null,"",linkFor(p)+location.search);
      sources.reset();
      setRoute(p);
      setQuery(p.startsWith("search/") ? p.slice(7) : "");
      close();
      if (install) open("install");
      if (!p.startsWith("search/")) window.scrollTo(0, 0);
    };
    sync();
    const events=["hashchange","popstate","aura-navigate"];
    for(const name of events) window.addEventListener(name,sync);
    document.addEventListener("click",navigate);
    return () => {
      for(const name of events)window.removeEventListener(name,sync);
      document.removeEventListener("click",navigate);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => say(""), 3600);
    return () => clearTimeout(t);
  }, [notice]);
  const openArtist = (s: Song) => {
    close();
    go("@" + s.handle);
  };
  const sharing = (url: string) => {
    setShare(location.origin + linkFor(url));
    open("share");
  };
  const search = (v: string) => {
    setQuery(v);
    const title = v.trim();
    const slug = title ? "search/" + title : "home";
    if (!isSearch && title) window.scrollTo(0, 0);
    history.replaceState(
      null,
      "",
      linkFor(slug),
    );
    setRoute(slug);
  };
  return { sources,album,showAlbum,libraryTab,setLibraryTab,route, query, setQuery, version, modal, open, selected, select, share, error, setError, notice, say, reportedArtist, setReportedArtist, searchRef, isHome, artist, isSong, isSearch, liked, personal, close, refresh, openArtist, sharing, search };
}
export type Navigation = ReturnType<typeof useNavigation>;
