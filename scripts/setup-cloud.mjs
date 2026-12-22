import {spawnSync} from "node:child_process";
import {createInterface} from "node:readline/promises";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,basename} from "node:path";
const folder=dirname(fileURLToPath(import.meta.url));
process.chdir(basename(folder)==="scripts"?dirname(folder):folder);
if(+process.versions.node.split(".")[0]<22)throw Error("Hãy cài Node.js 24 từ https://nodejs.org/");
const ask=async q=>{
  const reader=createInterface({input:process.stdin,output:process.stdout});
  try{return (await reader.question(q+" ")).trim()}finally{reader.close()}
};
function node(...args){
  const result=spawnSync(process.execPath,args,{stdio:"inherit",env:{...process.env,WRANGLER_SEND_METRICS:"false",WRANGLER_WRITE_LOGS:"false"}});
  if(result.error)throw result.error;
  return result.status===0;
}
function cloud(...args){return node("scripts/cloud.mjs",...args)}
console.log("\nAURA Music 1.4.1  ·  Kết nối web và Android\n");
if(!existsSync("node_modules/wrangler/bin/wrangler.js")){
  console.log("Cài công cụ triển khai Cloudflare theo package-lock.json…");
  const result=spawnSync("npm",["ci","--no-fund","--no-audit"],{shell:process.platform==="win32",stdio:"inherit"});
  if(result.status!==0)process.exit(1);
}
if(process.argv[2]==="--check"){process.exit(cloud("check")?0:1)}
while(true){
  const exists=existsSync(".aura/worker.json");
  console.log("\n1   Đăng nhập Cloudflare bằng trình duyệt");
  console.log("2   "+(exists?"Tiếp tục thiết lập máy chủ hoặc triển khai lại":"Tạo máy chủ và triển khai web công khai"));
  console.log("3   Xem URL web và địa chỉ chuyển hướng đăng nhập Google");
  console.log("4   Nhập bốn thông tin cho Google, YouTube và Jamendo");
  console.log("5   Cấu hình riêng một mục hoặc thêm Gmail người kiểm duyệt");
  console.log("6   Thử kết nối và tìm một lần trên mỗi nguồn đã bật");
  console.log("7   Kiểm tra gói trên máy, không đưa lên mạng");
  console.log("0   Thoát\n");
  const choice=await ask("Chọn số rồi nhấn Enter ›");
  if(choice==="0")break;
  if(choice==="1")node("node_modules/wrangler/bin/wrangler.js","login");
  if(choice==="2"){
    const domain=exists?"":await ask("Tên miền tài khoản ở Workers & Pages, ví dụ trongmusic.workers.dev ›");
    if(!exists && !domain)continue;
    console.log("Sẽ tạo hoặc cập nhật Worker công khai, D1 và R2 riêng tư. Có thể phát sinh phí theo mức dùng. Kiểm tra đúng tài khoản Cloudflare trước khi tiếp tục.");
    if((await ask("Gõ AURA để triển khai ›"))!=="AURA")continue;
    if(cloud("init",domain))console.log("Lưu lại thư mục .aura để cập nhật đúng máy chủ về sau.");
  }
  if(choice==="3")cloud("url");
  if(choice==="4"){
    console.log("Thứ tự nhập là Google Client ID, Google Client Secret, YouTube API key và Jamendo Client ID. Chỉ nhập vào lời nhắc của Wrangler.");
    cloud("keys");
  }
  if(choice==="5"){
    const names=["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","YOUTUBE_API_KEY","JAMENDO_CLIENT_ID","AURA_MODERATOR_EMAILS","AURA_ADMIN_IDS"];
    names.forEach((n,i)=>console.log(i+1,n));
    const pick=names[Number(await ask("Chọn số của mục cần nhập ›"))-1];
    if(pick)cloud("secret",pick);
  }
  if(choice==="6")cloud("verify");
  if(choice==="7")cloud("check");
}
