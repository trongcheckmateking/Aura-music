CREATE TABLE copyright_cases (
 id TEXT PRIMARY KEY, track TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('takedown','appeal')), contact TEXT NOT NULL,
 claimant TEXT NOT NULL, evidence TEXT NOT NULL, created INTEGER NOT NULL,
 resolved INTEGER, outcome TEXT
);
--> statement-breakpoint
CREATE INDEX cases_queue ON copyright_cases(resolved,created);
--> statement-breakpoint
CREATE TABLE usage_windows (
 bucket TEXT NOT NULL, subject TEXT NOT NULL, expires INTEGER NOT NULL,
 used INTEGER NOT NULL, PRIMARY KEY(bucket,subject,expires)
);
--> statement-breakpoint
CREATE INDEX usage_expires ON usage_windows(expires);
