import {follow} from "./optics";

// One small, pointer-transparent light for the entire page, including the
// top layer of a native dialog. A touch never captures the pointer here.
export function attachLight(motionOff:()=>boolean) {
  const layer=document.createElement("div");
  const light=document.createElement("span");
  const wave=document.createElement("span");
  layer.className="auraLight";
  layer.setAttribute("aria-hidden","true");
  light.className="auraSpot";
  wave.className="auraDrop";
  layer.appendChild(light);
  layer.appendChild(wave);
  const flat=matchMedia("(forced-colors: active), (prefers-reduced-transparency: reduce)");
  let x=0,y=0,vx=0,vy=0,goalX=0,goalY=0,stamp=0,frame=0,timer=0;
  let ring:Animation|undefined;
  let modal:HTMLDialogElement|null=null;
  let bounds:DOMRect|undefined;

  function hide(){
    cancelAnimationFrame(frame);frame=stamp=0;
    clearTimeout(timer);
    light.style.opacity="0";
    ring?.cancel();
    bounds=undefined;
  }
  function draw(now:number){
    frame=0;
    const dt=stamp?(now-stamp)/1000:1/90;
    const a=follow(x,vx,goalX,28,dt), b=follow(y,vy,goalY,28,dt);
    x=a.x;y=b.x;vx=a.speed;vy=b.speed;
    stamp=now;
    light.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0)";
    if(Math.abs(x-goalX)+Math.abs(y-goalY)>.15) frame=requestAnimationFrame(draw);
    else stamp=0;
  }
  function point(e:PointerEvent) {
    if(!e.isPrimary || motionOff() || flat.matches || !(e.target instanceof Element))return;
    if(e.target.closest(".clarityControl, [data-glass-tab]")){if(layer.isConnected&&light.style.opacity==="1")hide();return}
    const down=e.type==="pointerdown";
    if((down && e.button!==0) || (e.pointerType==="touch" && !down && !e.buttons))return;
    const dialog=e.target.closest<HTMLDialogElement>("dialog[open]");
    if(modal!==dialog || !layer.isConnected) {
      hide();modal=dialog;
      (modal||document.body).appendChild(layer);
    }
    // Measure only on entry. Body coordinates are already viewport-relative.
    if(modal && (!bounds || down)) bounds=layer.getBoundingClientRect();
    goalX=e.clientX-(bounds?.left||0);
    goalY=e.clientY-(bounds?.top||0);
    if(down || light.style.opacity!=="1"){
      x=goalX;y=goalY;vx=vy=0;
    }
    light.style.opacity="1";
    if(!frame)frame=requestAnimationFrame(draw);
    clearTimeout(timer);
    timer=window.setTimeout(hide,down?730:560);
    if(down && wave.animate){
      ring?.cancel();
      wave.style.left=goalX+"px";
      wave.style.top=goalY+"px";
      ring=wave.animate([
        {transform:"scale(.14)",opacity:0},
        {transform:"scale(.44)",opacity:.72,offset:.19},
        {transform:"scale(1)",opacity:0}
      ],{duration:580,easing:"cubic-bezier(.17,.54,.32,1)"});
    }
  }
  const ctl=new AbortController();
  const options={passive:true,signal:ctl.signal};
  document.addEventListener("pointerdown",point,options);
  document.addEventListener("pointermove",point,options);
  document.addEventListener("pointercancel",hide,options);
  document.addEventListener("scroll",hide,{...options,capture:true});
  document.addEventListener("visibilitychange",hide,options);
  document.addEventListener("close",hide,{...options,capture:true});
  flat.addEventListener("change",hide,options);
  return {hide, dispose:()=>{ctl.abort();hide();layer.remove();modal=null}};
}
