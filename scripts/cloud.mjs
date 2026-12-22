// Cloudflare CLI uses the owner's existing login. This script never reads a secret.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {randomUUID} from "node:crypto";
process.chdir(fileURLToPath(new URL("../",import.meta.url)));
const [command,option]=process.argv.slice(2);
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const write=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+"\n",{mode:0o600});
const config=".aura/worker.json", out="dist/server/standalone.json";
const gitBuild=command==="git-deploy"||command==="git-check";
const dry=command==="check"||command==="git-check";
function fromBuildEnvironment(){
  // Only non-sensitive resource identifiers belong in Build variables.
  // Secrets are attached to the Worker in Settings → Variables and Secrets.
  const origin=(process.env.AURA_ORIGIN||"").trim().replace(/\/$/,"");
  const databaseId=(process.env.AURA_D1_ID||"").trim();
  if(!/^https:\/\/auramusic\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/.test(origin))
    fail("Cần AURA_ORIGIN trong Settings → Build, dạng https://auramusic.tenban.workers.dev");
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId)||/^0{8}(?:-0{4}){3}-0{12}$/.test(databaseId))
    fail("Cần AURA_D1_ID trong Settings → Build. Dùng Database ID của auramusic-db.");
  // Git deployments use D1 and bundled assets unless a bucket is explicitly selected.
  const bucket=(process.env.AURA_R2_BUCKET||"").trim();
  if(bucket&&!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) fail("Kiểm tra tên kho R2 trong AURA_R2_BUCKET.");
  if(!existsSync("dist/server/wrangler.json")||!existsSync("dist/server/index.js")||!existsSync("dist/client/music/cover-7.webp"))
    fail("Hãy chạy npm run build ở thư mục gốc của bản Git có nhạc mẫu.");
  return {name:"auramusic",vars:{AURA_AUTH_MODE:"google",AURA_ORIGIN:origin},
    d1_databases:[{binding:"DB",database_name:"auramusic-db",database_id:databaseId}],
    ...(bucket?{r2_buckets:[{binding:"BUCKET",bucket_name:bucket}]}:{})};
}
function run(...args){
  const p=spawnSync(process.execPath,args,{stdio:"inherit",env:{...process.env,WRANGLER_SEND_METRICS:"false",WRANGLER_WRITE_LOGS:"false"}});
  if(p.error)throw p.error;
  if(p.status!==0)process.exit(p.status||1);
}
const wrangler=(path,...args)=>run("node_modules/wrangler/bin/wrangler.js",...args,"--config",path);
function fail(message){console.error(message);process.exit(1)}
const labels=["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"];
if(!gitBuild&&!["init","check","deploy","keys","secret","verify","url"].includes(command))
  fail("npm run cloud -- init <tên-miền-con.workers.dev> | keys | secret <TÊN> | deploy | verify | url | check");
if(command==="init"){
  mkdirSync(".aura",{recursive:true});
  if(!existsSync(config)){
    const domain=option?.trim().toLowerCase();
    if(!domain||!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.workers\.dev$/.test(domain))
      fail("Nhập tên miền workers.dev của tài khoản, ví dụ trongmusic.workers.dev, không kèm https://");
    const name="aura-"+randomUUID().slice(0,8);
    write(config,{name,compatibility_date:"2026-05-15",vars:{AURA_ORIGIN:"https://"+name+"."+domain,AURA_AUTH_MODE:"google"}});
  }
  const saved=read(config);
  if(option&&!saved.vars.AURA_ORIGIN.endsWith("."+option.trim().toLowerCase()))fail("Cấu hình đã có tên miền khác. Hãy kiểm tra .aura/worker.json.");
  console.log("Khởi tạo tài nguyên trong tài khoản Cloudflare đang đăng nhập cho",saved.vars.AURA_ORIGIN);
  if(!saved.d1_databases?.length)
    wrangler(config,"d1","create",saved.name+"-db","--location","apac","--binding","DB","--update-config");
  if(!read(config).r2_buckets?.length)
    wrangler(config,"r2","bucket","create",saved.name+"-music","--location","apac","--binding","BUCKET","--update-config");
}
if(!gitBuild&&!dry&&!existsSync(config))fail("Chạy init trước hoặc khôi phục .aura/worker.json từ bản sao lưu của bạn.");
const settings=gitBuild?fromBuildEnvironment():dry?{
  name:"aura-check",vars:{AURA_AUTH_MODE:"google",AURA_ORIGIN:"https://aura-check.example.org"},
  d1_databases:[{binding:"DB",database_name:"aura-check",database_id:"10000000-0000-4000-8000-000000000001"}],
  r2_buckets:[{binding:"BUCKET",bucket_name:"aura-check"}]
}:read(config);
const {name,vars,d1_databases:db,r2_buckets:r2}=settings;
const origin=vars.AURA_ORIGIN;
if((gitBuild?name!=="auramusic":!/^aura-[a-z0-9-]+$/.test(name))||vars.AURA_AUTH_MODE!=="google"||new URL(origin).origin!==origin||
   !origin.startsWith("https://")||db?.[0]?.binding!=="DB"||!db[0].database_id||
   ((!gitBuild||r2!==undefined)&&(r2?.[0]?.binding!=="BUCKET"||!r2[0].bucket_name)))
  fail("Hãy kiểm tra tên Worker, tên miền HTTPS, D1 và R2 trong .aura/worker.json.");
