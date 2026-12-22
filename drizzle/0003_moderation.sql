ALTER TABLE songs ADD COLUMN lossless_verified INTEGER NOT NULL DEFAULT 0 CHECK(lossless_verified IN (0,1) AND (lossless_verified=0 OR format IN ('FLAC','WAV')));
--> statement-breakpoint
CREATE INDEX moderation_track ON moderation_events(track,id DESC);
--> statement-breakpoint
-- TODO(owner): set retention and purge schedule. No identity, reason, credit or URL.
CREATE TABLE audit_log (
 id INTEGER PRIMARY KEY, track TEXT NOT NULL, rights_basis TEXT, terms_version TEXT,
 rights_at INTEGER NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO audit_log(track,rights_basis,terms_version,rights_at,action,created)
 SELECT s.id,s.rights_basis,s.terms_version,s.rights_at,e.action,e.created
 FROM moderation_events e JOIN songs s ON s.id=e.track ORDER BY e.id;
--> statement-breakpoint
CREATE TRIGGER audit_moderation AFTER INSERT ON moderation_events BEGIN
 INSERT INTO audit_log(track,rights_basis,terms_version,rights_at,action,created)
 SELECT id,rights_basis,terms_version,rights_at,new.action,new.created FROM songs WHERE id=new.track;
END;
--> statement-breakpoint
CREATE TRIGGER audit_delete BEFORE DELETE ON songs WHEN old.moderation<>'draft' BEGIN
 INSERT INTO audit_log(track,rights_basis,terms_version,rights_at,action,created)
 VALUES(old.id,old.rights_basis,old.terms_version,old.rights_at,'delete',unixepoch()*1000);
END;
