"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { follow } from "./optics";
import { motionOff } from "./material";

export function GlassNav({ children, current, mobile = false }: {
  children: ReactNode;
  current: string;
  mobile?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const beam = useRef<HTMLSpanElement>(null);
  const update = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    const root = nav.current, indicator = beam.current;
    if (!root || !indicator) return;
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>("[data-glass-tab]"));

    let frame = 0, ready = 0;
    let suppressClick = false;
    type Drag = {
      pointer: number; x: number; y: number; origin: number; offset: number;
      active: boolean; target: number; rail: DOMRect; centers: number[];
    };
    let drag: Drag | null = null;
    let marked: HTMLAnchorElement | undefined;

    // Measure only on resize or pointer-down. During a drag only a transform moves.
    let stops: number[] = [];
    const measure = () => {
      if (!root.clientWidth) return;
      const rail = root.getBoundingClientRect();
      const boxes = links.map(link => link.getBoundingClientRect());
      const inset = 1;
      stops = boxes.map(box => box.left - rail.left - root.clientLeft + inset);
      indicator.style.setProperty("--lens-y", boxes[0].top - rail.top - root.clientTop + inset + "px");
      indicator.style.setProperty("--lens-w", boxes[0].width - 2 * inset + "px");
      indicator.style.setProperty("--lens-h", boxes[0].height - 2 * inset + "px");
    };
    let lead = 0, trail = 0, vLead = 0, vTrail = 0, previous = 0;
    let fresh = true;
    const paint = (now:number) => {
      frame = 0;
      const active = drag?.active ? drag : null;
      const target = active?.target ?? links.findIndex(link => link.hasAttribute("aria-current"));
      if (target < 0 || !stops.length) {
        root.dataset.lensVisible = "false";
        return;
      }
      const preview = active ? links[target] : undefined;
      if (marked !== preview) {
        marked?.removeAttribute("data-lens-target");
        marked = preview;
        if (marked) marked.dataset.lensTarget = "true";
      }
      const start = stops[0], end = stops[stops.length-1];
      const reduced = motionOff();
      const goal = active && !reduced
        ? Math.max(start, Math.min(end, stops[active.origin] + active.offset))
        : stops[target];
      const dt = previous ? Math.min(.09, Math.max(.001, (now-previous)/1000)) : 1/120;
      previous = now;
      const gap = Math.max(1,stops[1]-start);
      if (fresh || reduced || document.hidden) {
        lead = trail = goal;
        vLead = vTrail = 0;
        fresh = false;
      } else {
        // The front of the capsule accelerates first. The back follows and
        // catches it on release. A finger controls the front directly.
        const front = active ? {x:goal, speed:0} : follow(lead,vLead,goal,27,dt);
        const back = follow(trail,vTrail,goal,active ? 32 : 18,dt);
        lead = front.x; vLead = front.speed;
        trail = back.x; vTrail = back.speed;
      }
      const moving = Math.abs(lead-goal)+Math.abs(trail-goal)>.09 ||
        Math.abs(vLead)+Math.abs(vTrail)>1;
      if (!moving) { lead=trail=goal; vLead=vTrail=0; previous=0; }
      const lag = (lead-trail)/gap;
      const x = lead*.55 + trail*.45;
      const stretch = Math.min(.31,Math.abs(lag)*.96,Math.max(0,2*Math.min(x-start,end-x)/gap));
      indicator.style.setProperty("--lens-x",x.toFixed(2)+"px");
      indicator.style.setProperty("--lens-stretch",(1+stretch).toFixed(3));
      indicator.style.setProperty("--lens-height",(1-stretch*.32+(active && !reduced ? .044 : 0)).toFixed(3));
      indicator.style.setProperty("--lens-shine-x",Math.round(50+34*Math.tanh(lag*5))+"%");
      if (moving) frame = requestAnimationFrame(paint);
      root.dataset.lensVisible = "true";
      if (!ready) ready = requestAnimationFrame(() => { root.dataset.lensReady = "true"; });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const cancel = () => {
      drag = null;
      root.removeAttribute("data-lens-drag");
      schedule();
    };
    const resize = () => {
      if (drag) cancel();
      measure();
      fresh = true;
      schedule();
    };
    update.current = schedule;
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    links.forEach(link => observer.observe(link));
    resize();

    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      suppressClick = false;
      const origin = links.findIndex(link => link.contains(e.target as Node));
      if (origin < 0) return;
      const rail = root.getBoundingClientRect();
      drag = {
        pointer:e.pointerId, x:e.clientX, y:e.clientY, origin, offset:0,
        active:false, target:origin, rail,
        centers:links.map(link => {
          const box = link.getBoundingClientRect();
          return box.left + box.width/2;
        })
      };
    };
    const move = (e:PointerEvent) => {
      const g = drag;
      if (!g || e.pointerId !== g.pointer) return;
      const dx = e.clientX - g.x, dy = Math.abs(e.clientY - g.y);
      if (!g.active) {
        if (dy > 9 && dy > Math.abs(dx)) { cancel(); return; }
        if (Math.abs(dx) < 7 || Math.abs(dx) <= dy) return;
        g.active = true;
        root.dataset.lensDrag = "true";
        try { root.setPointerCapture(e.pointerId); } catch {}
      }
      g.offset = dx;
      const center = g.centers[g.origin] + dx;
      g.target = g.centers.reduce((best, pos, i) =>
        Math.abs(pos-center) < Math.abs(g.centers[best]-center) ? i : best, g.origin);
      schedule();
    };
    const end = (e: PointerEvent) => {
      const g = drag;
      if (!g || g.pointer !== e.pointerId) return;
      if (g.active && e.type === "pointerup") {
        move(e);
        suppressClick = true;
        if (e.clientY >= g.rail.top-32 && e.clientY <= g.rail.bottom+32) links[g.target].click();
      }
      cancel();
    };
    // Ignore just the native click synthesized after a drag. A new press resets it.
    const suppress = (e: MouseEvent) => {
      if (!suppressClick || !e.isTrusted || !e.detail) return;
      suppressClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const key = (e:KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const i = links.indexOf(e.target as HTMLAnchorElement);
      if (i < 0 || !["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
      e.preventDefault();
      const index = e.key === "Home" ? 0 : e.key === "End" ? links.length-1 :
        (i + (e.key === "ArrowRight" ? 1 : -1) + links.length) % links.length;
      links[index].focus({preventScroll:true});
      links[index].click();
    };
    const stopNativeDrag = (e:DragEvent) => e.preventDefault();
    root.addEventListener("dragstart", stopNativeDrag);
    root.addEventListener("keydown", key);
    root.addEventListener("pointerdown", down);
    root.addEventListener("click", suppress, true);
    window.addEventListener("pointermove", move, {passive:true});
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", cancel);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(ready);
      observer.disconnect();
      root.removeEventListener("dragstart", stopNativeDrag);
      root.removeEventListener("keydown", key);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("click", suppress, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", cancel);
      update.current = () => {};
    };
  }, []);

  useLayoutEffect(() => { update.current(); }, [current]);

  return <nav ref={nav} className={mobile ? "mobileNav glassNav glass glass-surface pill" : "glassNav desktopGlass"} aria-label={mobile ? "Điều hướng dưới" : "Điều hướng chính"}>
    <span aria-hidden className="glassSelection" ref={beam} />
    {children}
  </nav>;
}

/** Optical effect is limited to artwork AURA already renders, never to arbitrary page pixels. */
export function CoverLens({ src }: { src: string }) {
  return <div className="coverLens" aria-hidden="true">
    <svg className="coverLensDefs" width="0" height="0" focusable="false">
      <defs>
        <filter id="aura-cover-lens" x="-12%" y="-30%" width="124%" height="160%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".014 .037" numOctaves="1" seed="26" result="wave" />
          <feDisplacementMap in="SourceGraphic" in2="wave" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
    <img src={src} alt="" decoding="async" draggable={false} />
  </div>;
}

const lensSelector = ".slidePreview, .caption .icon, .songRow .icon, .filmstrip .icon, .personalActions button, .player button, .actions button, .actions a, .heroActions button, .dialogInner button";

/** Mutate only decorational transforms; no React re-render or blur updates on pointer move. */
export function LiquidInteractions() {
  useEffect(() => {

    let active: HTMLElement | null = null;
    let captured = 0;
    let frame = 0, scrollFrame = 0;
    let nextX = 50, nextY = 50;
    let hitBounds: DOMRect | null = null;
    const locate = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLElement>(lensSelector) : null;
    const clear = () => {
      cancelAnimationFrame(frame);
      if (active) {
        delete active.dataset.glassHot;
        delete active.dataset.glassPressed;
      }
      active = null;
      hitBounds = null;
      captured = 0;
    };
    const setLight = (event: PointerEvent, hit: HTMLElement) => {
      const r = hitBounds ?? (hitBounds = hit.getBoundingClientRect());
      if (!r.width || !r.height) return;
      nextX=Math.max(0,Math.min(100,(event.clientX-r.left)/r.width*100));
      nextY=Math.max(0,Math.min(100,(event.clientY-r.top)/r.height*100));
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(() => {
        if (active!==hit) return;
        hit.style.setProperty("--touch-x",nextX.toFixed(1)+"%");
        hit.style.setProperty("--touch-y",nextY.toFixed(1)+"%");
      });
    };
    const down = (e:PointerEvent) => {
      const hit = locate(e.target);
      if (!hit || hit.matches(":disabled") || !e.isPrimary || e.button!==0 || motionOff()) return;
      // Local pulse expands from the contact point. No moving blur, no timer.
      if (hit.matches(".btn, .icon, .slidePreview, .miniCover, .eqTrigger, .quality")) {
        const box=hit.getBoundingClientRect();
        const glow=document.createElement("span");
        glow.setAttribute("aria-hidden","true");
        glow.className="pressLight";
        glow.style.setProperty("--press-x", e.clientX-box.left+"px");
        glow.style.setProperty("--press-y", e.clientY-box.top+"px");
        const wave=document.createElement("span");
        glow.appendChild(wave);
        hit.appendChild(glow);
        const pulse=wave.animate([
          {transform:"scale(.06)",opacity:.97},
          {transform:"scale(.65)",opacity:.56,offset:.38},
          {transform:"scale(1)",opacity:0}
        ],{duration:490,easing:"cubic-bezier(.2,.65,.35,1)"});
        pulse.oncancel=pulse.onfinish=() => glow.remove();
      }
      if (active!==hit) clear();
      active=hit;
      captured=e.pointerId;
      hit.dataset.glassPressed="true";
      hit.dataset.glassHot="true";
      setLight(e,hit);
    };
    const move = (e:PointerEvent) => {
      if (motionOff()) return;
      if (captured && active && e.pointerId===captured) { setLight(e,active); return; }
      if (e.pointerType!=="mouse") return;
      const hit=locate(e.target);
      if (hit!==active) {
        clear();
        if (hit && !hit.matches(":disabled")) {active=hit;hit.dataset.glassHot="true";}
      }
      if (active) setLight(e,active);
    };
    const up = () => clear();
    const header = document.querySelector("header");
    const scroll = () => {
      hitBounds = null;
      if (scrollFrame) return;
      scrollFrame=requestAnimationFrame(() => {
        scrollFrame=0;
        const player=document.querySelector<HTMLElement>(".player");
        if (!player) return;
        const mode=window.scrollY>20 ? "true" : "false";
        if (player.dataset.overContent!==mode) {
          player.dataset.overContent=mode;
          if (header) header.dataset.overContent=mode;
        }
      });
    };
    scroll();
    document.addEventListener("pointerdown",down,{passive:true});
    document.addEventListener("pointermove",move,{passive:true});
    window.addEventListener("pointerup",up);
    window.addEventListener("pointercancel",up);
    window.addEventListener("blur",up);
    window.addEventListener("scroll",scroll,{passive:true});
    return () => {
      clear(); cancelAnimationFrame(scrollFrame);
      document.removeEventListener("pointerdown",down);
      document.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",up);
      window.removeEventListener("pointercancel",up);
      window.removeEventListener("blur",up);
      window.removeEventListener("scroll",scroll);
    };
  },[]);
  return null;
}

/** The highlight follows the pointer independently of the audio/UI render cycle.
 * Swipes start on the artwork or label. All buttons keep their native gestures. */
export function Spotlight({children, previous, next}: {
  children: ReactNode;
  previous: () => void;
  next: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const start = useRef<{id:number; x:number; y:number} | null>(null);
  useEffect(() => {
    const host = root.current;
    const gleam = host?.querySelector<HTMLElement>(".featurePane");
    if (!host || !gleam) return;
    const enabled = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let pending = 0, x = 0;
    let bounds: DOMRect | undefined;
    function shine(e: PointerEvent) {
      const touch = start.current;
      if (motionOff()) return;
      if (touch?.id === e.pointerId) {
        const dx = e.clientX - touch.x;
        if (Math.abs(dx) > Math.max(6, Math.abs(e.clientY-touch.y))) {
          const pull = Math.tanh(dx / 85);
          host!.dataset.pulling = "true";
          host!.style.setProperty("--parallax", (pull * 11).toFixed(1)+"px");
          gleam!.style.setProperty("--drift", Math.round(9+38*pull)+"%");
        }
        return;
      }
      if (e.pointerType !== "mouse" || !enabled.matches) return;
      x = e.clientX;
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const box = bounds ??= host!.getBoundingClientRect();
        const offset = Math.max(0, Math.min(1, (x-box.left)/box.width));
        host!.style.setProperty("--parallax", (10*(offset-.5)).toFixed(2)+"px");
        gleam!.style.setProperty("--drift", Math.round(80*offset-30)+"%");
      });
    }
    function reset() {
      cancelAnimationFrame(pending);
      pending = 0;
      bounds = undefined;
      delete host!.dataset.pulling;
      host!.style.removeProperty("--parallax");
      gleam!.style.removeProperty("--drift");
    }
    host.addEventListener("pointermove",shine,{passive:true});
    host.addEventListener("pointerleave",reset);
    host.addEventListener("pointerup",reset);
    host.addEventListener("pointercancel",reset);
    window.addEventListener("resize",reset);
    return () => {
      host.removeEventListener("pointermove",shine);
      host.removeEventListener("pointerleave",reset);
      host.removeEventListener("pointerup",reset);
      host.removeEventListener("pointercancel",reset);
      window.removeEventListener("resize",reset);
      reset();
    };
  },[]);
  return <section className="spotlight" ref={root} aria-label="Bài hát tiêu điểm"
    onPointerDown={e => {
      start.current = null;
      if (!e.isPrimary || e.pointerType!=="touch" || (e.target as Element).closest("button,a")) return;
      start.current = {id:e.pointerId, x:e.clientX, y:e.clientY};
    }}
    onPointerCancel={() => { start.current = null; }}
    onPointerUp={e => {
      const origin = start.current;
      start.current = null;
      if (!origin || origin.id!==e.pointerId) return;
      const dx=e.clientX-origin.x, dy=e.clientY-origin.y;
      if (Math.abs(dx)>Math.max(44,Math.abs(dy)*1.6)) (dx<0 ? next : previous)();
    }}>
    {children}
  </section>;
}
