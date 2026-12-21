// Hosted installs apply DDL separately from data. The original migrations
// already seed storage_state on standalone D1. The row is also our durable
// completion marker. No request creates tables or changes their schema.
const ready = new WeakSet<D1Database>();

export async function ensureAppData(db:D1Database) {
  if(ready.has(db))return;
  const complete=await db.prepare("SELECT id FROM storage_state WHERE id=1").first("id");
  if(!complete){
    // A D1 batch is transactional. A concurrent cold start evaluates the
    // marker inside the transaction as well. Never reset the salt, pause
    // flag, quota, or existing record of moderation.
    const pending="NOT EXISTS (SELECT 1 FROM storage_state WHERE id=1)";
    await db.batch([
      db.prepare(`INSERT OR IGNORE INTO app_secret(id,salt) SELECT 1,hex(randomblob(32)) WHERE ${pending}`),
      db.prepare(`INSERT INTO audit_log(track,rights_basis,terms_version,rights_at,action,created)
        SELECT s.id,s.rights_basis,s.terms_version,s.rights_at,e.action,e.created
        FROM moderation_events e JOIN songs s ON s.id=e.track
        WHERE ${pending} AND NOT EXISTS (
          SELECT 1 FROM audit_log l WHERE l.track=s.id AND l.action=e.action AND l.created=e.created
        ) ORDER BY e.id`),
      db.prepare(`INSERT INTO song_search(rowid,track,words)
        SELECT s.rowid,s.id,s.keywords||' '||a.keywords FROM songs s JOIN artists a ON a.uid=s.owner
        WHERE ${pending} AND NOT EXISTS (SELECT 1 FROM song_search WHERE rowid=s.rowid)`),
      db.prepare(`INSERT OR IGNORE INTO storage_objects(object_key,bytes)
        SELECT 'audio/'||id,bytes FROM songs WHERE ${pending}`),
      db.prepare(`INSERT OR IGNORE INTO storage_objects(object_key,bytes)
        SELECT 'opus/'||id,opus_bytes FROM songs WHERE opus_bytes>0 AND ${pending}`),
      db.prepare(`INSERT OR IGNORE INTO storage_objects(object_key,bytes,estimated)
        SELECT 'art/'||substr(cover,10),1048576,1 FROM songs WHERE cover LIKE '/api/art/%' AND ${pending}
        UNION SELECT 'art/'||substr(avatar,10),1048576,1 FROM artists WHERE avatar LIKE '/api/art/%' AND ${pending}`),
      db.prepare(`INSERT OR IGNORE INTO storage_state(id,used)
        SELECT 1,COALESCE((SELECT SUM(bytes) FROM storage_objects),0) WHERE ${pending}`),
    ]);
  }
  ready.add(db);
}
