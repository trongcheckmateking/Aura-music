export const languages={vi:"Tiếng Việt",en:"English",ja:"日本語",ko:"한국어","zh-Hans":"简体中文"} as const;
export const fonts=["inter","roboto","times","system"] as const;
export type Language=keyof typeof languages;
export type Appearance={language:Language; font:typeof fonts[number]; color:string};
export const presets=[
  ["#98f5c0","Bạc hà"],["#80baff","Xanh dương"],["#bca7ff","Tím"],
  ["#ff98c5","Hồng"],["#ff8b77","San hô"],["#ffce68","Vàng"],
  ["#5adce3","Ngọc lam"],["#a5acba","Xám"]
] as const;
export const defaultLook:Appearance={language:"vi",font:"inter",color:presets[0][0]};
export const preferenceKey="aura:appearance:1";

export function parseLook(value:string|null): Appearance {
  try {
    const raw=JSON.parse(value||"{}");
    return {
      language:typeof raw.language==="string" && Object.hasOwn(languages,raw.language)?raw.language:"vi",
      font:fonts.includes(raw.font)?raw.font:"inter",
      color:typeof raw.color==="string" && /^#[a-f0-9]{6}$/i.test(raw.color)?raw.color.toLowerCase():defaultLook.color,
    };
  } catch {return defaultLook}
}
export function luminance(hex:string) {
  return [1,3,5].reduce((sum,i,j)=>{
    const s=parseInt(hex.slice(i,i+2),16)/255;
    return sum+(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)*[.2126,.7152,.0722][j];
  },0);
}
function tone(hex:string,towardWhite:boolean) {
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  for(let i=0;i<=20;i++){
    const mix="#"+channels.map(v=>Math.round(v+(Number(towardWhite)*255-v)*i/20).toString(16).padStart(2,"0")).join("");
    if(towardWhite?luminance(mix)>=.64:luminance(mix)<=.088)return mix;
  }
  return towardWhite?"#ffffff":"#000000";
}
// Keep the chosen color on solid controls. Translucent surfaces use
// separate light and dark shades for small text and icons.
export function palette(hex:string) {
  return {ink:luminance(hex)>.179?"#000000":"#ffffff",pale:tone(hex,true),deep:tone(hex,false)};
}
