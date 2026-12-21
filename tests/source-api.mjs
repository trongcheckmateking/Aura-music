import assert from "node:assert/strict";
const calls=[];
export const searchBindings={YOUTUBE_API_KEY:"yt-test-secret",JAMENDO_CLIENT_ID:"jam-test-id",AURA_YOUTUBE_SEARCHES_DAY:"3"};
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
  const track={name:"Đàn",artist_name:"Nghệ sĩ",id:"103",duration:117,
    audio:"https://prod-1.storage.jamendo.com/?trackid=103&format=mp32",audiodownload:"https://example.test/download",
    image:"https://example.test/bad-image"};
  if(u.searchParams.get("search")==="thử lại")return Response.json({headers:{status:"failed",error_message:"jam-test-id"}});
  return Response.json({headers:{status:"success"},results:[track,
    {...track,id:"105",audio:"https://storage.jamendo.com.example.test/?trackid=105"},
    {...track,id:"106",audio:"https://prod-1.storage.jamendo.com/?trackid=105"},
    {...track,id:"107",audio:"https://prod-1.storage.jamendo.com/?trackid=107&client_id=secret"},
    {...track,id:"108",name:"jam-test-id"},
    {...track,id:"!!!"}]});
}
export async function testSources(req,db,cache){
  assert.deepEqual(await req(null,"sources"),{youtube:true,jamendo:true});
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
  const music=await post("jamendo","đàn");
  assert.equal(calls[1].u.host,"api.jamendo.com");
  assert.equal(calls[1].u.searchParams.get("client_id"),searchBindings.JAMENDO_CLIENT_ID);
  assert.equal(calls[1].u.searchParams.get("search"),"đàn");
  assert.equal(music.items.length,4);
  assert.match(music.items[0].stream,/trackid=103/);
  assert.ok(music.items.slice(1).every(i=>!i.stream));
  const denied=await post("youtube","lỗi",502);
  const failed=await post("jamendo","thử lại",502);
  assert.doesNotMatch(JSON.stringify({music,video,denied,failed}),/yt-test-secret|jam-test-id|example\.test|audiodownload/);
  await post("youtube","chuyển",502);
  await post("youtube","hết lượt",429,{},"second");
  assert.equal(calls.length,5);
  const entries=(await db.prepare("SELECT * FROM usage_windows WHERE bucket LIKE 'source%'").all()).results;
  assert.ok(entries.length>0);
  assert.doesNotMatch(JSON.stringify(entries),/listener|Trời|đàn/);
  console.log("PASS official sources, guest access, quotas, attribution fields and credential isolation");
}
