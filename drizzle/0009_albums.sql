ALTER TABLE songs ADD COLUMN album TEXT;
--> statement-breakpoint
CREATE INDEX songs_artist_album ON songs(owner, album, published, id);
