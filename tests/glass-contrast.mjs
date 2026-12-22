import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync("app/aura-glass.css","utf8");
const light=css.split(':root[data-theme="light"]')[1].split('}')[0];
const dark=css.split(':root {')[1].split('}')[0];
const prop=(text,k)=>text.match(new RegExp("--"+k+":\\s*([^;]+)"))[1];
const rgb=h=>h.match(/\w{2}/g).map(x=>parseInt(x,16));
const over=(a,b,t)=>a.map((v,i)=>v*t+b[i]*(1-t));
const linear=c=> (c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const lum=rgb=>rgb.map(linear).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const [hi,lo]=[lum(a),lum(b)].sort((x,y)=>y-x);return (hi+.05)/(lo+.05);};
for(const [name,t,behind] of [["dark",dark,[255,255,255]],["light",light,[0,0,0]]]){
 const [r,g,b,a]=prop(t,"glass-base").match(/[\d.]+/g).map(Number);
 for(const opacity of [.04,.14]) {
  const bg=over([255,255,255],over([r,g,b],behind,a),opacity);
  for(const key of ["glass-text","glass-secondary"]){
   const ratio=contrast(rgb(prop(t,key)),bg);
   assert.ok(ratio>=4.5,`${name} ${key} ${ratio}`);
   console.log(`${name} ${key} at tint ${opacity}: ${ratio.toFixed(2)}:1`);
  }
 }
}
assert.ok(contrast(rgb(prop(dark,"mint")),[13,38,24])>=4.5);

