"use client";
import {useText} from "@/app/preferences";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { follow, lensShape, rebound, releaseFrames } from "./optics";
import { attachLight } from "./pointer-light";
import { tabSession } from "@/lib/routes";
import { bounceLevel, motionOff } from "./material";

export function GlassNav({ children, current, mobile = false }: {
  children: ReactNode;
  current: string;
  mobile?: boolean;
}) {
  const t=useText();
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
      session?: ReturnType<typeof tabSession>;
    };
    let drag: Drag | null = null;
    let marked: HTMLAnchorElement | undefined;

    // Measure only on resize or pointer-down. Animated frames never need a layout read.
    let stops: number[] = [];
    const measure = () => {
      if (!root.clientWidth) { stops = []; return; }
      const rail = root.getBoundingClientRect();
      const boxes = links.map(link => link.getBoundingClientRect());
      const inset = 1;
      stops = boxes.map(box => box.left - rail.left - root.clientLeft + inset);
      indicator.style.setProperty("--lens-y", boxes[0].top - rail.top - root.clientTop + inset + "px");
      indicator.style.setProperty("--lens-w", boxes[0].width - 2 * inset + "px");
      indicator.style.setProperty("--lens-h", boxes[0].height - 2 * inset + "px");
    };
    let slide = {x:0, speed:0}, tail = {...slide}, pressure = {...slide};
    let fresh = true, previous = 0;
    const paint = (now:number) => {
      frame = 0;
      const active = drag?.active ? drag : null;
      const selected = links.findIndex(link => link.hasAttribute("aria-current"));
      const target = active?.target ?? selected;
      const preview = active ? links[target] : undefined;
      if (marked !== preview) {
        marked?.removeAttribute("data-lens-target");
        marked = preview;
        if (marked) marked.dataset.lensTarget = "true";
      }
      if (target < 0 || stops.length<2) {
        root.dataset.lensVisible = "false";
        return;
      }

      const start = stops[0], last = stops.length-1;
      const gap = Math.max(1, (stops[last]-start)/last);
      const reduced = motionOff() || document.hidden;
      const pressed = drag && (active || selected===drag.origin) ? 1 : 0;
      const dt = previous ? Math.max(0,(now-previous)/1000) : 1/120;
      previous = now;
      if (fresh || reduced) {
        slide = tail = {x:target,speed:0};
        pressure = {x:0,speed:0};
        fresh = false;
      } else {
        const bounce = bounceLevel();
        pressure = rebound(pressure.x,pressure.speed,pressed,dt,bounce,34);
        if (active) {
          // Follow the finger with a short trailing edge. Release inherits
          // a bounded velocity, even when the last sample was a long swipe.
          const raw = active.origin + active.offset/gap;
          const edge = Math.max(0,Math.min(last,raw));
          const finger = edge + .13*Math.tanh((raw-edge)*4);
          tail = follow(tail.x,tail.speed,finger,43,dt);
          slide = {x:.83*finger+.17*tail.x, speed:Math.max(-7,Math.min(7,tail.speed))};
        } else {
          slide = rebound(slide.x,slide.speed,target,dt,bounce);
          tail = slide;
        }
      }
      const moving = !reduced && (
        Math.abs(slide.x-(active?tail.x:target))>.0004 || Math.abs(slide.speed)>.008 ||
        Math.abs(pressure.x-pressed)>.001 || Math.abs(pressure.speed)>.02
      );
      if (!moving) {
        if (!active) slide = tail = {x:target,speed:0};
        pressure = {x:reduced?0:pressed,speed:0};
        previous=0;
      }
      const shape = lensShape(slide.x,slide.speed,pressure.x,last);
      indicator.style.setProperty("--lens-x",(start+shape.x*gap).toFixed(2)+"px");
      indicator.style.setProperty("--lens-lift",shape.lift.toFixed(2)+"px");
      indicator.style.setProperty("--lens-stretch",shape.width.toFixed(4));
      indicator.style.setProperty("--lens-height",shape.height.toFixed(4));
      indicator.style.setProperty("--lens-shift",(shape.shine*39).toFixed(2)+"%");
      indicator.style.setProperty("--lens-energy",shape.energy.toFixed(3));
      if (moving) frame = requestAnimationFrame(paint);
      if (root.dataset.lensVisible!=="true") root.dataset.lensVisible = "true";
      if (!ready) ready = requestAnimationFrame(() => { root.dataset.lensReady = "true"; });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const cancel = () => {
      drag?.session?.finish(false);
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
      schedule();
    };
    const move = (e:PointerEvent) => {
      const g = drag;
      if (!g || e.pointerId !== g.pointer) return;
      const dx = e.clientX - g.x, dy = Math.abs(e.clientY - g.y);
      if (!g.active) {
        if (dy > 9 && dy > Math.abs(dx)) { cancel(); return; }
        if (Math.abs(dx) < 7 || Math.abs(dx) <= dy) return;
        g.active = true;
        g.session = tabSession();
        root.dataset.lensDrag = "true";
        try { root.setPointerCapture(e.pointerId); } catch {}
      }
      g.offset = dx;
      const center = e.clientX;
      // A 4px dead band keeps a resting finger near the boundary from
      // repeatedly changing pages. Do not wait for pointerup to render.
      const nearest = g.centers.reduce((best, pos, i) =>
        Math.abs(pos-center) < Math.abs(g.centers[best]-center) ? i : best, g.origin);
      if (Math.abs(g.centers[nearest]-center)+8 < Math.abs(g.centers[g.target]-center)) {
        g.target = nearest;
      }
      if (e.clientY>=g.rail.top-32 && e.clientY<=g.rail.bottom+32)
        g.session?.show(links[g.target].pathname);
      schedule();
    };
    const end = (e: PointerEvent) => {
      const g = drag;
      if (!g || g.pointer !== e.pointerId) return;
      if (e.type==="pointerup" && !motionOff()) {
        // A very short tap can finish between frames. Seed the release so
        // it still feels tactile, without waiting to process navigation.
        pressure = {x:Math.max(.62,pressure.x),speed:-1.5};
      }
      if (g.active && e.type === "pointerup") {
        move(e);
        suppressClick = true;
        g.session?.finish(e.clientY >= g.rail.top-32 && e.clientY <= g.rail.bottom+32);
        g.session = undefined;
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
    // Touch initially captures on the link (sometimes its SVG). Its loss
    // bubbles here when the rail takes over and must not cancel the drag.
    const lost = (e:PointerEvent) => {
      if (e.target===root && drag?.active && drag.pointer===e.pointerId) cancel();
    };
    root.addEventListener("lostpointercapture",lost);
    root.addEventListener("dragstart", stopNativeDrag);
    root.addEventListener("keydown", key);
    root.addEventListener("pointerdown", down);
    root.addEventListener("click", suppress, true);
    window.addEventListener("pointermove", move, {passive:true});
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange",cancel);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(ready);
      observer.disconnect();
      root.removeEventListener("lostpointercapture",lost);
      root.removeEventListener("dragstart", stopNativeDrag);
      root.removeEventListener("keydown", key);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("click", suppress, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange",cancel);
      update.current = () => {};
    };
  }, []);

  useLayoutEffect(() => { update.current(); }, [current]);

  return <nav ref={nav} className={mobile ? "mobileNav glassNav glass glass-surface pill" : "glassNav desktopGlass"} aria-label={mobile ? t("Điều hướng dưới") : t("Điều hướng chính")}>
    <span aria-hidden className="glassSelection" ref={beam}><span className="lensGlint" /></span>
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
    <span key={src} className="playbackGlint" />
  </div>;
}

