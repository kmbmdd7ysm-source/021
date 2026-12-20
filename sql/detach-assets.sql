-- Stop all writers first. Rehydrate rows before restoring the previous gateway.
BEGIN;
LOCK TABLE cv021.records IN ACCESS EXCLUSIVE MODE;
ALTER TABLE cv021.records DISABLE TRIGGER cv021_store_asset;
UPDATE cv021.records r SET body=c.body FROM cv021.recovery_cells() c
 WHERE r.tenant='021' AND r.kind=c.kind AND r.kind='rows' AND r.id=c.id AND r.body->'data'?'assetHash';
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM cv021.records WHERE kind='rows' AND body->'data'?'assetHash')
 THEN RAISE EXCEPTION 'Unrestored assets'; END IF;
END $$;
UPDATE cv021.revision SET version=version+1 WHERE tenant='021';
REVOKE EXECUTE ON FUNCTION cv021.fetch_asset(text,text,bigint), cv021.recovery_cells() FROM cv021_runtime;
COMMIT;
