-- Abort on pre-existing inconsistencies. No data repair by DDL.
CREATE UNIQUE INDEX IF NOT EXISTS cv021_submit_once ON cv021.records(tenant,(body->>'token')) WHERE kind='orders';
CREATE UNIQUE INDEX IF NOT EXISTS cv021_barcodes ON cv021.records(tenant,(body->>'barcode')) WHERE kind='variants';
CREATE UNIQUE INDEX IF NOT EXISTS cv021_journal_docs ON cv021.postings(tenant,(body->>'doc'));
CREATE UNIQUE INDEX IF NOT EXISTS cv021_payment_ref ON cv021.records(tenant,(body->'data'->>'reference')) WHERE kind='events' AND body->>'kind'='provider' AND body->>'state'='paid';
CREATE INDEX IF NOT EXISTS cv021_deadlines ON cv021.records(tenant,kind,(body->>'until')) WHERE kind in ('jobs','rows');
DO $$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='cv021.records'::regclass AND conname='cv021_stock') THEN
 ALTER TABLE cv021.records ADD CONSTRAINT cv021_stock CHECK(kind <> 'variants' OR
  (body ?& ARRAY['held','available','incoming','allocated','damaged','returned'] AND
  least((body->>'available')::int,(body->>'incoming')::int,(body->>'held')::int,(body->>'allocated')::int,(body->>'damaged')::int,(body->>'returned')::int)>=0));
 END IF;
END $$;
