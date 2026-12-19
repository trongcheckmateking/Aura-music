import type {Song} from "./music";
export function sourceFor(s:Song,economy:boolean,supportsOpus:boolean){
  return economy && supportsOpus && s.opus_bytes ? s.source+"/opus" : s.source;
}
export function upcoming(queue:Song[],id:string,loop:number,shuffle:boolean){
  const i=queue.findIndex(s=>s.id===id);
  if(i<0||shuffle||loop===2||queue.length<2)return;
  return queue[i+1]??(loop===1?queue[0]:undefined);
}
// A seek must never credit the skipped interval. Include only media time bounded by wall time.
export function listeningClock(){
  let last=0,wall=0,total=0;
  return (pos:number,ms:number,reset=false)=>{
    if(!reset)total+=Math.max(0,Math.min(pos-last,(ms-wall)/1000));
    last=pos;wall=ms;return total;
  }
}