if(command==="keys"||command==="secret"){
  const allowed=[...labels,"YOUTUBE_API_KEY","AURA_MODERATOR_EMAILS","AURA_MODERATOR_IDS","AURA_ADMIN_IDS","AURA_MODERATION_WEBHOOK"];
  if(command==="secret"&&!allowed.includes(option))fail("Tên hợp lệ: "+allowed.join(", "));
  if(!process.stdin.isTTY)fail("Hãy chạy trên terminal cá nhân để nhập khóa ở chế độ ẩn.");
  for(const key of command==="keys"?labels:[option]){
    console.log("Nhập trực tiếp vào Wrangler · "+key);
    wrangler(config,"secret","put",key);
  }
} else if(command==="verify"){
  const check=async(path,body)=>{
    const res=await fetch(origin+"/api/"+path,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"X-Aura":"1","Content-Type":"application/json"},
      ...(body?{method:"POST",body:JSON.stringify(body)}:{})});
    if(!res.ok)throw Error(path+" HTTP "+res.status);
    return res.json();
  };
  const auth=await check("auth/status"),sources=await check("sources"),feed=await check("catalog");
  if(auth.auth!=="google"||auth.sync!==1||!Array.isArray(feed.songs)){console.error("Kiểm tra Google, D1 và phiên bản máy chủ.");process.exitCode=1}
  console.log("Đăng nhập:",auth.auth,"· Danh mục:",feed.songs.length,"bài ở trang đầu");
  if(!sources.youtube)console.log("YouTube chưa bật trên máy chủ này. Chọn 5 rồi 3 để thêm khóa khi cần.");
  else {
    try{
      const result=await check("sources/youtube",{q:"Sơn Tùng M-TP"});
      if(result.provider!=="youtube"||!Array.isArray(result.items)||!result.items.length)throw Error("Không nhận được bài nào");
      console.log("YouTube trả về",result.items.length,"kết quả.");
    }catch(e){console.error("YouTube",e.message);process.exitCode=1}
  }
}else if(command!=="url"){
  if(!gitBuild&&read("package.json").name!=="aura-worker-installer"){
    run("scripts/local-demo.mjs");
    run("scripts/run-framework.mjs","build");
  }
  const base=read("dist/server/wrangler.json");
  const cfg={name,main:base.main,compatibility_date:base.compatibility_date,compatibility_flags:base.compatibility_flags,
    no_bundle:true,rules:base.rules,assets:base.assets,workers_dev:true,preview_urls:false,
    observability:{enabled:false},vars:{AURA_AUTH_MODE:"google",AURA_ORIGIN:origin},
    d1_databases:[{...db[0],migrations_dir:"../../drizzle"}],...(r2?{r2_buckets:r2}:{})};
  if(!r2)console.log("AURA cá nhân · D1 và nhạc có sẵn · Không dùng R2.");
  write(out,cfg);
  wrangler(out,"deploy","--dry-run","--outdir",".aura-preview");
  if(dry){
    wrangler(out,"d1","migrations","apply","DB","--local","--persist-to",".wrangler/independent-test");
    console.log("Đã kiểm tra bản dựng và D1 cục bộ. Không triển khai từ xa.");
    process.exit(0);
  }
  wrangler(out,"d1","migrations","apply","DB","--remote");
  wrangler(out,"deploy","--keep-vars");
}
console.log("\nURL web để mở trên điện thoại",origin,"\nAuthorized redirect URIs (dán nguyên dòng tiếp theo vào Google Cloud)\n"+origin+"/api/auth/callback");
