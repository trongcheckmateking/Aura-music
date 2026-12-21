// Distances are in CSS pixels, independent of event rate. Track the furthest
// position in the current direction, ignoring small reversals and rubber-band.
export type BarState = {hidden:boolean; anchor:number};
export function nextBars(previous:BarState, offset:number, limit:number, headerHeight:number, pinned:boolean):BarState {
  const y=Math.min(Math.max(0,limit),Math.max(0,offset));
  if(pinned || y<=4 || limit<headerHeight)return {hidden:false,anchor:y};
  if(previous.hidden){
    const peak=Math.min(limit,Math.max(y,previous.anchor));
    return peak-y>=9 ? {hidden:false,anchor:y} : {hidden:true,anchor:peak};
  }
  const low=Math.min(previous.anchor,y);
  return y>=headerHeight && y-low>=34 ? {hidden:true,anchor:y} : {hidden:false,anchor:low};
}

const controls="header:has(.topBar), .mobileNav, .player, .floatingLyrics";

export function bindBars(reduced:()=>boolean) {
  const html=document.documentElement;
  const header=document.querySelector<HTMLElement>("header:has(.topBar)");
  const player=document.querySelector<HTMLElement>(".player");
  if(!header||!player)return;
  const scope=new AbortController();
  const {signal}=scope;
  const passive={passive:true,signal};
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  let state:BarState={hidden:false,anchor:Math.max(0,window.scrollY)};
  let frame=0, held:number|undefined;
  const compact=matchMedia("(max-width: 1000px)");
  let width=window.innerWidth;
  function show(){
    state={hidden:false,anchor:Math.max(0,window.scrollY)};
    html.removeAttribute("data-bars-hidden");
  }
  function measure(){
    frame=0;
    const y=window.scrollY;
    if(compact.matches && held===undefined){
      const active=document.activeElement;
      const pinned=reduced() || !!document.querySelector("dialog[open], [data-lens-drag]") ||
        !!(active?.closest(controls) && active.matches("input:focus, :focus-visible"));
      const next=nextBars(state,y,html.scrollHeight-html.clientHeight,header!.offsetHeight,pinned);
      if(state.hidden!==next.hidden)html.toggleAttribute("data-bars-hidden",next.hidden);
      state=next;
    }
    const over=y>20?"true":"false";
    if(header!.dataset.overContent!==over){
      header!.dataset.overContent=over;
      player!.dataset.overContent=over;
    }
  }
  function scroll(){if(!frame)frame=requestAnimationFrame(measure)}
  function reset(){held=undefined;show()}
  function edge(e:PointerEvent){
    if(state.hidden && e.pointerType==="mouse" && !e.buttons &&
       (e.clientY<=10 || e.clientY>=window.innerHeight-10))show();
  }
  function begin(e:PointerEvent){
    if(compact.matches && e.isPrimary && e.button===0 && e.target instanceof Element && e.target.closest(controls))
      held=e.pointerId;
  }
  function end(e:PointerEvent){
    if(e.pointerId!==held)return;
    held=undefined;
    // On touch devices the synthesized click can follow pointerup. Keep the
    // compact player under the finger until the actual button is activated.
    if(e.type==="pointerup" && !state.hidden)show();
  }
  document.addEventListener("pointerdown",begin,{...passive,capture:true});
  window.addEventListener("pointerup",end,passive);
  window.addEventListener("pointercancel",end,passive);
  window.addEventListener("pointermove",edge,passive);
  document.addEventListener("focusin",e=>{
    if(!(e.target instanceof Element))return;
    if(e.target.closest("dialog") || (e.target.closest(controls) && e.target.matches("input, :focus-visible")))show();
  },{signal});
  document.addEventListener("click",e=>{
    if(state.hidden && e.target instanceof Element && e.target.closest(controls))show();
  },{signal});
  document.addEventListener("keydown",e=>{if(e.key==="Tab")show()},{signal});
  // Never strand a newly started or paused track outside the viewport.
  function playback(e:Event){
    if(e.target instanceof HTMLAudioElement && held===undefined && state.hidden)show();
  }
  for(const type of ["play","pause","ended"])document.addEventListener(type,playback,{capture:true,signal});
  window.addEventListener("scroll",scroll,passive);
  window.addEventListener("resize",()=>{
    // Mobile browser chrome can resize the viewport vertically on every swipe.
    if(width!==window.innerWidth){width=window.innerWidth;reset()}
    scroll();
  },passive);
  for(const type of ["pageshow","blur","popstate","hashchange","aura-navigate"])
    window.addEventListener(type,reset,{signal});
  document.addEventListener("visibilitychange",reset,{signal});
  media.addEventListener("change",reset,{signal});
  compact.addEventListener("change",reset,{signal});
  const settings=new MutationObserver(reset);
  settings.observe(html,{attributes:true,attributeFilter:["data-motion"]});
  scroll();
  return ()=>{
    scope.abort();
    settings.disconnect();
    cancelAnimationFrame(frame);
    html.removeAttribute("data-bars-hidden");
  };
}
