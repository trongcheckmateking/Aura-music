import assert from "node:assert/strict";
const calls=[];
export const searchBindings={YOUTUBE_API_KEY:"yt-test-secret",AURA_YOUTUBE_SEARCHES_DAY:"3"};
export function mockProvider(request){
  const u=new URL(request.url);
  const youtube=u.hostname==="youtube.googleapis.com";
  calls.push({u,youtube,headers:request.headers});
  if(youtube){
    if(u.searchParams.get("q")==="chuyển")return Response.redirect("https://other.test/");
    if(u.searchParams.get("q")==="lỗi")return Response.json({error:"yt-test-secret"},{status:403});
    const video={id:{videoId:"0123456789a"},snippet:{title:"Trời &amp; biển",channelTitle:"Kênh",thumbnails:{medium:{url:"https://i.ytimg.com/vi/0123456789a/mqdefault.jpg"}}}};
    return Response.json({items:[video,video,{...video,id:{videoId:"invalid!"}}]});
  }
  throw Error("Unexpected provider");
}
export async function testSources(req,db,cache){
  assert.deepEqual(await req(null,"sources"),{youtube:true});
  assert.match(await cache("sources"),/no-store/);
  const post=(target,q,status=200,headers={},user=null)=>req(user,"sources/"+target,"POST",{q},status,headers);
  await post("other","song",404);
  await post("youtube","song",403,{origin:"https://other.test"});
  for(const q of ["",123,null,"a","a".repeat(121),"https://example.com"])await post("youtube",q,400);
  assert.equal(calls.length,0);
  const video=await post("youtube","Trời & biển",200,{cookie:"unrelated=abc"},"listener");
  assert.equal(video.items.length,1);
  assert.equal(video.items[0].title,"Trời & biển");
  assert.ok(video.items[0].image.startsWith("https://i.ytimg.com/"));
  assert.equal(calls[0].headers.get("x-goog-api-key"),searchBindings.YOUTUBE_API_KEY);
  assert.equal(calls[0].u.pathname,"/youtube/v3/search");
  assert.equal(calls[0].u.searchParams.get("q"),"Trời & biển");
  for(const key of ["videoEmbeddable","videoSyndicated"])assert.equal(calls[0].u.searchParams.get(key),"true");
  for(const header of ["cookie","oai-authenticated-user-id","cf-connecting-ip","authorization"])
    assert.equal(calls[0].headers.get(header),null);
  await post("jamendo","đàn",404);
  assert.equal(calls.length,1);
  const denied=await post("youtube","lỗi",502);
  assert.doesNotMatch(JSON.stringify({video,denied}),/yt-test-secret|example\.test|audiodownload/);
  await post("youtube","chuyển",502);
  await post("youtube","hết lượt",429,{},"second");
  assert.equal(calls.length,3);
  const entries=(await db.prepare("SELECT * FROM usage_windows WHERE bucket LIKE 'source%'").all()).results;
  assert.ok(entries.length>0);
  assert.doesNotMatch(JSON.stringify(entries),/listener|Trời|đàn/);
  console.log("PASS official sources, guest access, quotas, attribution fields and credential isolation");
}