// Model the darkest and brightest pixels scrolling under the actual controls.
// Only the thin decorative rim lies outside the modeled text area.
const material=readFileSync("app/material.css","utf8");
const discover=readFileSync("app/discover.css","utf8");
const nav=readFileSync("app/navigation.css","utf8");
const rule=(file,selector)=>file.split(selector+" {")[1].split("}")[0];
const adjustable=(t,key,v)=>{
  const [r,g,b,base,range=1]=prop(t,key).match(/[\d.]+/g).map(Number);
  if(prop(t,key).includes("* (1 - var(--clarity))"))return [r,g,b,base*(1-v)*(1-v)];
  return [r,g,b,base-range*v];
};
const filtered=(theme,art)=>{
  const f=prop(theme,"glass-filter");
  assert.ok(f.startsWith("grayscale(calc(1 - var(--clarity))) blur("));
  const gain=Number(f.match(/brightness\(([\d.]+)\)/)?.[1]??1);
  const contrast=Number(f.match(/contrast\(([\d.]+)\)/)?.[1]??1);
  const inverted=f.includes("invert(1)");
  if(inverted)assert.match(f,/invert\(1\) brightness\([\d.]+\) invert\(1\)$/);
  return art.map(c=>{
    const value=inverted?255-c:c;
    const y=((value-127.5)*contrast+127.5)*gain;
    return inverted?255-y:y;
  });
};
const neutral=values=>assert.ok(values[0]===values[1]&&values[1]===values[2],"colored glass: "+values);
const white=[255,255,255],black=[0,0,0];
const wide=rule(material,":root :is(header:has(.topBar),.player.glass,.mobileNav.glass,.floatingLyrics.glass,.optic)");
const compact=rule(material.split("@media (max-width:1000px)")[1],":root :is(header:has(.topBar),.player.glass,.mobileNav.glass,.floatingLyrics.glass)");
const sheetDark=rule(css,"\ndialog.glass.glass-surface");
const sheetLight=rule(css,':root[data-theme="light"] dialog.glass.glass-surface');
const blur="(1 - var(--clarity)) * (19px - 17px * var(--clarity))";
assert.equal(prop(wide,"glass-blur"),"calc("+blur+")");
assert.equal(prop(compact,"glass-blur"),"calc(.8px + "+blur+")");
for(const sheet of [sheetDark,sheetLight])assert.ok(prop(sheet,"glass-filter").includes("blur(calc(24px - 21px * var(--clarity)))"));
for(const [name,theme,art,prefix] of [
  ["dark",dark,white,":root "],["light",light,black,':root[data-theme="light"] ']
]){
  const isDark=name==="dark";
  const photo=rule(discover,prefix.trim());
  const dock=rule(material,prefix+":is(header:has(.topBar),.player.glass,.mobileNav.glass,.floatingLyrics.glass,.optic)");
  const tabs=rule(nav,(isDark?"":prefix)+".glassNav");
  const glint=tabs.includes("--glint-peak:")?rgb(prop(tabs,"glint-peak")):[255,255,255,0];
  const tint=rgb(prop(photo,"photo-frost").match(/#[0-9a-f]{8}/i)[0]);
  const sheen=rgb(prop(rule(material,":root :is(header:has(.topBar),.player.glass,.mobileNav.glass,.floatingLyrics.glass,.optic)"),"glass-bg").match(/#[0-9a-f]{8}/i)[0]);
  for(const color of [glint,tint,sheen])neutral(color);
  assert.match(prop(dock,"glass-filter"),/blur\(var\(--glass-blur\)\)/);
  assert.ok(prop(dock,"glass-base").includes("calc(.62 * (1 - var(--clarity)) * (1 - var(--clarity)))"));
  assert.ok(adjustable(dock,"glass-base",.82)[3]<.021);
  assert.deepEqual(adjustable(dock,"glass-base",1),[...(isDark?black:white),0]);
  const sheetTokens=sheetDark.replace("var(--sheet-ink)",prop(theme,"sheet-ink"));
  let lowest=Infinity,prevSpan=0,prevAlpha=1;
  for(let i=0;i<=1000;i++){
    const v=i/1000;
    const base=adjustable(dock,"glass-base",v);
    const lens=adjustable(tabs,"tab-tint",v);
    const dialog=adjustable(sheetTokens,"glass-base",v);
    for(const paint of [base,lens,dialog])neutral(paint);
    assert.equal(base[3],.62*(1-v)*(1-v));
    assert.ok(dialog[3]<prevAlpha && dialog[3]>=.069 && dialog[3]<=.76);
    prevAlpha=dialog[3];
    const glass=(paint,behind,frost)=>over(white,over(paint.slice(0,3),behind,paint[3]),isDark?frost:0);
    const rail=glass(base,filtered(dock,art),sheen[3]/255);
    const panel=glass(base,filtered(dock,art),tint[3]/255);
    const sheet=glass(dialog,filtered(isDark?sheetDark:sheetLight,art),sheen[3]/255);
    const lit=glass(lens,rail,.1);
    const peak=over(glint.slice(0,3),lit,isDark?glint[3]/255:0);
    // A uniformly opaque backdrop would pass a contrast-only test.
    const span=glass(base,filtered(dock,white),sheen[3]/255)[0]-glass(base,filtered(dock,black),sheen[3]/255)[0];
    assert.ok(span>prevSpan && span>=(1-base[3])*95 && span<=(1-base[3])*123+.001,name+" transmission "+span);
    prevSpan=span;
    for(const [fg,bg] of [
      [prop(photo,"photo-text"),panel],[prop(photo,"photo-detail"),panel],
      [prop(photo,"photo-accent"),panel],[prop(theme,"glass-text"),rail],
      [prop(dock,"glass-secondary"),rail],[prop(dock,"glass-secondary"),peak],
      [prop(tabs,"tab-ink"),peak],[prop(theme,"glass-text"),sheet],[prop(theme,"glass-secondary"),sheet]
    ]){
      neutral(rgb(fg));
      const score=contrast(rgb(fg),bg);
      assert.ok(score>=4.5,JSON.stringify({name,level:i/10,fg,bg,score}));
      lowest=Math.min(lowest,score);
    }
  }
  console.log("Glass, navigation and sheet",name,"0–100% modeled minimum",lowest.toFixed(2)+":1");
}
