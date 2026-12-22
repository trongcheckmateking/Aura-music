CREATE TABLE aura_session (
  hash TEXT PRIMARY KEY NOT NULL,
  uid TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('web','device','pair')),
  verified_email TEXT,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX aura_session_expiry ON aura_session(expires);
--> statement-breakpoint
CREATE INDEX aura_session_owner ON aura_session(uid,kind);
--> statement-breakpoint
CREATE TABLE aura_history (
  uid TEXT NOT NULL REFERENCES artists(uid) ON DELETE CASCADE,
  track TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  saved INTEGER NOT NULL,
  PRIMARY KEY(uid,track)
);
--> statement-breakpoint
CREATE INDEX aura_recent ON aura_history(uid,saved DESC);
--> statement-breakpoint
CREATE TRIGGER aura_remove_history AFTER DELETE ON songs BEGIN
  DELETE FROM aura_history WHERE track=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER aura_remove_sessions AFTER DELETE ON artists BEGIN
  DELETE FROM aura_session WHERE uid=OLD.uid;
END;
