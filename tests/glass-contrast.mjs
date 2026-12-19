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
for(const [name,theme,photo,art,prefix] of [
  ["dark",dark,photoDark,[255,255,255],":root "],
  ["light",light,photoLight,[0,0,0],':root[data-theme="light"] ']
]){
  const optic=block(prefix+".optic");
  const dock=block(prefix+":is(.player,.mobileNav).glass");
  const shade=rgba(photo,"photo-shade");
  const shaded=over(shade.slice(0,3),art,shade[3]);
  const tint=rgb(prop(photo,"photo-frost").match(/#[0-9a-f]{8}/i)[0]);
  let lowest=Infinity;
  for (let step=0;step<=100;step++){
    const surface=adjustable(optic,"photo-blend",step/100);
    const under=over(surface.slice(0,3),shaded,surface[3]);
    const panel=over(tint.slice(0,3),under,name==="dark"?tint[3]/255:0);
    const base=adjustable(dock,"glass-base",step/100);
    const rail=over([255,255,255],over(base.slice(0,3),art,base[3]),name==="dark"?19/255:0);
    for (const [fg,bg] of [
      [prop(photo,"photo-text"),panel],[prop(photo,"photo-detail"),panel],
      [prop(photo,"photo-accent"),panel],[prop(theme,"glass-text"),rail],
      [prop(dock,"glass-secondary"),rail]
    ]) {
      const score=contrast(rgb(fg),bg);
      assert.ok(score>=4.5,`${name} ${step}% ${fg} ${score}`);
      lowest=Math.min(lowest,score);
    }
  }
  console.log(`Material ${name}, 0–100% worst modeled contrast: ${lowest.toFixed(2)}:1`);
}

// The colored lens travels underneath both active and inactive labels.
// Measure the brightest part passing under text, not just the resting lens.
const nav=readFileSync("app/navigation.css","utf8");
for(const [name,prefix,art] of [
  ["dark","",[255,255,255]],["light",':root[data-theme="light"] ',[0,0,0]]
]){
  const theme=nav.split(prefix+".glassNav {")[1].split("}")[0];
  const dock=block((prefix||":root ")+":is(.player,.mobileNav).glass");
  const tint=rgb(prop(theme,"tab-tint")), shine=rgb(prop(theme,"glint-peak"));
  const base=adjustable(dock,"glass-base",1);
  const rail=over([255,255,255],over(base.slice(0,3),art,base[3]),name==="dark"?19/255:0);
  const tinted=over(tint.slice(0,3),rail,tint[3]/255);
  const lit=over([255,255,255],tinted,name==="dark" ? .10 : 0);
  const peak=over(shine.slice(0,3),lit,name==="dark"?shine[3]/255:0);
  const ratio=Math.min(...[prop(theme,"tab-ink"),prop(dock,"glass-secondary")].map(ink=>contrast(rgb(ink),peak)));
  assert.ok(ratio>=4.5,`lens ${name} contrast ${ratio}`);
  console.log(`Moving lens ${name} worst modeled contrast: ${ratio.toFixed(2)}:1`);
}
