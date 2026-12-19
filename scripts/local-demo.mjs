// Offline development fixtures. No site access, accounts or original media required.
import {mkdirSync,existsSync,readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("../",import.meta.url)));
mkdirSync(".openai",{recursive:true});
if(!existsSync(".openai/hosting.json")) {
  writeFileSync(".openai/hosting.json", JSON.stringify({project_id:"local-only",d1:"DB",r2:"BUCKET"},null,2)+"\n",{flag:"wx"});
}
mkdirSync("public/music",{recursive:true});
const songs=JSON.parse(readFileSync("public/pwa/playlist.json","utf8"));
function generate(file,args,pcm) {
  if(!existsSync(file)) execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-n",...args,file],{input:pcm});
}
function sample(track, offset){
  const file="public"+track.source;
  if(existsSync(file)) return;
  const rate=44100;
  const notes=[0,4,7,12,9,7,4,2],b=0.39+offset*.03;
  const pcm=Buffer.alloc(rate*track.duration*2);
  for(let i=0;i<pcm.length/2;i++){
    const time=i/rate, beat=Math.floor(time/b),t=time-beat*b;
    const hz=196*2**((notes[(beat+offset)%notes.length]+offset)/12);
    const angle=2*Math.PI*hz*t;
    const envelope=Math.min(1,t*90,(b-t)*80)*Math.exp(-4*t);
    pcm.writeInt16LE(Math.round(3400*envelope*(Math.sin(angle)+.17*Math.sin(2*angle))),2*i);
  }
  generate(file,["-f","s16le","-ar",String(rate),"-ac","1","-i","pipe:0","-ac","2",
    ...(track.format==="FLAC"?["-c:a","flac","-sample_fmt","s16"]:["-c:a","libmp3lame","-b:a","320k"])],pcm);
}
const colors=["16473c","70222e","0b5c8e","6a3582","962f14","376b97","673044","154049","564878"];
for(const [i,song] of songs.entries()){
  generate("public"+song.cover,["-f","lavfi","-i","color=c=0x"+colors[i]+":s=640x640","-frames:v","1"]);
  sample(song,i);
}
generate("public/highlands.webp",["-f","lavfi","-i","color=c=0x184539:s=1440x720","-frames:v","1"]);
console.log("AURA local demo is ready.");
