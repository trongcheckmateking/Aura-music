ALTER TABLE aura_session ADD COLUMN can_upload INTEGER NOT NULL DEFAULT 0 CHECK(can_upload IN (0,1));
