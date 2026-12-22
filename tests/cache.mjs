import {test} from "node:test";
import assert from "node:assert/strict";
import {metadata,invalidateAssets} from "../server/metadata.ts";
test("Ranges share metadata for 45 seconds, never cache denial or mix users",async()=>{
 let count=0;const get=async()=>++count;
 assert.equal((await metadata("a",get,0)).value,1);
 assert.equal((await metadata("a",get,44999)).value,1);
 assert.equal((await metadata("b",get,44999)).value,2);
 assert.equal((await metadata("a",get,45000)).value,3);
 invalidateAssets();
 assert.equal((await metadata("a",get,45001)).value,4);
 await metadata("c",async()=>null,1);
 assert.equal((await metadata("c",get,2)).value,5);
});
