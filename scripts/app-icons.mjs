// Package an approved transparent square logo at PWA and header sizes.
// Run from the project root with node scripts/app-icons.mjs /path/to/logo.png
import sharp from "sharp";
import {writeFile} from "node:fs/promises";

const source=process.argv[2];
if(!source)throw new Error("Thiếu đường dẫn PNG của AURA.");
const image=sharp(source);
const {format,width,height,hasAlpha}=await image.metadata();
if(format!=="png"||width!==height||width<512||!hasAlpha)throw new Error("Cần PNG vuông nền trong suốt, từ 512 px.");
const mint=await image.clone().resize(144).png({compressionLevel:9}).toBuffer();
const embedded="data:image/png;base64,"+mint.toString("base64");
const svg=(tile)=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 144 144" width="144" height="144">'+
  (tile?'<rect width="144" height="144" rx="35" fill="black"/>':"")+
  '<image xlink:href="'+embedded+'" width="144" height="144"/></svg>\n';
await writeFile("public/pwa/mark.svg",svg(false));
await writeFile("public/favicon.svg",svg(true));

for(const [size,safe] of [[180,false],[192,false],[512,false],[512,true]]){
  // Keep the mark inside the maskable safe circle. Tests check the actual
  // non-black pixels rather than assuming a particular launcher icon shape.
  const inset=Math.round(size*(safe ? .17 : .075));
  const logo=await image.clone().resize(size-2*inset).png().toBuffer();
  await sharp({create:{width:size,height:size,channels:3,background:"#000"}})
    .composite([{input:logo,top:inset,left:inset}]).removeAlpha()
    .png({compressionLevel:9}).toFile("public/pwa/aura-"+(safe?"maskable-":"")+size+".png");
}
