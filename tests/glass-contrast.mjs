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

// Model the fully shaded parts of the spotlight and sleeve captions. Verify
// both extremes so a new cover doesn't wash out the smaller metadata labels.
const discover=readFileSync("app/discover.css","utf8");
const photoDark=discover.split(':root {')[1].split('}')[0];
const photoLight=discover.split(':root[data-theme="light"]')[1].split('}')[0];
const rgba=(text,k)=>prop(text,k).match(/[\d.]+/g).map(Number);
for(const [name,t,art] of [["dark",photoDark,[255,255,255]],["light",photoLight,[0,0,0]]]){
  const shade=rgba(t,"photo-shade"),glass=rgba(t,"photo-blend");
  const shaded=over(shade.slice(0,3),art,shade[3]);
  const panel=over(glass.slice(0,3),shaded,glass[3]);
  const topTint=rgb(prop(t,"photo-frost").match(/#[0-9a-f]{8}/i)[0]);
  const bg=over(topTint.slice(0,3),panel,topTint[3]/255);
  for(const key of ["photo-text","photo-detail","photo-accent"]){
    const ratio=contrast(rgb(prop(t,key)),bg);
    assert.ok(ratio>=4.5,`photo ${name} ${key} ${ratio}`);
    console.log(`photo ${name} ${key}: ${ratio.toFixed(2)}:1`);
  }
}

// Exercise actual slider colors as well as the base theme. These bounds
// describe the shaded text area, excluding the decorative rim and glints.
const material=readFileSync("app/material.css","utf8");
const block=(selector)=>material.split(selector+" {")[1].split("}")[0];
const adjustable=(t,key,v)=>{
  const [r,g,b,base,range]=prop(t,key).match(/[\d.]+/g).map(Number);
  return [r,g,b,base-range*v];
};
// Apply the real brightness or contrast operation to the darkest/lightest
// possible grayscale backdrop before blending the glass and reflections.
const filtered=(theme,behind,key="glass-filter")=>{
  const filter=prop(theme,key);
  assert.match(filter,/grayscale\(1\)/);
  const gain=Number(filter.match(/brightness\(([\d.]+)\)/)?.[1]??1);
  const contrast=Number(filter.match(/contrast\(([\d.]+)\)/)?.[1]??1);
  return behind.map(c=>Math.max(0,Math.min(255,((c-127.5)*contrast+127.5)*gain)));
};
const neutral=values=>assert.ok(values[0]===values[1]&&values[1]===values[2],"colored glass: "+values);
const nav=readFileSync("app/navigation.css","utf8");
for(const [name,theme,photo,art,prefix] of [
  ["dark",dark,photoDark,[255,255,255],":root "],
  ["light",light,photoLight,[0,0,0],':root[data-theme="light"] ']
]){
  const optic=block(prefix+".optic");
  const dock=block(prefix+":is(.player,.mobileNav).glass");
  const shade=rgba(photo,"photo-shade");
  const shaded=over(shade.slice(0,3),art,shade[3]);
  const tint=rgb(prop(photo,"photo-frost").match(/#[0-9a-f]{8}/i)[0]);
  const tabs=nav.split((name==="dark"?"":prefix)+".glassNav {")[1].split("}")[0];
  const lens=rgb(prop(tabs,"tab-tint"));
  const glint=tabs.includes("--glint-peak:")?rgb(prop(tabs,"glint-peak")):[255,255,255,0];
  for(const layer of [lens,glint,tint,shade,rgba(theme,"glass-base"),rgba(theme,"glass-stroke")])neutral(layer);
  let lowest=Infinity;
  for(let i=0;i<=1000;i++){
    const value=i/1000;
    const surface=adjustable(optic,"photo-blend",value);
    const base=adjustable(dock,"glass-base",value);
    const dialog=adjustable(theme,"glass-sheet-base",value);
    for(const layer of [surface,base,dialog])neutral(layer);
    const glass=(paint,behind,frost)=>over([255,255,255],over(paint.slice(0,3),behind,paint[3]),name==="dark"?frost:0);
    const panel=glass(surface,filtered(optic,shaded,"photo-filter"),tint[3]/255);
    const rail=glass(base,filtered(dock,art),19/255);
    const sheet=glass(dialog,filtered(theme,art),.14);
    const tinted=over(lens.slice(0,3),rail,lens[3]/255);
    const lit=over([255,255,255],tinted,name==="dark"?.10:0);
    const peak=over(glint.slice(0,3),lit,name==="dark"?glint[3]/255:0);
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
for (const key of ["photo-blend","glass-base"]) {
  const panel=block(":root "+(key==="photo-blend"?".optic":":is(.player,.mobileNav).glass"));
  assert.ok(adjustable(panel,key,0)[3]>=.95);
  assert.ok(adjustable(panel,key,1)[3]<.50);
}
