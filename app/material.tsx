"use client";
import {useText} from "@/app/preferences";

import { bindClarity, defaultClarity as defaults } from "./clarity";
import { useEffect, useLayoutEffect, useId, useRef, useState, type CSSProperties } from "react";
import { AudioLines, RotateCcw } from "lucide-react";
import { defaultBounce, releaseFrames, rimField } from "./optics";

const cache = new Map<string,string>();
const motionQuery = "(prefers-reduced-motion: reduce)";
const transparencyQuery = "(prefers-reduced-transparency: reduce), (forced-colors: active)";
let systemMotion:MediaQueryList | undefined;
export function motionOff() {
  systemMotion ??= matchMedia(motionQuery);
  return systemMotion.matches || document.documentElement.dataset.motion === "reduce";
}

export function bounceLevel() {
  const value = document.documentElement.style.getPropertyValue("--bounce-level");
  return value ? Number(value) : defaultBounce;
}

function mapUrl(width:number, height:number, radius:number, band:number) {
  const key = [width,height,radius,band].join("-");
  const found = cache.get(key);
  if (found) return found;
  const canvas = document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const field = ctx.createImageData(width,height);
  field.data.set(rimField(width,height,radius,band));
  ctx.putImageData(field,0,0);
  const url = canvas.toDataURL();
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(key,url);
  return url;
}

/** Only the edge of an existing, decorative image gets displaced. Text,
 * buttons, and the control's backdrop are unaffected by the SVG filter. */
export function GlassEdge({src, slide}: {src:string; slide?:number}) {
  const layer = useRef<HTMLSpanElement>(null);
  const id = "rim-" + useId().replace(/[^a-zA-Z0-9-]/g,"");
  const [map,setMap] = useState("");
  useEffect(() => {
    const edge = layer.current!;
    const panel = edge.parentElement!;
    const art = panel.parentElement!;
    const plain = matchMedia(transparencyQuery);
    let frame=0;
    function measure() {
      frame=0;
      if (plain.matches || !edge.clientWidth || !edge.clientHeight) {
        setMap("");
        return;
      }
      const w=edge.clientWidth, h=edge.clientHeight;
      const radius = Math.round(parseFloat(getComputedStyle(panel).borderTopLeftRadius)||16);
      const k=Math.min(1,520/w,300/h);
      const band=slide===undefined ? 7 : 12;
      edge.style.setProperty("--art-width",art.clientWidth+"px");
      edge.style.setProperty("--art-height",art.clientHeight+"px");
      edge.style.setProperty("--art-left",(-panel.offsetLeft-panel.clientLeft)+"px");
      edge.style.setProperty("--art-top",(-panel.offsetTop-panel.clientTop)+"px");
      try {
        setMap(mapUrl(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)),
          Math.max(1,Math.round(radius*k)),Math.max(1,Math.round(band*k))));
      } catch { setMap(""); }
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(measure);
    }
    const ro = new ResizeObserver(schedule);
    ro.observe(panel);
    ro.observe(art);
    plain.addEventListener("change",schedule);
    schedule();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      plain.removeEventListener("change",schedule);
    };
  },[slide]);
  return <span className="glassEdge" aria-hidden="true" ref={layer} data-slide={slide}>
    {map && <>
      <svg width="0" height="0" focusable="false" className="edgeDef">
        <defs>
          <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="bevel" />
            <feDisplacementMap in="SourceGraphic" in2="bevel" scale={slide===undefined ? 24 : 46}
              xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feColorMatrix in="bevel" type="matrix" result="rim"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" />
            <feComposite in="bent" in2="rim" operator="in" />
          </filter>
        </defs>
      </svg>
      <span className="edgeImage" style={{filter:"url(#"+id+")"}}>
        <img key={src} src={src} alt="" decoding="async" draggable="false"/>
      </span>
    </>}
  </span>;
}

// Map the center and scale of the full artwork onto the mini player, even
// when the dialog is bottom-aligned or the viewport has changed size.
export function playerOrigin(dialog: HTMLDialogElement) {
  if (motionOff() || !dialog.animate) return null;
  const mini = document.querySelector(".player .miniCover")?.getBoundingClientRect();
  const art = dialog.querySelector(".bigArt")?.getBoundingClientRect();
  if (!mini?.width || !art?.width) return null;
  const box = dialog.getBoundingClientRect();
  const scale = Math.min(1, mini.width / art.width);
  const cx = box.left + box.width/2, cy = box.top + box.height/2;
  const dx = mini.left+mini.width/2 - cx - scale*(art.left+art.width/2-cx);
  const dy = mini.top+mini.height/2 - cy - scale*(art.top+art.height/2-cy);
  return `translate3d(${dx}px,${dy}px,0) scale(${scale})`;
}

