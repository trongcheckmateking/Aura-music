import assert from "node:assert/strict";
import { globSync,readFileSync } from "node:fs";

export async function upgradeFixture(db,mf,production){
  const dir=production?"dist/.openai/drizzle":"drizzle";
  const files=globSync(dir+"/*.sql").sort();
  assert.ok(files.length>=9);
  for(const file of files){
    const name=file.split("/").pop();
    const sql=readFileSync(file,"utf8");
    if(name<"0003")assert.equal(sql,readFileSync("drizzle/"+name,"utf8"));
    for(const statement of sql.split("--> statement-breakpoint")){
      if(!statement.trim())continue;
      if(production && name>="0003"){
        assert.match(statement.replace(/^\s*--[^\n]*/gm,"").trim(),/^(CREATE|ALTER)\b/i);
      }
      await db.prepare(statement.trim()).run();
    }
    if(name==="0001_music.sql"){
      await db.prepare("INSERT INTO artists(uid,handle,name,keywords,created) VALUES(?,?,?,?,?)").bind("legacy-user","legacysinger","Legacy Singer","legacy singer",1).run();
      await db.prepare("INSERT INTO songs(id,owner,title,keywords,genre,bytes,duration,format,created,published,rights_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind("legacy-track","legacy-user","Legacy Song","legacy song","Lo-fi",100,8,"FLAC",1,2,1).run();
    }
    if(name==="0002_safety.sql"){
      await db.prepare("INSERT INTO moderation_events(track,action,reason,created) VALUES('legacy-track','approve','private note',2)").run();
    }
  }
  // Serve concurrent first reads as on a new deployment. The migration
  // must finish before either caller can see the new search index.
  const query=async()=>{
    const res=await mf.dispatchFetch("https://test.local/api/catalog?q=leg%20sin");
    assert.equal(res.status,200);
    assert.equal((await res.json()).songs[0]?.id,"legacy-track");
  };
  await Promise.all([query(),query(),query()]);
  assert.equal(await db.prepare("SELECT used FROM storage_state").first("used"),100,"existing tracks backfilled once");
  const audit=await db.prepare("SELECT * FROM audit_log WHERE track='legacy-track'").all();
  assert.equal(audit.results.length,1);
  assert.equal(audit.results[0].action,"approve");
  assert.doesNotMatch(JSON.stringify(audit.results),/private note|legacy-user/);
  assert.equal(await db.prepare("SELECT count(*) n FROM song_search").first("n"),1);
  assert.equal(await db.prepare("SELECT count(*) n FROM app_secret WHERE length(salt)=64").first("n"),1);
  console.log("PASS upgrade from 0002, concurrent readiness, original rights, FTS and storage counts");
}
