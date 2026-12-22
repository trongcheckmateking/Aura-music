import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bindClarity,defaultClarity} from "../app/clarity.ts";

function bindings(t){
  const frames=new Map(),commits=[];
  let writes=0,ticket=0;
  const win=new EventTarget();
  win.setTimeout=setTimeout;
  for(const [name,value] of Object.entries({
    window:win,
    requestAnimationFrame:fn=>{frames.set(++ticket,fn);return ticket},
    cancelAnimationFrame:id=>frames.delete(id)
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const style=()=>({
    setProperty(k,v){this[k]=v},
    removeProperty(k){delete this[k]}
  });
  const input=Object.assign(new EventTarget(),{style:style(),setAttribute(k,v){this[k]=v}});
  const readout={textContent:"82%"}, preview={style:style()};
  const header={style:style()},player={style:style()},nav={style:style()},caption={style:style()};
  const dialog={style:style()},mixPlate={style:style()};
  const surfaces=[preview,header,player,nav,caption,dialog,mixPlate];
  const dispose=bindClarity(input,readout,surfaces,defaultClarity,n=>commits.push(n));
  const event=(type,obj=input)=>obj.dispatchEvent(new Event(type));
  const move=value=>{input.valueAsNumber=value;event("input")};
  const paint=()=>{
    for(const [i,fn] of frames){frames.delete(i);writes++;fn()}
  };
  t.after(dispose);
  return {frames,surfaces,commits,win,event,input,readout,preview,move,paint,dispose,writes:()=>writes};
}

test("Live glass follows a fast drag once per frame and persists only on release",t=>{
  const q=bindings(t);
  q.event("pointerdown");
  for(let i=0;i<500;i++)q.move(i/10);
  assert.equal(q.frames.size,1);
  q.paint();
  assert.equal(q.writes(),1);
  assert.equal(q.input.style["--pos"],"49.9%");
  assert.equal(q.readout.textContent,"49.9%");
  for(const surface of q.surfaces)assert.equal(surface.style["--clarity"],String(49.9/100));
  assert.deepEqual(q.commits,[]);
  q.move(93.3);
  q.event("pointerup",q.win);
  q.event("change");
  q.event("blur");
  assert.equal(q.frames.size,0);
  assert.deepEqual(q.commits,[93.3]);
  assert.equal(q.input["aria-valuetext"],"93.3%");
});

test("Keyboard, cancellation, page hide and teardown keep the latest choice",t=>{
  const q=bindings(t);
  q.move(0);q.event("keyup");
  q.event("pointerdown");q.move(76.2);q.event("pointercancel",q.win);
  q.move(100);q.event("pagehide",q.win);
  q.move(50);q.dispose();q.paint();
  q.move(4);q.event("blur");
  assert.equal(q.frames.size,0);
  assert.deepEqual(q.commits,[0,76.2,100,50]);
  for(const surface of q.surfaces)assert.equal(surface.style["--clarity"],undefined);
});

test("Unchanged, disabled or invalid values never write preferences",t=>{
  const q=bindings(t);
  q.move(NaN);q.move(defaultClarity);q.input.disabled=true;q.move(99);
  q.event("blur");
  assert.deepEqual(q.commits,[]);
  assert.equal(q.frames.size,0);
});

test("Lifting a second finger does not commit another pointer's glass drag",t=>{
  const q=bindings(t);
  const fire=(el,type,pointerId)=>el.dispatchEvent(Object.assign(new Event(type),{pointerId}));
  fire(q.input,"pointerdown",44);
  q.move(14.5);
  fire(q.input,"pointerdown",22);
  fire(q.win,"pointerup",22);
  fire(q.input,"lostpointercapture",22);
  assert.deepEqual(q.commits,[]);
  q.move(75.2);
  fire(q.win,"pointerup",44);
  assert.deepEqual(q.commits,[75.2]);
});

test("Neutral glass is separate from full-color covers and custom accents",()=>{
  const read=f=>readFileSync(f,"utf8");
  const glass=read("app/aura-glass.css"), material=read("app/material.css");
  assert.equal(Number(material.match(/--clarity:([\d.]+)/)[1])*100,defaultClarity);
  assert.match(material,/\.edgeImage img\s*\{\s*filter:grayscale\(1\)/);
  assert.doesNotMatch(glass,/\.glassAmbient|\.coverLens/);
  assert.match(glass,/dialog\[open\]:not\(\.materialSettings\)/);
  assert.match(material,/dialog\.materialSettings::backdrop\s*\{[^}]+backdrop-filter:none/);
  assert.match(read("app/discover.css"),/\.coverGlow img\s*\{filter:grayscale\(1\)/);
  assert.doesNotMatch(material,/saturate\(|var\(--(?:chosen|mint)\)/);
  assert.doesNotMatch(material,/\.samplePlate \{--photo-filter:|--photo-shade/);
  assert.doesNotMatch(read("app/discover.css"),/--photo-shade/);
  assert.match(material,/--photo-filter:var\(--glass-filter\)/);
  assert.match(material,/--photo-blend:var\(--glass-base\)/);
  assert.match(read("public/pwa/offline.css"),/backdrop-filter:grayscale\(calc\(1 - var\(--clarity,\.82\)\)\)/);
  assert.match(material,/prefers-reduced-transparency:reduce/);
  assert.match(material,/forced-colors:active/);
});

test("The palette cannot tint the lens or pointer glow",()=>{
  const palette=readFileSync("app/preferences.css","utf8");
  assert.doesNotMatch(palette,/--tab-(tint|ink|halo):|--photo-accent:|\.glassAmbient/);
  assert.doesNotMatch(palette.match(/\.auraSpot \{[^}]+/)[0],/--accent|--chosen|--fg/);
});

test("Theme controls, tracks and reflected highlights stay achromatic",()=>{
  const tokens=readFileSync("app/globals.css","utf8");
  for(const name of ["fg","surface","soft","hover","line","stroke","drop-line","track","dim","control"]){
    const colors=[...tokens.matchAll(new RegExp('--'+name+': #([0-9a-f]{6});','g'))];
    assert.equal(colors.length,2,name);
    for(const [,color] of colors)assert.match(color,/^(..)\1\1$/,name);
  }
  assert.match(readFileSync("app/material.css","utf8"),/\.materialSettings \{--aura-focus:var\(--glass-text\)/);
});

test("Offline cover captions reuse the saved transparency, including zero",()=>{
  const source=readFileSync("public/pwa/offline.js","utf8");
  const init=source.slice(source.indexOf("try {"),source.indexOf("} catch {}")+10);
  const apply=new Function("localStorage","document",init);
  for(const [stored,want] of [["[0,false]","0"],["[83.7,true]",String(83.7/100)],["[100]","1"],["bad",undefined],["[102]",undefined]]){
    const style={setProperty(k,v){this[k]=v}};
    apply({getItem:key=>key==="aura:material"?stored:null},{documentElement:{style}});
    assert.equal(style["--clarity"],want);
  }
  const offline=readFileSync("public/pwa/offline.css","utf8");
  assert.ok(offline.includes("calc(.62 * (1 - var(--clarity,.82)) * (1 - var(--clarity,.82)))"));
  assert.ok(offline.includes("blur(calc((1 - var(--clarity,.82)) * (19px - 17px * var(--clarity,.82))))"));
});
