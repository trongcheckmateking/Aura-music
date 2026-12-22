import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// Never rewrite the historical migrations on disk. Only the new Sites
// deployment copies are schema-only. Data is initialized once as a single
// transaction in server/initialize.ts. Preserve triggers as whole statements.
export async function prepareHostedSchema(directory:string){
  const separator="--> statement-breakpoint";
  for(const [file,count] of [
    ["0003_moderation.sql",1],
    ["0004_search.sql",1],
    ["0006_plays.sql",1],
    ["0008_storage.sql",4],
  ] as const){
    const path=resolve(directory,file);
    const statements=(await readFile(path,"utf8")).split(separator);
    const schema=statements.filter(sql=>!/^INSERT\b/i.test(sql.replace(/^\s*--[^\n]*/gm,"").trim()));
    if(statements.length-schema.length!==count)throw Error("Unexpected data statements in "+file);
    await writeFile(path,schema.join(separator));
  }
}
