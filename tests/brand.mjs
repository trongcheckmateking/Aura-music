import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import sharp from "sharp";

const read=path=>readFileSync(path,"utf8");

test("Launch icons are opaque black, with the mint A inside the Android mask",async()=>{
  const manifest=JSON.parse(read("public/manifest.webmanifest"));
  const touch="/pwa/aura-180.png";
  assert.ok(read("app/layout.tsx").includes(touch));
  const paths=[...manifest.icons,{src:touch,sizes:"180x180",purpose:"any"}];
  assert.equal(paths.filter(icon=>icon.purpose==="maskable").length,1);
  for(const icon of paths){
    assert.ok(read("public/sw.js").includes(icon.src));
    const {data,info:{width,height}}=await sharp("public"+icon.src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(width+"x"+height,icon.sizes);
    let points=0,radius=0;
    for(let i=0;i<data.length;i+=4){
      assert.equal(data[i+3],255);
      if(data[i+1]<=8)continue;
      if(data[i+1]>data[i] && data[i+1]>data[i+2])points++;
      const x=i/4%width, y=Math.floor(i/4/width);
      radius=Math.max(radius,Math.hypot((x+.5)/width-.5,(y+.5)/height-.5));
    }
    assert.ok(points>.14*width*height,icon.src);
    assert.ok(radius<(icon.purpose==="maskable" ? .4 : .5),icon.src);
  }
});

test("Tab icon and both header themes use the same supplied alpha silhouette offline",async()=>{
  const mark=read("public/pwa/mark.svg");
  const data=mark.match(/data:image\/png;base64,([^"]+)/)?.[1];
  assert.ok(data && read("public/favicon.svg").includes(data));
  const {hasAlpha,width}=await sharp(Buffer.from(data,"base64")).metadata();
  assert.ok(hasAlpha && width>=100);
  assert.ok(read("public/sw.js").includes('"/pwa/mark.svg"'));
  assert.ok(read("public/pwa/offline.html").includes('class="auraMark"'));
  for(const path of ["app/globals.css","public/pwa/offline.css"]){
    const css=read(path);
    assert.ok(css.includes('url("/pwa/mark.svg")'));
    assert.match(css,/data-theme="light"\] \.auraMark\s*\{[^}]+#00684e[^}]+mask:/);
  }
});
