CREATE TABLE daily_plays(
 track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE, day TEXT NOT NULL,
 plays INTEGER NOT NULL, PRIMARY KEY(track,day)
);
--> statement-breakpoint
CREATE INDEX plays_day ON daily_plays(day);
--> statement-breakpoint
CREATE TABLE play_sessions(
 track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
 session_hash TEXT NOT NULL, network_hash TEXT NOT NULL, started INTEGER NOT NULL,
 counted INTEGER, PRIMARY KEY(track,session_hash), UNIQUE(track,network_hash)
);
--> statement-breakpoint
CREATE INDEX plays_started ON play_sessions(started);
--> statement-breakpoint
CREATE TABLE app_secret (id INTEGER PRIMARY KEY, salt TEXT NOT NULL);
--> statement-breakpoint
INSERT INTO app_secret VALUES(1,hex(randomblob(32)));
--> statement-breakpoint
CREATE TRIGGER add_play AFTER UPDATE OF counted ON play_sessions WHEN old.counted IS NULL AND new.counted IS NOT NULL BEGIN
 INSERT INTO daily_plays(track,day,plays) VALUES(new.track,date(new.counted/1000,'unixepoch','+7 hours'),1)
 ON CONFLICT(track,day) DO UPDATE SET plays=plays+1;
END;
