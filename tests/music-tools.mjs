import assert from "node:assert/strict";
import {test} from "node:test";
import {activeAt,MAX_LRC_BYTES,parseLyrics} from "../lib/lyrics.ts";
import {matchPlaylist,parsePlaylist,picked} from "../lib/playlist-import.ts";
import {fadeSeconds,gains,overlap,sleepDeadline} from "../lib/transitions.ts";
import {translator} from "../lib/messages.ts";

test("LRC timestamps sort, repeat, handle BOM, offsets, fractions and untrusted text",()=>{
  const lines=parseLyrics("\uFEFF[ar:Test]\r\n[00:04.250][00:07.25]Hai\r\n[00:01.5]Một <b>\n[00:88]X\n[offset:+250]\n[02:11]\n");
  assert.deepEqual(lines.map(l=>[l.at,l.text]),[[1.25,"Một <b>"],[4,"Hai"],[7,"Hai"]]);
  assert.equal(activeAt(lines,1),-1);
  assert.equal(activeAt(lines,4),1);
  assert.equal(activeAt(lines,4,.25),0);
  assert.equal(activeAt(lines,3.75,-.25),1);
  assert.equal(activeAt(lines,30),2);
  assert.equal(activeAt(lines,0),-1);
  assert.equal(parseLyrics("[offset:-100]\n[01:20:02]A")[0].at,80.02+.1);
});

test("Enhanced LRC follows provided words and shifts repeated timestamps",()=>{
  const lines=parseLyrics("[00:01][00:03]<00:01>Đi <00:01.50>thôi<00:02>\n[00:04]Dòng sau");
  assert.equal(lines[0].text,"Đi thôi");
  assert.equal(lines[1].words[1].text,"thôi");
  assert.equal(lines[1].words[1].at,3.5);
  assert.equal(activeAt(lines[1].words,3.25),0);
  assert.equal(activeAt(lines[1].words,3.5),1);
  assert.deepEqual(lines[2].words,[]);
  assert.deepEqual(parseLyrics("Untimed"),[]);
  assert.throws(()=>parseLyrics("x".repeat(MAX_LRC_BYTES+1)));
  assert.throws(()=>parseLyrics("[00:00]".repeat(64)+"x".repeat(4096)));
  assert.throws(()=>parseLyrics("[00:00]Hi\n".repeat(1001)));
});

test("CSV and TSV imports respect quoted fields, escaped quotes and durations",()=>{
  const [one,two]=parsePlaylist('\uFEFFTrack Name,Artist Name(s),Album Name,Duration (ms)\r\n"Thứ hai, ""mưa""","Một, Hai",A,152030\r\n"Ngày\nmai",A,B,200000');
  assert.deepEqual(one,{title:'Thứ hai, "mưa"',artist:"Một, Hai",duration:152.03});
  assert.equal(two.title,"Ngày\nmai");
  assert.deepEqual(parsePlaylist("Nghệ sĩ\tTên bài hát\tThời lượng\nA\tNắng\t3:45")[0],{title:"Nắng",artist:"A",duration:225});
  assert.equal(parsePlaylist("Artist;Track Name\nAn;Gió")[0].artist,"An");
  assert.equal(parsePlaylist("Tên bài hát,Artist(s)\nMây,Thanh")[0].artist,"Thanh");
  assert.deepEqual(parsePlaylist("Đợi tôi, nhé - Lan, Hà")[0],{title:"Đợi tôi, nhé",artist:"Lan, Hà",duration:undefined});
  assert.throws(()=>parsePlaylist('Title,Artist\n"x,A'));
  assert.throws(()=>parsePlaylist('Name,Artist\n'));
  assert.throws(()=>parsePlaylist('A - B\n'.repeat(101)));
  assert.equal(parsePlaylist('A - B\n'.repeat(100)).length,100);
});

test("Match Vietnamese accents, refuse ambiguous recordings, preserve order and deduplicate",()=>{
  const a={id:"1",title:"Đường về",name:"Mỹ",duration:100,handle:"my"};
  const b={...a,id:"2",duration:118};
  const c={id:"3",title:"Đi thôi",name:"Ánh",duration:55,handle:"anh"};
  const catalog=[a,b,c];
  const rows=matchPlaylist(parsePlaylist("Di thoi - Anh\nDuong ve - My\nĐi thôi - Sai\nmissing\nĐi thôi - Ánh"),catalog);
  assert.deepEqual(rows.map(r=>r.selected?.id),["3",undefined,undefined,undefined,"3"]);
  assert.equal(rows[1].choices.length,2);
  assert.equal(rows[2].choices.length,1);
  assert.deepEqual(picked(rows),[c]);
  rows[1].selected=b;
  assert.deepEqual(picked(rows),[c,b]);
  const timed=matchPlaylist(parsePlaylist("Title,Artist,Duration\nĐường về,Mỹ,1:59\nĐi thôi,Ánh,2:42"),catalog);
  assert.equal(timed[0].selected,b);
  assert.equal(timed[1].selected,undefined);
});

test("Fade duration and incoming level stay bounded, with smooth endpoints and no gain boost",()=>{
  for(const bad of [1.5,13,-1,Infinity,NaN])assert.equal(fadeSeconds(bad),0);
  assert.equal(overlap(12,8,6),3);
  assert.equal(overlap(2,NaN,3),0);
  assert.equal(overlap(4,36,48),4);
  assert.deepEqual(gains(-1,4,.8),[.8,0]);
  assert.deepEqual(gains(2,4,.8),[.4,.4]);
  assert.deepEqual(gains(5,4,.8),[0,.8]);
  assert.deepEqual(gains(1,4,0),[0,0]);
  for(let i=0;i<100;i++){
    const [a,b]=gains(i/100,1,.8);
    assert.ok(Math.abs(a+b-.8)<1e-9 && a>=0 && b>=0);
  }
});

test("Sleep timer accepts presets, current song or cancellation only",()=>{
  assert.equal(sleepDeadline(-1,95),-1);
  for(const value of [0,1,NaN,-12,61])assert.equal(sleepDeadline(value,10),0);
  for(const value of [15,30,60])assert.equal(sleepDeadline(value,123),123+value*60000);
});

test("New listening tools have labels in all supported interface languages",()=>{
  for(const lang of ["en","ko","ja","zh-Hans"]){
    for(const label of ["Lời bài hát","Ghim lời","Chồng âm","Hẹn giờ ngủ","Nhập danh sách","Lưu danh sách"])
      assert.notEqual(translator(lang)(label),label);
  }
});
