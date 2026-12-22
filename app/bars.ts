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

// The search box has a separate row only at the phone breakpoint. Keep
// the action row, navigation, player and playback events independent of it.
export function bindBars(reduced:()=>boolean) {
  const header=document.querySelector<HTMLElement>("header:has(.topBar)");
  const search=header?.querySelector<HTMLElement>(".search");
  if(!header||!search)return;
  const player=document.querySelector<HTMLElement>(".player");
  const scope=new AbortController();
  const {signal}=scope;
  const passive={passive:true,signal};
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  const stacked=matchMedia("(max-width: 700px)");
  let state:BarState={hidden:false,anchor:Math.max(0,window.scrollY)};
  let frame=0, width=window.innerWidth;
  const show=()=>{
    state={hidden:false,anchor:Math.max(0,window.scrollY)};
    header.removeAttribute("data-search-hidden");
  };
  const measure=()=>{
    frame=0;
    const y=window.scrollY;
    if(stacked.matches){
      const pinned=reduced() || search.contains(document.activeElement) ||
        search.matches(":active") || !!document.querySelector("dialog[open]");
      const next=nextBars(state,y,document.documentElement.scrollHeight-document.documentElement.clientHeight,
        header.offsetHeight,pinned);
      if(state.hidden!==next.hidden)header.toggleAttribute("data-search-hidden",next.hidden);
      state=next;
    }
    const over=y>20?"true":"false";
    if(header.dataset.overContent!==over){
      header.dataset.overContent=over;
      if(player)player.dataset.overContent=over;
    }
  };
  const scroll=()=>{if(!frame)frame=requestAnimationFrame(measure)};
  header.addEventListener("pointermove",e=>{
    if(state.hidden && e.pointerType==="mouse" && !e.buttons && e.clientY<=10)show();
  },passive);
  search.addEventListener("focusin",show,{signal});
  document.addEventListener("keydown",e=>{if(e.key==="Tab")show()},{signal});
  window.addEventListener("scroll",scroll,passive);
  window.addEventListener("resize",()=>{
    // Mobile browser chrome can resize the viewport vertically on every swipe.
    if(width!==window.innerWidth){width=window.innerWidth;show()}
    scroll();
  },passive);
  for(const type of ["pageshow","blur","popstate","hashchange","aura-navigate"])
    window.addEventListener(type,show,{signal});
  document.addEventListener("visibilitychange",show,{signal});
  media.addEventListener("change",show,{signal});
  stacked.addEventListener("change",show,{signal});
  const settings=new MutationObserver(show);
  settings.observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
  scroll();
  return ()=>{
    scope.abort();
    settings.disconnect();
    cancelAnimationFrame(frame);
    header.removeAttribute("data-search-hidden");
  };
}
