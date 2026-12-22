import {test} from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,mkdirSync,mkdtempSync,writeFileSync,rmSync,existsSync} from "node:fs";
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
