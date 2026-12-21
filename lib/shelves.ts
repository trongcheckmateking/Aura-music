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

export function musicShelves(songs:readonly Song[]){
  const buckets=new Map<number,Song[]>();
  const seen=new Set<string>();
  for(const song of songs){
    if(seen.has(song.id))continue;
    seen.add(song.id);
    const id=family.get(song.genre) ?? families.length;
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

// A track already on display in the format shelf or in the lead slot
// needn't take a second slot in the small grid.
export function releaseShelf(songs:readonly Song[],lead:string|undefined,lossless:readonly Song[]){
  const shown=new Set([lead,...lossless.slice(0,6).map(song=>song.id)]);
  return songs.filter(song=>!shown.has(song.id)).slice(0,6);
}
