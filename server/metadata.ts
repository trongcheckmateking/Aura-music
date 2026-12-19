// Bounded, isolate-local, positive-only cache. Never cache bodies, requests or promises.
const entries = new Map<string,{value:unknown;until:number}>();
let revision=0;
export function invalidateAssets(){
  entries.clear();
  revision++;
}
export async function metadata<T>(key:string,load:()=>Promise<T|null>,now=Date.now()) {
  const old = entries.get(key);
  if(old && old.until>now) return {value:old.value as T,until:old.until};
  const rev=revision;
  const item={value:await load(),until:now+45000};
  if(item.value && rev===revision){
    if(entries.size>=1024) entries.delete(entries.keys().next().value!);
    entries.set(key,item);
  }
  return item;
}
export const vary="Cookie, Authorization, oai-authenticated-user-id";
export function assetCache(until:number,personal:boolean) {
  const ttl=Math.max(0, Math.floor((until-Date.now())/1000));
  return personal ? "private, no-store, no-transform" :
    "public, max-age="+ttl+", s-maxage="+ttl+", must-revalidate, no-transform";
}
