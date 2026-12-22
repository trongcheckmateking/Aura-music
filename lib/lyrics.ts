export const MAX_LRC_BYTES=128*1024;
export type Word={at:number,text:string};
export type Line={at:number,text:string,words:Word[]};
const lineTime=/^\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/;
const wordTime=/<(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?>/g;
const time=(match:RegExpMatchArray)=>Number(match[1])*60+Number(match[2])+Number("0."+(match[3]||0));

export function parseLyrics(input:string):Line[] {
  if(input.length>MAX_LRC_BYTES)throw Error("size");
  const offset=Number(input.match(/\[offset:\s*([+-]?\d{1,6})\s*\]/i)?.[1]||0)/1000;
  const lines:Line[]=[];
  let glyphs=0;
  for(const row of input.replace(/^\uFEFF/,"").split(/\r\n?|\n/)){
    let content=row.trim();
    const stamps:number[]=[];
    let tag;
    while((tag=lineTime.exec(content))){
      if(stamps.length>=64)throw Error("tags");
      stamps.push(time(tag));
      content=content.slice(tag[0].length).trimStart();
    }
    if(!stamps.length)continue;
    const cues=Array.from(content.matchAll(wordTime));
    const text=content.replace(wordTime,"").trim();
    if(!text)continue;
    glyphs+=content.length*stamps.length;
    if(glyphs>MAX_LRC_BYTES || cues.length>128 || lines.length+stamps.length>1000)throw Error("size");
    for(const stamp of stamps){
      const words:Word[]=[];
      if(cues.length){
        const prefix=content.slice(0,cues[0].index);
        if(prefix)words.push({at:stamp-offset,text:prefix});
        for(const [i,cue] of cues.entries()){
          const part=content.slice(cue.index+cue[0].length,cues[i+1]?.index);
          if(part)words.push({at:time(cue)+stamp-stamps[0]-offset,text:part});
        }
      }
      lines.push({at:stamp-offset,text,words});
    }
  }
  return lines.sort((a,b)=>a.at-b.at);
}

// Positive LRC offset advances the lyrics. A positive user delay holds them back.
export function activeAt(lines:readonly {at:number}[],time:number,delay=0) {
  let lo=0,hi=lines.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(lines[mid].at<=time-delay)lo=mid+1;
    else hi=mid;
  }
  return lo-1;
}
