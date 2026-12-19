ALTER TABLE artists ADD COLUMN deleting INTEGER;
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN moderation TEXT NOT NULL DEFAULT 'legacy' CHECK(moderation IN ('legacy','draft','pending','approved','hidden','rejected'));
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN terms_version TEXT;
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN submitted INTEGER;
--> statement-breakpoint
UPDATE songs SET moderation='draft' WHERE published IS NULL;
--> statement-breakpoint
CREATE INDEX songs_moderation ON songs(moderation,submitted DESC);
--> statement-breakpoint
ALTER TABLE reports ADD COLUMN resolved INTEGER;
--> statement-breakpoint
CREATE TABLE artist_reports (
  reporter TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  subject TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  reason TEXT NOT NULL, created INTEGER NOT NULL, resolved INTEGER,
  PRIMARY KEY(reporter,subject)
);
--> statement-breakpoint
CREATE TABLE blocked_artists (
  listener TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  artist TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY(listener,artist)
);
--> statement-breakpoint
CREATE TABLE moderation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  action TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN rights_basis TEXT;
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN license_url TEXT;
--> statement-breakpoint
ALTER TABLE songs ADD COLUMN credit TEXT;
--> statement-breakpoint
CREATE TABLE artist_moderation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  action TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE artists ADD COLUMN suspended INTEGER;
