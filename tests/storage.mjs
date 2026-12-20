import assert from "node:assert/strict";

// Miniflare owns both bindings. Size probes reserve drafts, never allocate GB.
export async function testStorage({db,mf,req,form,pic,analyticsDown}){
  const r2=await mf.getR2Bucket("BUCKET");
  for(const user of ["quota1","quota2"])await req(user,"profile","POST",{name:user,handle:user});
  const usage=()=>req("owner","admin/usage");
  const held=()=>db.prepare("SELECT used FROM storage_state").first("used");
  const personal=id=>req(id,"quota");
  assert.equal((await req("owner","me")).admin,true);
  for(const actor of [null,"reviewer","quota2"]){
    assert.equal((await req(actor,"me")).admin,false);
    await req(actor,"admin/usage","GET",null,404);
    await req(actor,"admin/inventory","POST",{},404);
    await req(actor,"admin/intake","PATCH",{paused:true},404);
  }
  await req(null,"quota","GET",null,401);
  const first=await usage();
  assert.equal(first.intake,true);
  assert.equal(first.analytics,"ready");
  assert.deepEqual(first.provider,{workers:80500,classA:47,classB:231,unknown:7,reads:148,writes:38});
  assert.equal(JSON.stringify(first).includes("test-analytics-secret"),false);
  assert.equal(JSON.stringify(first).includes("legacy-user"),false);
  assert.ok(first.today.api>0 && first.today.classA>=1);
  analyticsDown(true);
  const back=await usage();
  assert.equal(back.analytics,"error");assert.equal(back.provider,null);
  assert.ok(back.today.api>first.today.api);
  analyticsDown(false);
  const manual=paused=>req("owner","admin/intake","PATCH",{paused});
  await req("owner","admin/intake","PATCH",{paused:true},403,{"sec-fetch-site":"cross-site"});
  await req("owner","admin/intake","PATCH",{paused:"yes"},400);
  await manual(true);
  assert.equal((await personal("quota1")).paused,true);
  await req("quota2","upload","POST",form,409);
  await manual(false);
  const used=await held();
  await req("quota1","upload","POST",{...form,bytes:300000001},400);
  const draft=await req("quota2","upload","POST",{...form,bytes:300000000});
  assert.deepEqual(await personal("quota2"),{used:300000000,remaining:0,drafts:1,paused:false});
  assert.match((await req("quota2","upload","POST",form,409)).error,/300 MB/);
  assert.equal((await personal("quota1")).remaining,300000000);
  await req("quota2","upload/"+draft.id,"DELETE");
  assert.equal(await held(),used);
  const race=async(people,size)=>{
    const results=await Promise.all(people.map(async user=>{
      const res=await mf.dispatchFetch("https://test.local/api/upload",{method:"POST",
        headers:{"x-aura":"1","oai-authenticated-user-id":user},
        body:JSON.stringify({...form,bytes:size})});
      return {status:res.status,user,data:await res.json()};
    }));
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    return results.find(r=>r.status===200);
  };
  const same=await race(["quota2","quota2"],150000001);
  await req("quota2","upload/"+same.data.id,"DELETE");
  // Existing assets plus one entire draft reach exactly the stop line.
  await db.prepare("INSERT INTO storage_objects(object_key,bytes) VALUES('art/fixture',?)")
    .bind(9500000000-used-form.bytes).run();
  const winning=await race(["quota1","quota2"],form.bytes);
  assert.equal(await held(),9500000000);
  assert.equal((await personal(winning.user)).paused,true);
  assert.match((await req("quota1","upload","POST",form,409)).error,/tạm ngưng/);
  await req("quota1","avatar","PUT",pic,409);
  await req(winning.user,"upload/"+winning.data.id+"/cover","PUT",pic,409);
  await manual(false);
  assert.equal((await personal("quota1")).paused,true,"manual reopen cannot override storage cap");
  assert.equal((await usage()).storage.drafts,form.bytes);
  await req(winning.user,"upload/"+winning.data.id,"DELETE");
  assert.equal((await personal("quota1")).paused,false);
  await r2.put("extras/unmanaged",new Uint8Array(157));
  await req("owner","admin/inventory","POST",{});
  const inv=(await usage()).storage;
  assert.equal(inv.external,157);assert.ok(inv.physical>=pic.length+157);
  await req("quota2","upload","POST",form,409);
  await r2.delete("extras/unmanaged");
  await req("owner","admin/inventory","POST",{});
  assert.equal((await usage()).storage.external,0);
  const orphan=await req("quota2","upload","POST",form);
  await db.prepare("UPDATE songs SET created=1 WHERE id=?").bind(orphan.id).run();
  const retry=await req("quota1","upload","POST",form);
  assert.equal((await personal("quota2")).used,0,"expired reservations from other accounts are recovered");
  await req("quota1","upload/"+retry.id,"DELETE");
  await db.prepare("DELETE FROM storage_objects WHERE object_key='art/fixture'").run();
  assert.equal(await held(),used);
  console.log("PASS 300 MB and 9.5 GB races, owner-only dashboard, pause, expiry, R2 inventory and usage fallback");
}
