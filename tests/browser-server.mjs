// This disposable fixture server only binds to loopback and has no external credentials.
import {Miniflare} from "miniflare";
import {globSync,readFileSync} from "node:fs";
import {createServer} from "node:http";
import {randomUUID} from "node:crypto";
const personal=process.argv.includes("--personal");
const modules=["dist/server/index.js",...globSync("dist/server/**/*.js").filter(x=>x!=="dist/server/index.js")];
const mf=new Miniflare({modules:modules.map(path=>({type:"ESModule",path})),compatibilityFlags:["nodejs_compat"],
  d1Databases:["DB"],r2Buckets:personal?[]:["BUCKET"],compatibilityDate:"2026-03-01", bindings:{AURA_AUTH_MODE:"sites",AURA_MODERATOR_IDS:"fixture",AURA_ADMIN_IDS:"fixture"}});
const db=await mf.getD1Database("DB");
for(const f of globSync("drizzle/*.sql").sort())for(const s of readFileSync(f,"utf8").split("--> statement-breakpoint")){
  if(s.trim())await db.prepare(s.trim()).run();
}
await db.prepare("INSERT INTO artists(uid,name,handle,keywords,created) VALUES('fixture','Người nghe','listener','nguoi nghe',1),('testartist','Nhạc thử','nhacthu','nhac thu',1),('artist2','Bình Minh','binhminh','binh minh',1)").run();
if(!personal){
  const r2=await mf.getR2Bucket("BUCKET");
  const media=readFileSync("public/music/t0.flac");
  for(let i=0;i<3;i++){
    const id=randomUUID();
    await r2.put("audio/"+id,media);
    await db.prepare(`INSERT INTO songs(id,owner,title,keywords,genre,mood,bytes,duration,format,created,published,rights_at,moderation,lossless_verified)
      VALUES(?,?,?,?,?, ?,?,38,'FLAC',1,?,1,'approved',?)`)
      .bind(id,i===2?"artist2":"testartist","Bài thử "+i,"bai thu "+i,i?"Indie":"Bolero",i?"Vui vẻ":"Thư giãn",media.length,5-i,i?0:1).run();
    await db.prepare("UPDATE songs SET album=? WHERE id=?").bind("Màu của đêm",id).run();
  }
}
const origin="http://127.0.0.1:8764";
const mime={js:"text/javascript",css:"text/css",html:"text/html",png:"image/png",flac:"audio/flac",mp3:"audio/mpeg",webp:"image/webp",svg:"image/svg+xml",woff:"font/woff",wasm:"application/wasm",webmanifest:"application/manifest+json",json:"application/json"};
const staticFiles=new Set(globSync("dist/client/**/*",{withFileTypes:true}).filter(x=>x.isFile()).map(f=>(f.parentPath+"/"+f.name).split("dist/client")[1]));
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,origin).pathname;
    if(staticFiles.has(path)){
      const data=readFileSync("dist/client"+path);
      res.writeHead(200,{"Content-Type":mime[path.split(".").pop()]||"application/octet-stream","Content-Length":data.length});
      return res.end(data);
    }
    const data=[];
    for await(const part of req)data.push(part);
    const headers=new Headers(req.headers);
    for(const name of ["connection","content-length","accept-encoding","host"])headers.delete(name);
    if(headers.get("x-test-guest")==="1")headers.delete("oai-authenticated-user-id");
    else headers.set("oai-authenticated-user-id","fixture");
    const r=await mf.dispatchFetch(origin+req.url,{method:req.method,headers,body:data.length?Buffer.concat(data):undefined});
    const out=new Headers(r.headers);
    for(const name of ["content-encoding","transfer-encoding"])out.delete(name);
    res.writeHead(r.status,Object.fromEntries(out));res.end(Buffer.from(await r.arrayBuffer()));
  }catch(e){console.error(e.message);res.writeHead(500);res.end()}
});
server.listen(8764,"127.0.0.1",()=>console.log("Fixture ready",origin,staticFiles.size));
const stop=async()=>{server.close();await mf.dispose();process.exit()};
process.on("SIGINT",stop);process.on("SIGTERM",stop);
