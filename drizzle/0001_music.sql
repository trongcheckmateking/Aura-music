CREATE TABLE artists (
  uid TEXT PRIMARY KEY NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT,
  keywords TEXT NOT NULL,
  created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE songs (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  title TEXT NOT NULL,
  keywords TEXT NOT NULL,
  genre TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  duration REAL NOT NULL,
  format TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  cover TEXT,
  upload TEXT,
  created INTEGER NOT NULL,
  published INTEGER,
  rights_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX songs_owner ON songs(owner,published);
--> statement-breakpoint
CREATE INDEX songs_recent ON songs(published DESC);
--> statement-breakpoint
CREATE TABLE favorites (
  uid TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  track TEXT NOT NULL,
  saved INTEGER NOT NULL,
  PRIMARY KEY(uid,track)
);
--> statement-breakpoint
CREATE INDEX favorites_track ON favorites(track);
--> statement-breakpoint
CREATE TABLE reports (
  uid TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(uid,track)
);
