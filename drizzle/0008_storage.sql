-- Reservations include full multipart drafts before a single byte reaches R2.
-- A failed R2 delete must never free the space prematurely.
CREATE TABLE storage_state (
 id INTEGER PRIMARY KEY CHECK(id=1),
 used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),
 external_bytes INTEGER NOT NULL DEFAULT 0 CHECK(external_bytes>=0),
 physical INTEGER,
 files INTEGER,
 scanned INTEGER,
 paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1))
);
--> statement-breakpoint
INSERT INTO storage_state(id) VALUES(1);
--> statement-breakpoint
CREATE TABLE storage_objects (
 object_key TEXT PRIMARY KEY NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>=0),
 estimated INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TRIGGER storage_add AFTER INSERT ON storage_objects BEGIN
 UPDATE storage_state SET used=used+NEW.bytes WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER storage_remove AFTER DELETE ON storage_objects BEGIN
 UPDATE storage_state SET used=used-OLD.bytes WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER storage_resize AFTER UPDATE OF bytes ON storage_objects BEGIN
 UPDATE storage_state SET used=used-OLD.bytes+NEW.bytes WHERE id=1;
END;
--> statement-breakpoint
INSERT INTO storage_objects(object_key,bytes) SELECT 'audio/'||id,bytes FROM songs;
--> statement-breakpoint
INSERT INTO storage_objects(object_key,bytes) SELECT 'opus/'||id,opus_bytes FROM songs WHERE opus_bytes>0;
--> statement-breakpoint
-- Legacy artwork lacked a size column. Reserve the previous maximum until replaced.
INSERT OR IGNORE INTO storage_objects(object_key,bytes,estimated)
 SELECT 'art/'||substr(cover,10),1048576,1 FROM songs WHERE cover LIKE '/api/art/%'
 UNION SELECT 'art/'||substr(avatar,10),1048576,1 FROM artists WHERE avatar LIKE '/api/art/%';
--> statement-breakpoint
CREATE TRIGGER storage_song AFTER INSERT ON songs BEGIN
 INSERT INTO storage_objects(object_key,bytes) VALUES('audio/'||NEW.id,NEW.bytes);
END;
--> statement-breakpoint
CREATE INDEX draft_expiry ON songs(created) WHERE moderation='draft';
--> statement-breakpoint
CREATE TABLE usage_daily (
 day TEXT PRIMARY KEY NOT NULL,
 api INTEGER NOT NULL, listens INTEGER NOT NULL, class_a INTEGER NOT NULL, class_b INTEGER NOT NULL
);
