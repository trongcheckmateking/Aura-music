export const defaultClarity=82;

// Cache the small set of glass surfaces on open. Update only those once per
// frame, leaving React, layout reads and persistent storage out of the drag.
export function bindClarity(input:HTMLInputElement, readout:HTMLElement,
  surfaces:readonly HTMLElement[], initial:number, commit:(level:number)=>void) {
  const events=new AbortController();
  const options={signal:events.signal};
  let saved=initial, pending=initial, painted=initial;
  let frame=0, timer=0, dragging=false;
  let pointer:number|undefined;
  input.value=String(initial);
  function draw(){
    frame=0;
    if(pending===painted)return;
    painted=pending;
    const percent=painted+"%";
    input.style.setProperty("--pos",percent);
    input.setAttribute("aria-valuetext",percent);
    readout.textContent=percent;
    const fraction=String(painted/100);
    for(const surface of surfaces)surface.style.setProperty("--clarity",fraction);
  }
  function finish(){
    dragging=false;
    pointer=undefined;
    clearTimeout(timer);
    if(frame){cancelAnimationFrame(frame);draw()}
    if(pending===saved)return;
    saved=pending;
    commit(saved);
  }
  function update(){
    const value=input.valueAsNumber;
    if(input.disabled||!Number.isFinite(value))return;
    const next=Math.round(Math.min(100,Math.max(0,value))*10)/10;
    if(next===pending)return;
    pending=next;
    if(!frame)frame=requestAnimationFrame(draw);
    if(!dragging){
      // Some assistive technologies send input without a release event.
      clearTimeout(timer);
      timer=window.setTimeout(finish,180);
    }
  }
  function release(event:PointerEvent){
    if(dragging && event.pointerId===pointer)finish();
  }
  input.addEventListener("pointerdown",event=>{
    if(dragging){
      if(event.pointerId!==pointer)event.preventDefault();
      return;
    }
    pointer=event.pointerId;
    clearTimeout(timer);
    dragging=true;
  },options);
  input.addEventListener("input",update,options);
  input.addEventListener("change",update,options);
  input.addEventListener("keyup",()=>{if(!dragging)finish()},options);
  input.addEventListener("blur",finish,options);
  input.addEventListener("lostpointercapture",release,options);
  window.addEventListener("pointerup",release,options);
  window.addEventListener("pointercancel",release,options);
  window.addEventListener("blur",finish,options);
  window.addEventListener("pagehide",finish,options);
  return ()=>{
    events.abort();
    finish();
    for(const surface of surfaces)surface.style.removeProperty("--clarity");
  };
}
