export const defaultClarity=82;

// The native thumb tracks every pointer sample. Only the preview and its
// readout need to repaint during a drag. Commit the whole page on release.
export function bindClarity(input:HTMLInputElement, readout:HTMLElement,
  preview:HTMLElement, initial:number, commit:(level:number)=>void) {
  const events=new AbortController();
  const options={signal:events.signal};
  let saved=initial, pending=initial, painted=initial;
  let frame=0, timer=0, dragging=false;
  input.value=String(initial);
  function draw(){
    frame=0;
    if(pending===painted)return;
    painted=pending;
    const percent=painted+"%";
    input.style.setProperty("--pos",percent);
    input.setAttribute("aria-valuetext",percent);
    readout.textContent=percent;
    preview.style.setProperty("--clarity",String(painted/100));
  }
  function finish(){
    dragging=false;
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
  input.addEventListener("pointerdown",()=>{
    clearTimeout(timer);
    dragging=true;
  },options);
  input.addEventListener("input",update,options);
  input.addEventListener("change",update,options);
  for(const event of ["keyup","blur","lostpointercapture"])
    input.addEventListener(event,finish,options);
  for(const event of ["pointerup","pointercancel","blur","pagehide"])
    window.addEventListener(event,finish,options);
  return ()=>{
    events.abort();
    finish();
    preview.style.removeProperty("--clarity");
  };
}
