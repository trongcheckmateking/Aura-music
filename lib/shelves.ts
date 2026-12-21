import type { Song } from "./music";

// Keep related genres together without assigning a mood, rank or play count.
// Labels come from the actual tracks, including genres not yet in this map.
const families=[
  ["Lo-fi","Ambient","Acoustic","Jazz"],
  ["Indie","Pop","V-pop","R&B"],
  ["Electronic","Hip-hop","Rap Việt","Rock"],
  ["Trữ tình","Bolero","Dân gian"],
];
const family=new Map(families.flatMap((values,i)=>values.map(v=>[v,i] as const)));

export type ShelfMode="genre"|"artist";
export function musicShelves(songs:readonly Song[],mode:ShelfMode="genre"){
  const buckets=new Map<string,Song[]>();
  const seen=new Set<string>();
  for(const song of songs){
    if(seen.has(song.id) || (mode==="artist" && !song.handle))continue;
    seen.add(song.id);
    // Different artists may use the same display name. Their handles are unique.
    const id=mode==="artist" ? "artist-"+song.handle : "genre-"+(family.get(song.genre) ?? families.length);
    const list=buckets.get(id) ?? [];
    list.push(song);
    buckets.set(id,list);
  }
  if(buckets.size<2 || seen.size<3)return [];
  return Array.from(buckets,([id,tracks])=>({
    id,tracks,
    genres:[...new Set(tracks.map(song=>song.genre || "Khác"))],
    duration:tracks.reduce((sum,song)=>sum+Math.max(0,song.duration || 0),0)
  }));
}

// A partially visible last card can leave a short final step. Move to the
// nearest snap point in the requested direction, even at fractional zoom.
export function shelfTarget(offset:number,step:-1|1,stride:number,end:number){
  if(stride<=0 || end<=1)return 0;
  const x=Math.min(end,Math.max(0,offset));
  if(step>0)return x>=end-1 ? 0 : Math.min(end,(Math.floor((x+1)/stride)+1)*stride);
  return x<=1 ? end : Math.max(0,(Math.ceil((x-1)/stride)-1)*stride);
}

// Keep the controls on screen whenever the first row fits with them.
export function revealDistance(cardTop:number,firstBottom:number,top:number,bottom:number){
  if(bottom<=top || firstBottom<=bottom)return 0;
  return Math.ceil(Math.min(firstBottom-bottom,Math.max(0,cardTop-top)));
}

// A track already on display in the format shelf or in the lead slot
// needn't take a second slot in the small grid.
export function releaseShelf(songs:readonly Song[],lead:string|undefined,lossless:readonly Song[]){
  const shown=new Set([lead,...lossless.slice(0,6).map(song=>song.id)]);
  return songs.filter(song=>!shown.has(song.id)).slice(0,6);
}
