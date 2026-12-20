import {normalize,type Song} from "./music.ts";

export const MAX_LIST_BYTES=512*1024;
export const MAX_LIST_ROWS=100;
export type RequestRow={title:string,artist:string,duration?:number};
export type Match={entry:RequestRow,choices:Song[],selected?:Song};

function cells(text:string,delimiter:string){
  const result:string[][]=[];
  let row:string[]=[],buffer="",quoted=false;
  for(let i=0;i<=text.length;i++){
    const c=text[i]??"\n";
    if(c==='"'){
      if(quoted&&text[i+1]==='"'){buffer+='"';i++}
      else if(quoted||!buffer.trim())quoted=!quoted;
      else buffer+=c;
    }else if(!quoted&&(c===delimiter||c==="\n")){
      row.push(buffer.trim());
      buffer="";
      if(row.length>128)throw Error("columns");
      if(c==="\n"){
        if(row.some(Boolean))result.push(row);
        if(result.length>MAX_LIST_ROWS+1)throw Error("rows");
        row=[];
      }
    }else buffer+=c;
  }
  if(quoted)throw Error("quotes");
  return result;
}
export function parsePlaylist(raw:string):RequestRow[]{
  if(raw.length>MAX_LIST_BYTES)throw Error("size");
  const text=raw.replace(/\r\n?/g,"\n").trim();
  const header=text.split("\n",1)[0]||"";
  const separator=header.includes("\t")?"\t":header.includes(";")?";":",";
  // Pasted lines can contain commas in both titles and artist names.
  const plain=/\s[-–—]\s/.test(header)&&!header.startsWith('"')&&!header.includes("\t");
  const rows=cells(text,plain?"\u0000":separator);
  const keys=(rows[0]||[]).map(normalize);
  const title=keys.findIndex(k=>["track name","track title","title","name","song","ten bai hat","bai hat","ten bai"].includes(k));
  const artist=keys.findIndex(k=>["artist name s","artist name","artist names","artist s","artist","artists","track artist","track artist s","track artists","nghe si","ca si"].includes(k));
  const ms=keys.findIndex(k=>["duration ms","track duration ms","durationms"].includes(k));
  const sec=keys.findIndex(k=>["duration","duration s","duration seconds","time","thoi luong"].includes(k));
  if(title>=0)rows.shift();
  if(!rows.length||rows.length>MAX_LIST_ROWS)throw Error("rows");
  return rows.map(row=>{
    let name=row[title>=0?title:0]||"",who=row[title>=0?artist:1]||"";
    if(title<0 && row.length===1){
      const split=name.match(/^(.+?)\s+[-–—]\s+(.+)$/);
      if(split){name=split[1].trim();who=split[2].trim()}
    }
    if(!name||name.length>256||who.length>256)throw Error("text");
    let duration:number|undefined;
    if(title>=0){
      const length=row[ms>=0?ms:sec];
      if(length){
        duration=ms>=0?Number(length)/1000:length.split(":").reduce((v,n)=>v*60+Number(n),0);
        if(!Number.isFinite(duration)||duration<=0)duration=undefined;
      }
    }
    return {title:name,artist:who,duration};
  });
}

export function matchPlaylist(rows:RequestRow[],catalog:Song[]):Match[]{
  const byTitle=new Map<string,Song[]>();
  for(const song of catalog){
    const key=normalize(song.title);
    const group=byTitle.get(key)??[];
    group.push(song);
    byTitle.set(key,group);
  }
  return rows.map(entry=>{
    const artist=normalize(entry.artist);
    const choices=byTitle.get(normalize(entry.title))??[];
    const exact=choices.filter(s=>!entry.artist||!!artist&&(normalize(s.name)===artist||normalize(s.handle)===artist));
    const timed=entry.duration===undefined?exact:exact.filter(s=>Math.abs(s.duration-entry.duration!)<=3);
    // Only choose a unique match that agrees with all supplied identifiers.
    return {entry,choices,selected:timed.length===1?timed[0]:undefined};
  });
}

export function picked(rows:Match[]){
  const seen=new Set<string>();
  return rows.flatMap(({selected:s})=>{
    if(!s||seen.has(s.id))return [];
    seen.add(s.id);
    return [s];
  });
}
