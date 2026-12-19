"use client";
import {useEffect,useState,type RefObject} from "react";
import type {Song} from "@/lib/music";
import {call} from "@/lib/client";
import {listeningClock,sourceFor,upcoming} from "@/lib/playback";

export function useListening(audio:RefObject<HTMLAudioElement|null>,current:Song,queue:Song[],playing:boolean,loop:number,shuffle:boolean){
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
  useEffect(()=>{
    const el=audio.current;
    if(!el||!current.published||current.duration<30)return;
    let session=crypto.randomUUID() as string;
    try{
      session=sessionStorage.getItem("aura:session")||session;
      sessionStorage.setItem("aura:session",session);
    }catch{}
    const clock=listeningClock(),path="plays/"+current.id+"/";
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
  },[audio,current.id,current.published,current.duration]);
  const next=upcoming(queue,current.id,loop,shuffle);
  const src=next?url(next):"";
  useEffect(()=>{
    if(!playing || !src || (navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)return;
    const el=audio.current!;
    let warm:HTMLAudioElement|undefined;
    const prepare=()=>{
      if(warm||!Number.isFinite(el.duration)||el.duration-el.currentTime>12)return;
      warm=new Audio();warm.preload="auto";warm.src=src;warm.load();
    };
    prepare();el.addEventListener("timeupdate",prepare);
    return ()=>{el.removeEventListener("timeupdate",prepare);if(warm){warm.removeAttribute("src");warm.load()}};
  },[audio,playing,src]);
  return {economy,url,change};
}
