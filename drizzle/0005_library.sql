ALTER TABLE songs ADD COLUMN mood TEXT NOT NULL DEFAULT 'Khác';
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN opus_bytes INTEGER;
--> statement-breakpoint
CREATE TABLE playlists(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
 name TEXT NOT NULL, created INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX playlists_owner ON playlists(owner);
--> statement-breakpoint
CREATE TABLE playlist_items(
 playlist TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
 track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
 position INTEGER NOT NULL, PRIMARY KEY(playlist,track)
);
--> statement-breakpoint
CREATE INDEX playlist_song ON playlist_items(track);
--> statement-breakpoint
CREATE TRIGGER playlist_add AFTER INSERT ON playlist_items BEGIN
 UPDATE playlists SET revision=revision+1 WHERE id=new.playlist;
END;
--> statement-breakpoint
CREATE TRIGGER playlist_remove AFTER DELETE ON playlist_items BEGIN
 UPDATE playlists SET revision=revision+1 WHERE id=old.playlist;
END;
--> statement-breakpoint
CREATE TABLE follows(
 fan TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
 artist TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
 PRIMARY KEY(fan,artist), CHECK(fan<>artist)
);
--> statement-breakpoint
CREATE TABLE upload_parts(
 track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE, partNumber INTEGER NOT NULL,
 etag TEXT NOT NULL, PRIMARY KEY(track,partNumber)
);
