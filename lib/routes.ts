const staticRoutes:Record<string,string>={home:"/",library:"/thu-vien",personal:"/ca-nhan",install:"/cai-dat",all:"/tat-ca"};
export const linkFor=(route:string)=>{
  if(route.startsWith("song/"))return "/bai/"+encodeURIComponent(route.slice(5));
  if(route.startsWith("@"))return "/nghe-si/"+encodeURIComponent(route.slice(1));
  if(route.startsWith("search/"))return "/tim/"+encodeURIComponent(route.slice(7));
  return Object.hasOwn(staticRoutes,route)?staticRoutes[route]:"/";
};
export function routeFor(pathname:string,hash=""){
  try{
    if(hash){
      const old=decodeURIComponent(hash.slice(1));
      if(old==="home"||linkFor(old)!=="/")return old;
    }
    const m=/^\/(bai|nghe-si|tim)\/([^/]+)\/?$/.exec(pathname);
    if(m)return (m[1]==="bai"?"song/":m[1]==="tim"?"search/":"@")+decodeURIComponent(m[2]);
    return Object.keys(staticRoutes).find(k=>staticRoutes[k]===pathname)??"home";
  }catch{return "home"}
}
export const path=()=>routeFor(location.pathname,location.hash);
export function go(route:string){
  const target=linkFor(route);
  if(location.pathname+location.search+location.hash!==target)history.pushState(null,"",target);
  window.dispatchEvent(new Event("aura-navigate"));
}
export function navigate(event:MouseEvent){
  if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.shiftKey||event.metaKey)return;
  const anchor=(event.target as Element)?.closest?.("a");
  if(!anchor||anchor.target||anchor.download||anchor.origin!==location.origin||anchor.search||anchor.hash)return;
  const route=routeFor(anchor.pathname);
  if(linkFor(route)!==anchor.pathname)return;
  event.preventDefault();
  go(route);
}
