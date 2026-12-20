"use client";

import {createContext,useContext,useLayoutEffect,useMemo,useState,type ReactNode} from "react";
import {defaultLook,palette,parseLook,preferenceKey,type Appearance} from "@/lib/appearance";
import {translator} from "@/lib/messages";

function apply(look:Appearance){
  const root=document.documentElement;
  root.lang=look.language;
  root.dataset.font=look.font;
  const {ink,pale,deep}=palette(look.color);
  root.style.setProperty("--chosen",look.color);
  root.style.setProperty("--chosen-ink",ink);
  root.style.setProperty("--chosen-pale",pale);
  root.style.setProperty("--chosen-deep",deep);
  if(look.color===defaultLook.color)delete root.dataset.palette;
  else root.dataset.palette="custom";
}
const TextContext=createContext(translator('vi'));
const Context=createContext({
  look:defaultLook, update:(_patch:Partial<Appearance>)=>{}, t:translator("vi")
});
export function Preferences({children}:{children:ReactNode}){
  const [look,setLook]=useState(defaultLook);
  useLayoutEffect(()=>{
    try{setLook(parseLook(localStorage.getItem(preferenceKey)))}catch{}
    const sync=(e:StorageEvent)=>{
      if(e.key===preferenceKey||e.key===null)setLook(parseLook(e.newValue));
    };
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[]);
  useLayoutEffect(()=>apply(look),[look]);
  const t=useMemo(()=>translator(look.language),[look.language]);
  const update=(patch:Partial<Appearance>)=>{
    const next={...look,...patch};
    setLook(next);
    try{localStorage.setItem(preferenceKey,JSON.stringify(next))}catch{}
  };
  return <Context.Provider value={{look,update,t}}>
    <TextContext.Provider value={t}>{children}</TextContext.Provider>
  </Context.Provider>;
}
export const useLook=()=>useContext(Context);
export const useText=()=>useContext(TextContext);