const lensSelector = "button:not(:disabled), a[href]:not([data-glass-tab]), summary, [role=switch]";

/** Mutate only decorational transforms; no React re-render or blur updates on pointer move. */
export function LiquidInteractions() {
  useEffect(() => {

    const light=attachLight(motionOff);
    const releases = new Map<HTMLElement, Animation>();
    const springBack = (hit:HTMLElement) => {
      if (hit.matches(".songTitle,.sub,.cover,.thumb,[role=switch]") || !hit.animate || motionOff() || !hit.isConnected || hit.matches(":disabled")) return;
      // Use individual scale so hover transforms and keyboard focus stay intact.
      const animation = hit.animate(releaseFrames(bounceLevel()),{duration:390,easing:"ease-out"});
      releases.set(hit,animation);
      animation.onfinish=animation.oncancel=()=>{
        if (releases.get(hit)===animation) releases.delete(hit);
      };
    };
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
      releases.get(hit)?.cancel();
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
        ],{duration:410,easing:"cubic-bezier(.2,.65,.35,1)"});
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
      if (motionOff() || !e.isPrimary) return;
      if (captured && active && e.pointerId===captured) { setLight(e,active); return; }
      if (e.pointerType!=="mouse") return;
      const hit=locate(e.target);
      if (hit!==active) {
        clear();
        if (hit && !hit.matches(":disabled")) {active=hit;hit.dataset.glassHot="true";}
      }
      if (active) setLight(e,active);
    };
    const up = (e:PointerEvent) => {
      if (e.pointerId!==captured) return;
      const hit = active, box = hitBounds;
      clear();
      if (hit && box && e.clientX>=box.left && e.clientX<=box.right &&
          e.clientY>=box.top && e.clientY<=box.bottom) springBack(hit);
    };
    const stop = () => {
      clear();
      light.hide();
      for (const effect of releases.values()) effect.cancel();
      releases.clear();
    };
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { if (motionOff()) stop(); };
    const settings = new MutationObserver(sync);
    settings.observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
    preference.addEventListener("change",sync);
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
    document.addEventListener("pointerleave",stop);
    document.addEventListener("pointerdown",down,{passive:true});
    document.addEventListener("pointermove",move,{passive:true});
    window.addEventListener("pointerup",up);
    window.addEventListener("pointercancel",clear);
    window.addEventListener("blur",stop);
    window.addEventListener("scroll",scroll,{passive:true});
    return () => {
      stop(); light.dispose(); cancelAnimationFrame(scrollFrame);
      settings.disconnect();
      preference.removeEventListener("change",sync);
      document.removeEventListener("pointerleave",stop);
      document.removeEventListener("pointerdown",down);
      document.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",up);
      window.removeEventListener("pointercancel",clear);
      window.removeEventListener("blur",stop);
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
  const t=useText();
  const root = useRef<HTMLElement>(null);
  const start = useRef<{id:number; x:number; y:number} | null>(null);
  useEffect(() => {
    const host = root.current;
    const gleam = host?.querySelector<HTMLElement>(".featurePane");
    if (!host || !gleam) return;
    const enabled = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let pending = 0, x = 0, y = 0;
    let bounds: DOMRect | undefined;
    function shine(e: PointerEvent) {
      const touch = start.current;
      if (motionOff()) return;
      if (touch?.id === e.pointerId) {
        const dx = e.clientX - touch.x;
        if (Math.abs(dx) > Math.max(6, Math.abs(e.clientY-touch.y))) {
          const pull = Math.tanh(dx / 85);
          host!.dataset.pulling = "true";
          host!.style.setProperty("--parallax", (pull * 14).toFixed(1)+"px");
          gleam!.style.setProperty("--pane-x", (pull*6).toFixed(2)+"px");
          gleam!.style.setProperty("--pane-y", "-2px");
          gleam!.style.setProperty("--yaw", (pull*2.8).toFixed(2)+"deg");
          gleam!.style.setProperty("--drift", Math.round(9+53*pull)+"%");
        }
        return;
      }
      if (e.pointerType !== "mouse" || !enabled.matches) return;
      x = e.clientX;
      y = e.clientY;
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const box = bounds ??= host!.getBoundingClientRect();
        const offset = Math.max(0, Math.min(1, (x-box.left)/box.width));
        const vertical = Math.max(-.5, Math.min(.5, (y-box.top)/box.height-.5));
        host!.style.setProperty("--parallax", (-12*(offset-.5)).toFixed(2)+"px");
        gleam!.style.setProperty("--pane-x", (6*(offset-.5)).toFixed(2)+"px");
        gleam!.style.setProperty("--pane-y", (3*vertical-1.5).toFixed(2)+"px");
        gleam!.style.setProperty("--yaw", (4*(offset-.5)).toFixed(2)+"deg");
        gleam!.style.setProperty("--pitch", (-3.5*vertical).toFixed(2)+"deg");
        gleam!.style.setProperty("--drift", Math.round(103*offset-40)+"%");
      });
    }
    function reset() {
      if (!pending && !bounds && !host!.dataset.pulling) return;
      cancelAnimationFrame(pending);
      pending = 0;
      bounds = undefined;
      delete host!.dataset.pulling;
      host!.style.removeProperty("--parallax");
      for(const name of ["--drift","--pane-x","--pane-y","--pitch","--yaw"]) gleam!.style.removeProperty(name);
    }
    host.addEventListener("pointermove",shine,{passive:true});
    host.addEventListener("pointerleave",reset);
    window.addEventListener("scroll",reset,{passive:true});
    host.addEventListener("pointerup",reset);
    host.addEventListener("pointercancel",reset);
    window.addEventListener("resize",reset);
    return () => {
      host.removeEventListener("pointermove",shine);
      host.removeEventListener("pointerleave",reset);
      window.removeEventListener("scroll",reset);
      host.removeEventListener("pointerup",reset);
      host.removeEventListener("pointercancel",reset);
      window.removeEventListener("resize",reset);
      reset();
    };
  },[]);
  return <section className="spotlight" ref={root} aria-label={t("Bài hát tiêu điểm")}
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
