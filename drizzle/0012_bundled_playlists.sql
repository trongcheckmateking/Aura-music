-- Built-in songs live in the web bundle and APK, outside the songs foreign key.
-- NULL preserves the original playlist_items format for uploaded releases.
ALTER TABLE playlists ADD COLUMN bundled_tracks TEXT;
