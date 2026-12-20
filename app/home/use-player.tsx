"use client";
import {useText} from "@/app/preferences";

import { useState, useRef, useEffect } from "react";
import { Play, Pause } from "lucide-react";
import { originals, type Song } from "@/lib/music";
import { type SoundControl } from "@/app/studio";
import { usePlayback } from "@/app/use-playback";
import { useListening } from "@/app/use-listening";

export function usePlayer(say:(message:string)=>void) {
  const t=useText();
  const [ready,setReady]=useState(false);
  const [current, now] = useState(originals[0]),
    [queue, lineup] = useState(originals),
    [playing, setPlaying] = useState(false),
    [total, length] = useState(current.duration),
    [volume, setVolume] = useState(0.8),
    [shuffled, shuffle] = useState(false),
    [loop, repeat] = useState(0),
    [loading, buffer] = useState(false);
  const studio = useRef<SoundControl>(null);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(()=>{
      if (audio.current) audio.current.volume = 0.8;
  },[]);
  const qualityMode=useListening(audio,current,queue,playing,loop,shuffled);
  function start() {
    const a = audio.current;
    if (!a) return;
    if (!a.src) a.src = qualityMode.url(current);
    window.auraMedia?.playbackMode();
    studio.current?.wake();
    a.play().catch((e) => {
      if (e.name !== "AbortError") {
        say(t("Không phát được bài này. Hãy thử lại hoặc chọn bài khác."));
        buffer(false);
      }
    });
  }
  function play(s: Song, list?: Song[], force = false) {
    const a = audio.current;
    if (!a) return;
    if (list?.length) lineup(list);
    setReady(true);
    if (current.id === s.id && a.src && !force) {
      if (a.paused) start();
      else a.pause();
      return;
    }
    now(s);
    length(s.duration);
    a.src = qualityMode.url(s);
    buffer(true);
    start();
  }
  usePlayback(audio,current,start,step=>jump(step,false,true),()=>studio.current?.wake());
  function jump(delta: number, ended = false, remote = false) {
    const a = audio.current;
    if (!a || !queue.length) return;
    if (!remote && !ended && delta < 0 && a.currentTime > 3) {
      a.currentTime = 0;
      return;
    }
    let i = queue.findIndex((s) => s.id === current.id);
    if (ended && loop === 2) {
      a.currentTime = 0;
      start();
      return;
    }
    if (ended && !shuffled && !loop && i === queue.length - 1) {
      a.currentTime = 0;
      setPlaying(false);
      return;
    }
    if (shuffled && queue.length > 1)
      i += 1 + Math.floor(Math.random() * (queue.length - 1));
    else i += delta;
    play(queue[(i + queue.length) % queue.length], undefined, true);
  }
  function sound(v: number) {
    if (audio.current) audio.current.volume = v;
    setVolume(v);
  }
  const playIcon = (s: Song) =>
    playing && current.id === s.id ? (
      <Pause fill="currentColor" />
    ) : (
      <Play fill="currentColor" />
    );
  return { current, now, queue, lineup, playing, setPlaying, total, length, volume, shuffled, shuffle, loop, repeat, loading, buffer, studio, audio, qualityMode, start, play, jump, sound, ready, setReady, playIcon };
}
export type Player = ReturnType<typeof usePlayer>;
