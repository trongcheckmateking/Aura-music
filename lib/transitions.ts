// Both tracks share the selected master volume. Stop before overlapping
// half of a short song, and never let a failed preload attenuate the music.
export function fadeSeconds(value:number) {
  return Number.isInteger(value) && value>=0 && value<=12 ? value : 0;
}
export function overlap(seconds:number,from:number,to:number) {
  if(!Number.isFinite(from) || !Number.isFinite(to))return 0;
  return Math.max(0,Math.min(fadeSeconds(seconds),from/2,to/2));
}
export function gains(elapsed:number,duration:number,volume:number) {
  const f=duration>0?Math.max(0,Math.min(1,elapsed/duration)):0;
  // Smoothstep keeps the summed gain bounded, even for correlated sources.
  const incoming=f*f*(3-2*f);
  return [volume*(1-incoming),volume*incoming] as const;
}
export function sleepDeadline(minutes:number,now:number) {
  if(minutes===-1)return -1;
  return [15,30,60].includes(minutes)?now+minutes*60000:0;
}
