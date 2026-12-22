CREATE VIRTUAL TABLE song_search USING fts5(track UNINDEXED, words, tokenize='unicode61 remove_diacritics 2');
--> statement-breakpoint
-- Both keywords fields already contain the canonical Vietnamese normalization (including đ).
INSERT INTO song_search(rowid,track,words)
 SELECT s.rowid,s.id,s.keywords||' '||a.keywords FROM songs s JOIN artists a ON a.uid=s.owner;
--> statement-breakpoint
CREATE TRIGGER index_song AFTER INSERT ON songs BEGIN
 INSERT INTO song_search(rowid,track,words) SELECT new.rowid,new.id,new.keywords||' '||keywords FROM artists WHERE uid=new.owner;
END;
--> statement-breakpoint
CREATE TRIGGER unindex_song AFTER DELETE ON songs BEGIN
 DELETE FROM song_search WHERE rowid=old.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER reindex_song AFTER UPDATE OF keywords ON songs BEGIN
 UPDATE song_search SET words=new.keywords||' '||(SELECT keywords FROM artists WHERE uid=new.owner) WHERE rowid=new.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER reindex_artist AFTER UPDATE OF keywords ON artists WHEN old.keywords<>new.keywords BEGIN
 UPDATE song_search SET words=(SELECT keywords FROM songs WHERE id=track)||' '||new.keywords
 WHERE rowid IN (SELECT rowid FROM songs WHERE owner=new.uid);
END;
--> statement-breakpoint
CREATE INDEX published_keyset ON songs(published DESC,id ASC);
--> statement-breakpoint
CREATE INDEX songs_art ON songs(cover) WHERE cover IS NOT NULL;
--> statement-breakpoint
CREATE INDEX artist_art ON artists(avatar) WHERE avatar IS NOT NULL;
