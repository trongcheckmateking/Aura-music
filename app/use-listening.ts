"use client";
import {useEffect,useState,type RefObject} from "react";
import type {Song} from "@/lib/music";
import {call} from "@/lib/client";
import {listeningClock,sourceFor} from "@/lib/playback";

export function useListening(audio:RefObject<HTMLAudioElement|null>,current:Song){
  const [economy,setEconomy]=useState(false);
  useEffect(()=>{try{setEconomy(localStorage.getItem("aura:quality")==="opus")}catch{}},[]);
  const url=(s:Song,choice=economy)=>sourceFor(s,choice,!!audio.current?.canPlayType('audio/ogg; codecs="opus"'));
  function change(choice:boolean){
    setEconomy(choice);
    try{localStorage.setItem("aura:quality",choice?"opus":"original")}catch{}
    const el=audio.current;
    if(!el || !el.getAttribute("src") || el.getAttribute("src")===url(current,choice))return;
    const time=el.currentTime,paused=el.paused;
    el.src=url(current,choice);el.currentTime=time;
    if(!paused)void el.play().catch(()=>{});
  }
  return {economy,url,change};
}

// One clock per element so a song keeps the time heard during a crossfade.
export function useCount(audio:RefObject<HTMLAudioElement|null>,song?:Song){
  const track=song?.published && song.duration>=30 ? song.id : "";
  useEffect(()=>{
    const el=audio.current;
    if(!el||!track)return;
    let session=crypto.randomUUID() as string;
    try{
      session=sessionStorage.getItem("aura:session")||session;
      sessionStorage.setItem("aura:session",session);
    }catch{}
    const clock=listeningClock(),path="plays/"+track+"/";
    let started=false,done=false,sending=false;
    const reset=()=>clock(el.currentTime,performance.now(),true);
    const start=()=>{
      reset();
      if(started)return;
      started=true;
      void call(path+"start","POST",{session}).catch(()=>{started=false});
    };
    const tick=()=>{
      if(el.paused || el.seeking || done)return;
      if(!started){start();return}
      const seconds=clock(el.currentTime,performance.now());
      if(seconds>=30 && !sending){
        sending=true;
        void call(path+"count","POST",{seconds,session}).then(r=>{
          // A network-delayed start may need a short grace period.
          done=r.counted || seconds>=35;
        }).catch(()=>{}).finally(()=>{setTimeout(()=>{sending=false},1200)});
      }
    };
    const ctl=new AbortController(),options={signal:ctl.signal};
    el.addEventListener("playing",start,options);
    el.addEventListener("seeking",reset,options);
    el.addEventListener("seeked",reset,options);
    el.addEventListener("timeupdate",tick,options);
    if(!el.paused)start();
    return ()=>ctl.abort();
  },[audio,track]);
}
