import {test} from "node:test";
import assert from "node:assert/strict";
import {originals} from "../lib/music.ts";
import {musicShelves,releaseShelf,shelfTarget,revealDistance} from "../lib/shelves.ts";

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

test("Artists are grouped by handle, retaining song order and separating namesakes",()=>{
  const songs=[originals[0],originals[5],{...originals[3],name:originals[0].name}];
  const groups=musicShelves([...songs,songs[0],{...originals[1],handle:""}],"artist");
  assert.equal(groups.length,2);
  assert.deepEqual(groups[0].tracks,songs.slice(0,2));
  assert.equal(groups[0].duration,70);
  assert.deepEqual(groups[1].tracks,[songs[2]]);
  assert.notEqual(groups[0].id,groups[1].id);
  assert.deepEqual(musicShelves(songs.map(s=>({...s,handle:"same"})),"artist"),[]);
  assert.deepEqual(musicShelves(songs.map(s=>({...s,genre:"Indie"})),"genre"),[]);
  assert.equal(musicShelves(songs.map(s=>({...s,genre:"Indie"})),"artist").length,2);
});

test("Carousel steps keep partial end pages, rounded positions and wraparound reachable",()=>{
  for(const [x,prev,next] of [[0,410,300],[300.3,0,410],[409.8,300,0],[45,0,300]]){
    assert.equal(shelfTarget(x,-1,300,410),prev);
    assert.equal(shelfTarget(x,1,300,410),next);
  }
  assert.equal(shelfTarget(0,1,300,0),0);
  assert.equal(shelfTarget(-30,-1,300,77),77);
  assert.equal(shelfTarget(780,1,300,600),0);
  assert.equal(shelfTarget(300,1,0,600),0);
});

test("Opening a shelf reveals its first song above the player without unnecessary scrolling",()=>{
  assert.equal(revealDistance(440,710,125,630),80);
  assert.equal(revealDistance(140,410,125,630),0);
  assert.equal(revealDistance(190,485,125,375),65);
  assert.equal(revealDistance(120,485,125,375),0);
});
