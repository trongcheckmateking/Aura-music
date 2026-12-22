// Original instrumental clips and artwork for the offline edition. No input media or network.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('./app/src/main/assets/', import.meta.url)));
mkdirSync('music', {recursive: true});
const tracks = JSON.parse(readFileSync('collection.json','utf8'));
const tau = 2 * Math.PI, rate = 44100;
const clamp = x => Math.min(1, Math.max(0, x));
function encode(path, args, input) {
  execFileSync('ffmpeg', ['-v','error','-n', ...args, path], {input});
}
// A four-bar phrase with electric keys, changing voicings, a plucked counterline and echo.
function play(track, k) {
  const path = '.' + track.source;
  if (existsSync(path)) return;
  const n = rate * track.duration;
  const l = new Float32Array(n), r = new Float32Array(n);
  const base = [48, 50, 53, 45, 51, 55, 46, 52, 49][k];
  const b = 60 / [78, 86, 68, 114, 81, 100, 72, 94, 76][k];
  const chords = [[0,4,7,11,14], [-3,0,4,7,12], [-7,-3,0,4,7], [-5,-1,2,7,9], [-10,-7,-3,0,4]];
  const seq = [[2,3,0,1],[1,2,0,3],[0,2,4,3],[1,0,2,3],[0,3,1,2]][k%5];
  const motif = [2,4,3,2,1,2,0,3,4,2,1,3];
  function note(start, key, vol, dur, pan, attack, decay) {
    const from = Math.round(start * rate), until = Math.min(n,from+Math.floor(dur*rate));
    const w = tau * 440 * 2 ** ((base+key-69)/12) / rate;
    const fall = Math.exp(-decay / rate);
    for (let i=from, gain=vol; i<until; i++, gain*=fall) {
      const j=i-from, a=w*j;
      const env = gain * Math.min(1,j/(attack*rate),(until-i)/(.24*rate));
      const s = env * (Math.sin(a)+.18*Math.sin(2.003*a)+.061*Math.sin(3*a));
      l[i]+=s*(1-pan); r[i]+=s*(1+pan);
    }
  }
  for (let bar=0; bar*4*b<track.duration-1.4; bar++) {
    const t=bar*4*b, c=chords[seq[bar%4]];
    note(t,c[0]-12,.21,3.95*b,0,.055,.56);
    for (let i=0; i<4; i++)
      note(t+.032*i,c[i]+(i===0?12:0),.092,4.6*b,i*.22-.34,.11+.01*k,.49);
    for (let i=0; i<8; i++) {
      if ((i+bar+k)%5===1 || (k===2 && i%2===1)) continue;
      const degree=motif[(i+bar*3+k)%motif.length];
      note(t+b*(i*.5+(i%2)*.043),c[degree]+12,.143*(i%2?.64:1),2.5*b,
           .32*Math.sin(i+bar+k),.008,k===2?1.5:2.32);
    }
  }
  const pcm=Buffer.alloc(n*4), d=Math.round(.75*b*rate);
  for (let i=0;i<n;i++) {
    if (i>d) {l[i]+=.23*r[i-d]; r[i]+=.23*l[i-d];}
    const env=Math.min(1,i/(rate*.35),(n-i)/(rate*2.6));
    pcm.writeInt16LE(Math.round(30000*env*Math.tanh(l[i]*1.46)),4*i);
    pcm.writeInt16LE(Math.round(30000*env*Math.tanh(r[i]*1.46)),4*i+2);
  }
  encode(path,['-f','s16le','-ar',String(rate),'-ac','2','-i','pipe:0',
    ...(track.format==='FLAC'?['-c:a','flac']:['-c:a','libmp3lame','-b:a','320k'])],pcm);
}

const palettes = [
  ['193444','f4e7ae','466d55','081e28'], ['333866','f9afab','803555','220d31'],
  ['0f2e56','74f0ec','1f5a8b','071330'], ['271c69','ffb7ee','9541b6','190b35'],
  ['834654','ffd07c','cf6047','361738'], ['114e61','ccf8db','529a6f','0a2932'],
  ['241c4a','ffa793','a12e48','26142b'], ['202853','a3d8ed','525f93','090d27'],
  ['482864','ffd1af','9b6091','211c47']
];
function landscape(path,k,w,h) {
  if (existsSync(path)) return;
  const [sky,light,hill,shadow]=palettes[k].map(c=>c.match(/../g).map(x=>parseInt(x,16)));
  const rgb=Buffer.alloc(w*h*3);
  let seed=41+k, j=0;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const u=x/w,v=y/h;
    const dx=(u-(w===h?.3+.2*(k%3):.74))*w/h, dy=v-.35-.037*Math.sin(k);
    const radius=Math.hypot(dx,dy), sun=radius<.12+.047*Math.cos(k);
    const glow=clamp(.15+.8*v+.3*Math.exp(-radius*4));
    let layer=-1,edge=0;
    for(let z=0;z<6;z++) {
      const ux=x/h, phase=k*5+z*9;
      const ridge=.47+z*.089+.086*Math.sin(4*ux+phase)+.032*Math.cos(11*ux+z)
        +.012*Math.sin(45*ux+phase)+.003*Math.sin(114*ux+z);
      if(v>ridge){layer=z; edge=v-ridge;}
    }
    seed=(1664525*seed+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*13;
    for (let c=0;c<3;c++) {
      let channel=sky[c]*(1-glow)+light[c]*glow;
      if(sun)channel=light[c]*.43+145;
      if(layer>=0) {
        const z=layer*.19;
        const mist=clamp((.5-layer*.09)*Math.exp(-edge*4));
        channel=(hill[c]*(1-z)+shadow[c]*z)*(1-mist)+light[c]*mist;
      }
      rgb[j++]=Math.round(255*clamp((channel+grain)/255));
    }
  }
  encode(path,['-f','rawvideo','-pixel_format','rgb24','-video_size',w+'x'+h,'-i','pipe:0','-frames:v','1','-quality','91'],rgb);
}
landscape('highlands.webp',0,1360,740);
for (const [k,t] of tracks.entries()) {landscape('.'+t.cover,k,640,640); play(t,k);}
