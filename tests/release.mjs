// Run in an isolated local Workers runtime with disposable D1 and R2 bindings.
import { Miniflare } from "miniflare";
import { readFileSync, globSync } from "node:fs";
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
const { buildSync } = createRequire(import.meta.resolve("wrangler"))("esbuild");
const code = buildSync({
  entryPoints: ["server/api.ts"],
  bundle: true,
  format: "esm",
  write: false,
}).outputFiles[0].text;
const production = process.argv.includes("--built");
const mf = new Miniflare({
  modules: true,
  ...(production
    ? {
        modules: [
          "dist/server/index.js",
          ...globSync("dist/server/**/*.js").filter(
            (x) => x !== "dist/server/index.js",
          ),
        ].map((path) => ({ type: "ESModule", path })),
        compatibilityFlags: ["nodejs_compat"],
      }
    : { script: code + "\nexport default {fetch(req,e){return api(req,e)}}" }),
  bindings: { AURA_MODERATOR_IDS: "reviewer" },
  d1Databases: ["DB"],
  r2Buckets: ["BUCKET"],
  compatibilityDate: "2026-03-01",
});
try {
  const db = await mf.getD1Database("DB");
  for (const file of globSync("drizzle/*.sql").sort()) {
    for (const statement of readFileSync(file, "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) await db.prepare(statement.trim()).run();
    }
    if (file.endsWith("0001_music.sql")) {
      await db.prepare("INSERT INTO artists(uid,handle,name,keywords,created) VALUES(?,?,?,?,?)").bind("legacy-user","legacysinger","Legacy Singer","legacy singer",1).run();
      await db.prepare("INSERT INTO songs(id,owner,title,keywords,genre,bytes,duration,format,created,published,rights_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind("legacy-track","legacy-user","Legacy Song","legacy song","Lo-fi",100,8,"FLAC",1,2,1).run();
    }
  }
  const req = async (
    user,
    path,
    method = "GET",
    stuff,
    expect = 200,
    headers = {},
  ) => {
    const res = await mf.dispatchFetch("https://test.local/api/" + path, {
      method,
      headers: {
        ...(user ? { "oai-authenticated-user-id": user } : {}),
        "x-aura": "1",
        ...headers,
      },
      body: stuff
        ? Buffer.isBuffer(stuff)
          ? stuff
          : JSON.stringify(stuff)
        : undefined,
    });
    if (res.status !== expect)
      throw Error([path, expect, res.status, await res.text()].join(" "));
    if (res.headers.get("content-type")?.includes("json")) return res.json();
    return res;
  };
  assert.equal((await req(null,"catalog?song=legacy-track")).songs[0]?.title,"Legacy Song");
  assert.equal((await req(null, "me")).authenticated, false);
  assert.deepEqual((await req(null, "catalog?saved=aura-0,missing,legacy-track,aura-0")).songs.map(x=>x.id), ["aura-0","legacy-track"]);
  assert.deepEqual((await req(null, "catalog?saved=")).songs, []);
  await req(null, "favorite/aura-0", "PUT", null, 401);
  await req(null, "upload", "POST", {}, 401);
  assert.equal((await req("reviewer","moderation")).pending.length,0);
  const artist = { handle: "nghet", name: "Hải Đăng", bio: "Nghệ sĩ" },
    fan = { handle: "fan_toi", name: "Tâm" };
  await req(null, "profile", "POST", artist, 401);
  await req("one", "profile", "POST", artist);
  await req("two", "profile", "POST", artist, 409);
  await req("two", "profile", "POST", fan);
  await req("one", "profile", "PATCH", { ...artist, name: "Hải Đăng 2" });
  assert.equal(
    (await req("two", "catalog?artist=nghet")).person.name,
    "Hải Đăng 2",
  );
  await req("two", "profile", "PATCH", fan, 403, {
    "sec-fetch-site": "cross-site",
  });
  const pic = readFileSync("public/music/cover-1.webp");
  const { avatar } = await req("one", "avatar", "PUT", pic);
  assert.deepEqual(
    Buffer.from(await (await req(null, avatar.slice(5))).arrayBuffer()),
    pic,
  );
  console.log(
    "PASS Two distinct registrations, unique handles, profile editing, avatar, request origin checks",
  );
  const source = readFileSync("public/music/t0.flac");
  const form = {
    rights: true,
    terms: "2026-12-18.1",
    basis: "original",
    title: "Chiều Đà Nẵng",
    format: "FLAC",
    duration: 38,
    genre: "Lo-fi",
    bytes: source.length,
  };
  await req("one", "upload", "POST", { ...form, rights: false }, 400);
  await req(
    "one",
    "upload",
    "POST",
    { ...form, bytes: 400 * 1024 * 1024 },
    400,
  );
  await req("one", "upload", "POST", { ...form, terms: "old" }, 400);
  const { id } = await req("one", "upload", "POST", form);
  await req("two", "upload/" + id + "/1", "PUT", Buffer.from("forbidden"), 404);
  assert.equal((await req("two", "catalog?q=chieu")).songs.length, 0);
  await req(
    "one",
    "upload/" + id + "/1",
    "PUT",
    Buffer.alloc(source.length),
    400,
  );
  const part = await req("one", "upload/" + id + "/1", "PUT", source);
  await req("one", "upload/" + id + "/cover", "PUT", pic);
  const song = await req("one", "upload/" + id + "/publish", "POST", {
    parts: [part],
  });
  assert.equal(song.status, "pending");
  assert.equal((await req("one","submissions"))[0].moderation, "pending");
  assert.equal((await req("two","submissions")).length, 0);
  assert.equal((await req(null,"catalog?q=chieu")).songs.length,0);
  await req(null,"listen/"+id,"GET",null,404);
  assert.deepEqual((await req(null, "catalog?saved=" + id)).songs, []);
  await req("two","review-audio/"+id,"GET",null,404);
  assert.equal((await req("reviewer","review-audio/"+id)).status,200);
  await req("two","moderation","GET",null,404);
  await req("two","moderation/"+id,"POST",{action:"approve",reason:"Approved in a local test"},404);
  assert.equal((await req("reviewer","moderation")).pending[0].id,id);
  const approve = issue => req("reviewer","moderation/"+issue,"POST",{action:"approve",reason:"Approved in a local test"});
  await approve(id);
  const approved = (await req(null,"catalog?song="+id)).songs[0];
  assert.deepEqual((await req(null, "catalog?saved=" + id)).songs.map(x=>x.id), [id]);
  assert.equal(approved.detail, "16 bit / 44,1 kHz");
  await req("reviewer","moderation/"+id,"POST",{action:"approve",reason:"Duplicate approval in test"},409);
  assert.equal(
    (await req("two", "catalog?q=chieu%20da%20nang")).songs[0].id,
    id,
  );
  assert.equal((await req(null, "catalog?q=hai%20dang")).songs[0].id, id);
  await req("two", "upload/" + id, "DELETE", null, 404);
  const stream = "listen/" + id;
  const preview = await req("two", stream, "GET", null, 206, {
    range: "bytes=100-499",
  });
  assert.equal(
    preview.headers.get("content-range"),
    "bytes 100-499/" + source.length,
  );
  assert.deepEqual(
    Buffer.from(await preview.arrayBuffer()),
    source.subarray(100, 500),
  );
  assert.deepEqual(
    Buffer.from(await (await req(null, stream)).arrayBuffer()),
    source,
  );
  await req(null, stream, "GET", null, 416, { range: "bytes=999999999-" });
  console.log(
    "PASS Published FLAC, title and artist lookup without accents, full byte match, seek, ownership, anonymous listener",
  );
  await req("two", "favorite/" + id, "PUT");
  await req("two", "report/" + id, "POST", { reason: "Kiểm tra bản quyền" });
  assert.equal((await req("two", "catalog?liked=1")).songs.length, 1);
  assert.equal((await req("one", "catalog?liked=1")).songs.length, 0);
  await req("two", "report-artist/nghet", "POST", {reason:"Synthetic artist complaint"});
  await req("two","block/nghet","PUT");
  assert.equal((await req("two","me")).blocked[0].handle,"nghet");
  assert.equal((await req("two","catalog?artist=nghet")).person,null);
  await req("two",stream,"GET",null,404);
  assert.equal((await req(null,stream)).status,200);
  await req("two","block/nghet","DELETE");
  assert.equal((await req("two",stream)).status,200);
  const review = await req("reviewer","moderation");
  assert.equal(review.artists[0].handle,"nghet");
  assert.equal(review.tracks[0].track,id);
  await req("reviewer","moderation/nghet/artist","POST",{action:"suspend",reason:"Suspend synthetic profile"});
  await req(null,stream,"GET",null,404);
  assert.equal((await req(null,"catalog?artist=nghet")).person,null);
  await req("one","profile","PATCH",artist,403);
  assert.equal((await req("reviewer","moderation")).suspended[0].handle,"nghet");
  await req("reviewer","moderation/nghet/artist","POST",{action:"restore",reason:"Restore synthetic profile"});
  assert.equal((await req(null,stream)).status,200);
  await req("reviewer","moderation/"+id,"POST",{action:"hide",reason:"Hidden in local test"});
  await req(null,stream,"GET",null,404);
  assert.equal((await req("reviewer","moderation")).tracks.length,0);
  await req("one", "upload/" + id, "DELETE");
  await req("two", stream, "GET", null, 404);
  assert.equal((await req("two", "me")).likes.length, 0);
  const bytes = 6 * 1024 * 1024,
    buf = Buffer.alloc(bytes);
  buf.write("RIFF");
  buf.writeUInt32LE(bytes - 8, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(48000, 24);
  buf.writeUInt32LE(192000, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(bytes - 44, 40);
  const wav = await req("one", "upload", "POST", {
    ...form,
    format: "WAV",
    bytes,
  });
  const parts = [
    await req(
      "one",
      "upload/" + wav.id + "/1",
      "PUT",
      buf.subarray(0, 5 * 1024 * 1024),
    ),
    await req(
      "one",
      "upload/" + wav.id + "/2",
      "PUT",
      buf.subarray(5 * 1024 * 1024),
    ),
  ];
  const wave = await req("one", "upload/" + wav.id + "/publish", "POST", {
    parts,
  });
  assert.equal(wave.status, "pending");
  await approve(wav.id);
  assert.equal((await req(null,"catalog?song="+wav.id)).songs[0].detail, "16 bit / 48 kHz");
  assert.deepEqual(
    Buffer.from(await (await req(null, "listen/" + wav.id)).arrayBuffer()),
    buf,
  );
  const mp3 = readFileSync("public/music/t1.mp3");
  const m = await req("one", "upload", "POST", {
    ...form,
    format: "MP3",
    bytes: mp3.length,
  });
  const p = await req("one", "upload/" + m.id + "/1", "PUT", mp3);
  await req("one", "upload/" + m.id + "/publish", "POST", { parts: [p] });
  const r2 = await mf.getR2Bucket("BUCKET");
  assert.ok(await r2.head("audio/"+wav.id));
  assert.ok(await r2.head("audio/"+m.id));
  await req("one","account","DELETE",{confirm:"wrong"},400);
  assert.ok((await req("one","me")).profile);
  const unfinished = await req("one","upload","POST",form);
  await req("one","account","DELETE",{confirm:"XÓA AURA"});
  assert.equal((await req("one","me")).profile,null);
  assert.equal((await req("two","me")).profile.handle,"fan_toi");
  assert.equal((await req(null,"catalog?artist=nghet")).person,null);
  assert.equal((await req("reviewer","moderation")).pending.length,0);
  assert.equal((await req("reviewer","moderation")).artists.length,0);
  await req("one","account","DELETE",{confirm:"XÓA AURA"});
  assert.equal(await r2.head("audio/"+wav.id),null);
  assert.equal(await r2.head("audio/"+m.id),null);
  assert.equal(await r2.head("audio/"+unfinished.id),null);
  assert.equal(await r2.head("art/" + avatar.split("/").at(-1)),null);
  await req(null,"listen/"+wav.id,"GET",null,404);
  console.log("PASS Moderation transitions, artist reports, block/unblock, multipart WAV/MP3, isolated account deletion with R2 cleanup");
} finally {
  await mf.dispose();
}
