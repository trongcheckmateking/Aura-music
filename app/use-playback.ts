"use client";

import { useLayoutEffect, useEffect, useRef, type RefObject } from "react";
import { coverFor, type Song } from "@/lib/music";

type Session = typeof import("../public/pwa/media.js");

declare global { interface Window { auraMedia?:Session } }

export function usePlayback(audio:RefObject<HTMLAudioElement | null>, current:Song,
  play:()=>void, jump:(step:number)=>void, wake:()=>void) {
  const latest = useRef({current,play,jump,wake});
  const bridge = useRef<ReturnType<Session["connectMedia"]> | null>(null);
  useLayoutEffect(() => {
    latest.current = {current,play,jump,wake};
  });
  useLayoutEffect(() => { bridge.current?.sync(); }, [current]);
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const attach = () => {
      if (!window.auraMedia || bridge.current) return;
      bridge.current = window.auraMedia.connectMedia(element,{
        track:() => {
          const song = latest.current.current;
          return {...song,cover:coverFor(song)};
        },
        play:()=>latest.current.play(),
        next:()=>latest.current.jump(1),
        previous:()=>latest.current.jump(-1),
        wake:()=>latest.current.wake(),
      });
    };
    window.addEventListener("aura-media-ready",attach);
    attach();
    return () => {
      window.removeEventListener("aura-media-ready",attach);
      bridge.current?.disconnect();
      bridge.current=null;
    };
  }, [audio]);
}