export function MaterialSettings({src,title}:{src:string;title:string}) {
  const t=useText();
  const [level, setLevel] = useState(() =>
    Math.round(1000 * Number(document.documentElement.style.getPropertyValue("--clarity") || defaults/100))/10);
  const slider=useRef<HTMLInputElement>(null);
  const percent=useRef<HTMLElement>(null);
  const [bounce,setBounce] = useState(() => Math.round(100*bounceLevel()));
  const sample = useRef<HTMLDivElement>(null);
  const preview = useRef<Animation|null>(null);
  const [still, setStill] = useState(() => document.documentElement.dataset.motion === "reduce");
  const [system,setSystem] = useState(() => ({
    still:matchMedia(motionQuery).matches, flat:matchMedia(transparencyQuery).matches
  }));
  useEffect(() => {
    const motion=matchMedia(motionQuery), flat=matchMedia(transparencyQuery);
    const sync=()=>setSystem({still:motion.matches,flat:flat.matches});
    motion.addEventListener("change",sync);
    flat.addEventListener("change",sync);
    return () => {
      motion.removeEventListener("change",sync);
      flat.removeEventListener("change",sync);
    };
  },[]);
  useEffect(()=>{
    if(system.still || still) preview.current?.cancel();
    return ()=>preview.current?.cancel();
  },[system.still,still]);
  useLayoutEffect(()=>{
    if(system.flat||!slider.current||!percent.current)return;
    const surfaces=Array.from(document.querySelectorAll<HTMLElement>(
      "header:has(.topBar), .glass.glass-surface, .optic"
    ));
    return bindClarity(slider.current,percent.current,surfaces,level,v=>change(v,still));
  },[level,still,system.flat,bounce]);
  function change(value:number, reduced:boolean, amount=bounce) {
    setLevel(value); setStill(reduced); setBounce(amount);
    const root=document.documentElement;
    if(value!==level)root.style.setProperty("--clarity",String(value/100));
    if(amount!==bounce)root.style.setProperty("--bounce-level",String(amount/100));
    if(reduced!==still)root.dataset.motion = reduced ? "reduce" : "normal";
    if (amount!==bounce && sample.current?.animate && !motionOff()) {
      preview.current?.cancel();
      preview.current=sample.current.animate(releaseFrames(amount/100),{duration:410,easing:"ease-out"});
    }
    try { localStorage.setItem("aura:material",JSON.stringify([value,reduced,amount])); } catch {}
  }
  return <>
    <div className="glassSample">
      <img src={src} alt="" />
      <div className="samplePlate optic" ref={sample}>
        <GlassEdge src={src}/>
        <AudioLines aria-hidden="true"/><b>{title}</b>
      </div>
    </div>
    <label className="clarityControl">
      <span className="between">{t("Độ trong của kính")} <strong ref={percent}>{system.flat ? t("Theo thiết bị") : level+"%"}</strong></span>
      <input ref={slider} className="glassRange" type="range" min="0" max="100" step="0.1" key={system.flat?"flat":"clear"}
        defaultValue={system.flat?0:level} aria-valuetext={system.flat?undefined:level+"%"}
        aria-label={t("Độ trong của kính")} disabled={system.flat}
        style={{"--pos":(system.flat ? 0 : level)+"%"} as CSSProperties}
        />
    </label>
    <div className="glassLimits">
      <button type="button" disabled={system.flat} onClick={()=>change(0,still)}>{t("Kính mờ")}</button>
      <button type="button" disabled={system.flat} onClick={()=>change(100,still)}>{t("Siêu kính lỏng")}</button>
    </div>
    <label className="clarityControl">
      <span className="between">{t("Độ nảy")} <strong>{system.still || still ? t("Đã tắt") : bounce+"%"}</strong></span>
      <input type="range" min="0" max="100" step="1" value={bounce}
        aria-label={t("Độ nảy")} aria-valuetext={bounce+"%"} disabled={system.still || still}
        style={{"--pos":bounce+"%"} as CSSProperties}
        onChange={e=>change(level,still,Number(e.target.value))}/>
    </label>
    <label className="motionChoice">
      <span>{t("Giảm chuyển động")}{system.still && <small>{t("Đang bật trên thiết bị")}</small>}</span>
      <input type="checkbox" role="switch" checked={system.still || still} disabled={system.still}
        onChange={e=>change(level,e.target.checked)} />
    </label>
    <button className="btn soft resetMaterial" onClick={()=>change(defaults,false,Math.round(100*defaultBounce))}><RotateCcw/>{t("Khôi phục mặc định")}</button>
  </>;
}
