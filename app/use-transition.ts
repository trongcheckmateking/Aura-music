"use client";
import {useEffect,useRef,useState,type RefObject} from "react";
import {fadeSeconds,gains,overlap,sleepDeadline} from "@/lib/transitions";

type Deck = RefObject<HTMLAudioElement|null>;

export function useTransition(audio:Deck, standby:Deck, src:string, playing:boolean, volume:number) {
  const [fade,setFade]=useState(0);
  const [sleep,setSleep]=useState(0);
  const master=useRef(volume);
  const requested=useRef(0);
  const retime=useRef<null|(()=>void)>(null);
  const promote=useRef<null|(()=>boolean)>(null);
  const adjust=useRef<null|(()=>void)>(null);
  useEffect(()=>{
    try{setFade(fadeSeconds(Number(localStorage.getItem("aura:fade"))))}catch{}
  },[]);
  useEffect(()=>{
    requested.current=fade;
    retime.current?.();
  },[fade]);
  function changeFade(seconds:number) {
    setFade(fadeSeconds(seconds));
    try{localStorage.setItem("aura:fade",String(fadeSeconds(seconds)))}catch{}
  }
  function timer(minutes:number){setSleep(sleepDeadline(minutes,Date.now()))}
  useEffect(()=>{
    if(sleep<=0)return;
    const stop=()=>{
      if(Date.now()<sleep)return;
      audio.current?.pause();
      standby.current?.pause();
      setSleep(0);
    };
    const id=setTimeout(stop,Math.max(0,sleep-Date.now()));
    // Browsers can throttle timers while locked.
    document.addEventListener("visibilitychange",stop);
    audio.current?.addEventListener("timeupdate",stop);
    const el=audio.current;
    return ()=>{
      clearTimeout(id);
      document.removeEventListener("visibilitychange",stop);
      el?.removeEventListener("timeupdate",stop);
    };
  },[sleep,audio,standby]);
  useEffect(()=>{
    master.current=volume;
    if(adjust.current)adjust.current();
    else if(audio.current)audio.current.volume=volume;
  },[volume,audio]);
  useEffect(()=>{
    const a=audio.current,b=standby.current;
    const saveData=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
    if(!playing||!a||!b||!src||saveData||sleep===-1)return;
    const ctl=new AbortController();
    const options={signal:ctl.signal};
    let loaded=false,started=false,mixing=false,failed=false,handedOff=false;
    let startTime=0,span=0,frame=0;
    const blend=()=>{
      if(!mixing)return;
      const [outgoing,incoming]=gains(a.currentTime-startTime,span,master.current);
      a.volume=outgoing;
      b.volume=incoming;
    }
    const update=()=>{
      if(!mixing)return;
      blend();
      frame=requestAnimationFrame(update);
    };
    const cancel=()=>{
      if(handedOff)return;
      cancelAnimationFrame(frame);
      mixing=false;
      adjust.current=null;
      a.volume=master.current;
      if(started){
        started=false;
        b.pause();
        if(!b.error && b.readyState)b.currentTime=0;
      }
    };
    const abort=()=>{failed=true;cancel()};
    const prepare=()=>{
      if(failed||a.paused||a.seeking||a.ended||!Number.isFinite(a.duration))return;
      const fade=requested.current;
      const left=a.duration-a.currentTime;
      if(left>Math.max(12,fade+4))return;
      if(!loaded){
        loaded=true;
        b.preload="auto";
        b.src=src;
        b.load();
      }
      if(mixing){blend();return}
      if(started||!fade||b.readyState<2||left<0.25||left>overlap(fade,a.duration,b.duration))return;
      try{
        b.volume=0;
        // Some mobile browsers only support system volume.
        if(b.volume!==0){failed=true;return}
        started=true;
        void b.play().catch(error=>{
          if(!ctl.signal.aborted && error.name!=="AbortError")abort();
        });
      }catch{abort()}
    };
    // Moving the slider must not download the same next track repeatedly.
    retime.current=()=>{
      if(!requested.current)cancel();
      else prepare();
    };
    b.addEventListener("playing",()=>{
      if(!started||mixing||a.paused||a.seeking||a.ended)return;
      startTime=a.currentTime;
      span=a.duration-startTime;
      mixing=true;
      adjust.current=blend;
      update();
    },options);
    b.addEventListener("error",abort,options);
    b.addEventListener("waiting",()=>{if(mixing)abort()},options);
    b.addEventListener("pause",()=>{if(started && b.paused)abort()},options);
    b.addEventListener("ended",abort,options);
    b.addEventListener("canplay",prepare,options);
    a.addEventListener("timeupdate",prepare,options);
    a.addEventListener("seeking",cancel,options);
    a.addEventListener("waiting",cancel,options);
    a.addEventListener("emptied",cancel,options);
    a.addEventListener("pause",()=>{if(!a.ended)cancel()},options);
    a.addEventListener("error",abort,options);
    promote.current=()=>{
      if(!mixing||!a.ended||b.paused||b.ended||b.error)return false;
      handedOff=true;
      mixing=false;
      cancelAnimationFrame(frame);
      b.volume=master.current;
      return true;
    };
    prepare();
    return ()=>{
      ctl.abort();
      promote.current=null;
      retime.current=null;
      adjust.current=null;
      cancel();
      // Leave the promoted element playing at its exact position.
      const release=handedOff?a:b;
      if(loaded){
        release.pause();
        release.removeAttribute("src");
        release.load();
      }
    };
  },[audio,standby,playing,src,sleep===-1]);
  return {fade,changeFade,timer,sleep,promote};
}
