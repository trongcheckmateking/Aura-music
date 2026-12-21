"use client";

import {useEffect,useRef,useState} from "react";
import {call} from "@/lib/client";
import {localPicks,looksLikeLink,parseSourceLink,picks,type Source,type OnlineItem,type Support} from "@/lib/sources";

type Answer={status:"loading"|"ready"|"limited"|"failed";items:OnlineItem[]};
export function useSources(){
  const [source,setSource]=useState<Source>("aura");
  const [draft,setDraft]=useState("");
  const [enabled,configure]=useState<Support>();
  const [answer,show]=useState<Answer>();
  const [selected,select]=useState<OnlineItem>();
  const active=useRef<AbortController|null>(null);
  const online=source!=="aura";
  const term=draft.trim();
  const link=parseSourceLink(term);
  const invalid=looksLikeLink(term)&&!link;
  const available=online&&enabled?.[source];
  useEffect(()=>{
    if(!online)return;
    configure(undefined);
    const ctl=new AbortController();
    call<Support>("sources","GET",undefined,ctl.signal)
      .then(s=>{if(!ctl.signal.aborted)configure(s)})
      .catch(()=>{if(!ctl.signal.aborted)configure({youtube:false,jamendo:false})});
    return ()=>ctl.abort();
  },[online]);
  useEffect(()=>()=>active.current?.abort(),[]);
  function input(value:string){
    active.current?.abort();
    active.current=null;
    show(undefined);
    select(undefined);
    setDraft(value);
    const match=parseSourceLink(value);
    if(match)setSource(match.provider);
  }
  function change(next:Source,query=""){
    const text=source==="aura"?query:draft;
    input(next==="aura"||looksLikeLink(text)?"":text);
    setSource(next);
  }
  function reset(){
    input("");
    setSource("aura");
    configure(undefined);
  }
  function submit(){
    if(source==="aura"||invalid||!navigator.onLine)return;
    if(link){select(items[0]);return}
    if(!available || active.current || term.length<2 || term.length>120)return;
    const ctl=new AbortController();
    active.current=ctl;
    show({status:"loading",items:[]});
    call<{items:OnlineItem[]}>("sources/"+source,"POST",{q:term},ctl.signal)
      .then(r=>{if(!ctl.signal.aborted)show({status:"ready",items:r.items})})
      .catch(e=>{
        if(ctl.signal.aborted)return;
        if(e.status===503)configure(old=>old?{...old,[source]:false}:old);
        show({status:e.status===429?"limited":"failed",items:[]});
      })
      .finally(()=>{if(active.current===ctl)active.current=null});
  }
  const items=!online||invalid?[]:link?[picks[source].find(s=>s.id===link.id&&s.kind===link.kind)??link]:
    answer?.status==="ready"?answer.items:localPicks(source,term);
  return {source,online,term,draft,link,invalid,available,items,answer,selected,select,input,change,reset,submit};
}
