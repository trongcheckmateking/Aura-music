import {test} from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,mkdirSync,mkdtempSync,writeFileSync,rmSync,existsSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";

test("standalone setup needs no external music credentials to configure Google",t=>{
  const root=mkdtempSync(join(tmpdir(),"aura-setup-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,"scripts"));
  copyFileSync("scripts/cloud.mjs",join(root,"scripts/cloud.mjs"));
  const run=(...args)=>spawnSync(process.execPath,["scripts/cloud.mjs",...args],{cwd:root,encoding:"utf8"});
  assert.notEqual(run("init","https://invalid.test/not-an-account").status,0);
  assert.ok(!existsSync(join(root,".aura/worker.json")));
  const origin="https://aura-demo.owner.workers.dev";
  writeFileSync(join(root,".aura/worker.json"),JSON.stringify({name:"aura-demo",
    vars:{AURA_ORIGIN:origin,AURA_AUTH_MODE:"google"},
    d1_databases:[{binding:"DB",database_id:"placeholder"}],
    r2_buckets:[{binding:"BUCKET",bucket_name:"test"}]}));
  const show=run("url");
  assert.equal(show.status,0,show.stderr);
  assert.equal(show.stdout.trim().split("\n").at(-1),origin+"/api/auth/callback");
  assert.match(run("secret","JAMENDO_CLIENT_ID").stderr,/Tên hợp lệ/);
  writeFileSync(join(root,"stub.mjs"),`
    globalThis.fetch = async url => {
      const body = {"/api/auth/status":{auth:"google",sync:1},"/api/sources":{youtube:false},"/api/catalog":{songs:[]}}[new URL(url).pathname];
      if(!body)throw Error("Unexpected request");
      return Response.json(body);
    };
  `);
  const check=spawnSync(process.execPath,["--import","./stub.mjs","scripts/cloud.mjs","verify"],{cwd:root,encoding:"utf8"});
  assert.equal(check.status,0,check.stderr);
  assert.match(check.stdout,/YouTube chưa bật/);
  assert.doesNotMatch(check.stdout,/jamendo/i);
});

test("Git builds require valid resource IDs and keep Worker secrets out of the config",t=>{
  const root=mkdtempSync(join(tmpdir(),"aura-git-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const dir of ["scripts","dist/server","dist/client/music","node_modules/wrangler/bin"])
    mkdirSync(join(root,dir),{recursive:true});
  copyFileSync("scripts/cloud.mjs",join(root,"scripts/cloud.mjs"));
  writeFileSync(join(root,"dist/server/wrangler.json"),JSON.stringify({main:"index.js"}));
  writeFileSync(join(root,"dist/server/index.js"),"");
  writeFileSync(join(root,"dist/client/music/cover-7.webp"),"");
  // Only record arguments. Never use the real Wrangler in this test.
  const calls=join(root,"calls");
  writeFileSync(join(root,"node_modules/wrangler/bin/wrangler.js"),
    'require("node:fs").appendFileSync("calls",process.argv.slice(2).join(" ")+"\\n");');
  const origin="https://auramusic.example.workers.dev",id="10000000-0000-4000-8000-000000000001";
  const run=(args={},command="git-check")=>spawnSync(process.execPath,["scripts/cloud.mjs",command],{
    cwd:root,encoding:"utf8",env:{AURA_ORIGIN:origin+"/",AURA_D1_ID:id,
      GOOGLE_CLIENT_SECRET:"secret-marker",YOUTUBE_API_KEY:"key-marker",...args}});
  for(const invalid of [{AURA_ORIGIN:""},{AURA_ORIGIN:origin+"/login"},{AURA_ORIGIN:"https://other.example.workers.dev"},
    {AURA_D1_ID:""},{AURA_D1_ID:"00000000-0000-0000-0000-000000000000"},{AURA_R2_BUCKET:"wrong/name"}])
    assert.notEqual(run(invalid,"git-deploy").status,0);
  assert.ok(!existsSync(calls));
  const check=run();
  assert.equal(check.status,0,check.stderr);
  const json=readFileSync(join(root,"dist/server/standalone.json"),"utf8");
  assert.doesNotMatch(json,/secret-marker|key-marker/);
  const cfg=JSON.parse(json);
  assert.equal(cfg.name,"auramusic");
  assert.deepEqual(cfg.vars,{AURA_ORIGIN:origin,AURA_AUTH_MODE:"google"});
  assert.deepEqual(cfg.d1_databases,[{binding:"DB",database_name:"auramusic-db",database_id:id,migrations_dir:"../../drizzle"}]);
  assert.ok(!("r2_buckets" in cfg));
  const lines=()=>readFileSync(calls,"utf8").trim().split("\n");
  assert.equal(lines().length,2);
  assert.match(lines()[0],/^deploy --dry-run /);
  assert.match(lines()[1],/^d1 migrations apply DB --local /);
  const publish=run({},"git-deploy");
  assert.equal(publish.status,0,publish.stderr);
  assert.equal(lines().length,5);
  assert.match(lines()[2],/^deploy --dry-run /);
  assert.match(lines()[3],/^d1 migrations apply DB --remote /);
  assert.match(lines()[4],/^deploy --keep-vars /);
  const saved=()=>JSON.parse(readFileSync(join(root,"dist/server/standalone.json"),"utf8"));
  assert.ok(!("r2_buckets" in saved()));
  assert.doesNotMatch(lines().join(" "),/\br2\b/);
  assert.equal(run({AURA_R2_BUCKET:"auramusic-music"}).status,0);
  assert.deepEqual(saved().r2_buckets,[{binding:"BUCKET",bucket_name:"auramusic-music"}]);
  assert.equal(run({AURA_R2_BUCKET:" "}).status,0);
  assert.ok(!("r2_buckets" in saved()),"do not reuse a stale bucket");
});
