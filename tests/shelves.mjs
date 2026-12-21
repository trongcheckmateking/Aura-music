import {test} from "node:test";
import assert from "node:assert/strict";
import {originals} from "../lib/music.ts";
import {musicShelves,releaseShelf} from "../lib/shelves.ts";

test("Genre shelves use real tracks, keep queue order and total each duration once",()=>{
  const songs=Object.freeze([...originals,originals[0]]);
  const groups=musicShelves(songs);
  assert.deepEqual(groups.map(g=>[g.genres,g.tracks.map(s=>originals.indexOf(s)),g.duration]),[
    [["Lo-fi","Ambient"],[0,1,2,7],170],
    [["Electronic","Hip-hop"],[3,6,8],90],
    [["Indie","Pop"],[4,5],67],
  ]);
  assert.equal(new Set(groups.flatMap(g=>g.tracks.map(s=>s.id))).size,originals.length);
});

test("Small or single-genre catalogs do not render redundant collections",()=>{
  for(const tracks of [[],[originals[0]],[originals[0],originals[3],originals[0]],originals.slice(0,3)]){
    assert.deepEqual(musicShelves(tracks),[]);
  }
});

test("Vietnamese and new genres are labeled with what's actually in the catalog",()=>{
  const tracks=["Bolero","Rap Việt","Dân gian","V-pop","Blues","Trữ tình"].map((genre,i)=>({...originals[i],genre}));
  const groups=musicShelves(tracks);
  assert.deepEqual(groups.map(g=>g.genres),[["Bolero","Dân gian","Trữ tình"],["Rap Việt"],["V-pop"],["Blues"]]);
  assert.deepEqual(groups[0].tracks,[tracks[0],tracks[2],tracks[5]]);
});

test("Recommendations skip the lead and displayed lossless tracks, leaving other titles discoverable",()=>{
  const picks=releaseShelf(originals,originals[0].id,[originals[2],originals[7]]);
  assert.deepEqual(picks,[1,3,4,5,6,8].map(i=>originals[i]));
  assert.deepEqual(releaseShelf(originals,undefined,originals),originals.slice(6));
  assert.deepEqual(releaseShelf([],undefined,[]),[]);
});
