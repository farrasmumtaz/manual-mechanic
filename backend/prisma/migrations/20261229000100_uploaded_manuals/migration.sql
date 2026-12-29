-- Manual yang diunggah pelanggan. Tabel baru saja; tidak ada tabel lama yang diubah.
BEGIN;
CREATE TABLE uploaded_manuals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  model TEXT NOT NULL,
  series TEXT,
  document_number TEXT,
  revision TEXT,
  pump_id TEXT REFERENCES pumps(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  source_sha256 TEXT NOT NULL UNIQUE,
  page_count INTEGER NOT NULL CHECK (page_count > 0),
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  activated_by TEXT,
  activated_at TIMESTAMP(3)
);
CREATE INDEX uploaded_manuals_pump_id_idx ON uploaded_manuals(pump_id);
CREATE TABLE uploaded_manual_pages (
  manual_id TEXT NOT NULL REFERENCES uploaded_manuals(id) ON DELETE CASCADE,
  page INTEGER NOT NULL CHECK (page > 0),
  text TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TIMESTAMP(3),
  reviewed_sha256 TEXT,
  PRIMARY KEY (manual_id, page)
);
CREATE INDEX uploaded_manual_pages_text_idx ON uploaded_manual_pages USING GIN (to_tsvector('simple', text));
ALTER TABLE uploaded_manuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_manual_pages ENABLE ROW LEVEL SECURITY;
COMMIT;
