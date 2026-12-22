import { originals, type Song } from "./music.ts";

export type AlbumRequest = {anchor: Song; playlist?: {title: string; songs: Song[]}};
export const sampleFor = (s:Song) => originals.find(o=>o.id===s.id && o.source===s.source);
export function albumKey(s:Song){
  if(sampleFor(s))return "aura-originals";
  return s.album ? JSON.stringify([s.handle,s.album]) : "single/"+s.id;
}
export function albumTitle(s:Song){
  return sampleFor(s) ? "AURA Originals" : s.album || s.title;
}
export function uniqueSongs(songs:Song[]){
  return [...new Map(songs.map(s=>[s.id,s])).values()];
}
// These are album covers only. The detail request loads the entire release,
// including songs that are not on the current favorites or catalog page.
export function albumCards(songs:Song[]){
  const seen = new Set<string>();
  return uniqueSongs(songs).filter(song=>{
    const key = albumKey(song);
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  });
}
export function localAlbum(anchor:Song, saved:Song[]){
  const key=albumKey(anchor);
  return saved.filter(track=>albumKey(track)===key)
    .sort((a,b)=>a.published-b.published || a.id.localeCompare(b.id));
}
export function remaining(songs:Song[],saved:Song[]){
  const stored=new Set(saved.map(t=>t.id));
  return uniqueSongs(songs).filter(s=>!stored.has(s.id));
}
