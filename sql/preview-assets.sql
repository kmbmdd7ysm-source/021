-- Isolated 021 preview. The gateway is the only writer. Keep previous snapshots recoverable.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM cv021.environment WHERE id='isolated-preview') OR
    NOT EXISTS (SELECT 1 FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='preview' AND body='"isolated"'::jsonb) OR
    EXISTS (SELECT 1 FROM cv021.records WHERE kind='rows' AND (body->'data' ? 'body' OR body->'data' ? 'assetHash'))
 THEN RAISE EXCEPTION 'Requires empty 021 preview media inventory'; END IF;
END $$;
CREATE TABLE cv021.private_assets (
 tenant text NOT NULL DEFAULT '021' CHECK(tenant='021'),
 kind text NOT NULL DEFAULT 'rows' CHECK(kind='rows'),
 id text NOT NULL CHECK(id ~ '^[a-zA-Z0-9_-]{24}$'),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 12 AND 3500000),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
 PRIMARY KEY(tenant,id),
 FOREIGN KEY(tenant,kind,id) REFERENCES cv021.records(tenant,kind,id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED
);
REVOKE ALL ON cv021.private_assets FROM PUBLIC,cv021_runtime;

CREATE FUNCTION cv021.store_asset() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 encoded text := NEW.body#>>'{data,body}';
 key_hash text := NEW.body#>>'{data,assetHash}';
 picture bytea;
BEGIN
 IF NEW.body->>'kind' IN ('private','catalog image','packing') AND NEW.body->>'state'<>'withdrawn' THEN
   IF encoded IS NOT NULL THEN
     picture := decode(encoded,'base64');
     IF substring(picture,1,4)<>decode('52494646','hex') OR substring(picture,9,4)<>decode('57454250','hex')
       OR replace(encode(picture,'base64'),chr(10),'')<>encoded THEN RAISE EXCEPTION 'Invalid normalized image'; END IF;
     key_hash := encode(sha256(convert_to(encoded,'UTF8')),'hex');
     INSERT INTO cv021.private_assets(id,bytes,fingerprint) VALUES (NEW.id,picture,key_hash)
       ON CONFLICT(tenant,id) DO UPDATE SET bytes=excluded.bytes,fingerprint=excluded.fingerprint;
     NEW.body := jsonb_set(NEW.body #- '{data,body}', '{data,assetHash}',to_jsonb(key_hash));
   ELSIF key_hash IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM cv021.private_assets a WHERE a.tenant=NEW.tenant AND a.id=NEW.id AND a.fingerprint=key_hash
   ) THEN RAISE EXCEPTION 'Unmatched 021 attachment';
   END IF;
 ELSE
   IF NEW.body->>'kind' IN ('private','catalog image','packing') OR key_hash IS NOT NULL THEN
     NEW.body := NEW.body #- '{data,assetHash}' #- '{data,body}';
   END IF;
   key_hash := NULL;
 END IF;
 IF TG_OP='UPDATE' AND key_hash IS NULL AND OLD.body->'data'?'assetHash' THEN
   DELETE FROM cv021.private_assets WHERE tenant=NEW.tenant AND id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION cv021.store_asset() FROM PUBLIC;
CREATE TRIGGER cv021_store_asset BEFORE INSERT OR UPDATE ON cv021.records
 FOR EACH ROW WHEN (NEW.kind='rows') EXECUTE FUNCTION cv021.store_asset();

-- Only authenticated service calls use these functions. An individual fetch also checks revision and expiry.
CREATE FUNCTION cv021.fetch_asset(asset_id text, expected_hash text, generation bigint)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT replace(encode(a.bytes,'base64'),chr(10),'') FROM cv021.private_assets a
 JOIN cv021.records r USING(tenant,kind,id)
 JOIN cv021.revision s USING(tenant)
 WHERE a.tenant='021' AND a.id=asset_id AND s.version=generation AND a.fingerprint=expected_hash
 AND r.body#>>'{data,assetHash}'=a.fingerprint AND (
    (r.body->>'kind'='catalog image' AND r.body->>'state'='approved') OR
    ((r.body->>'until')::bigint>extract(epoch FROM statement_timestamp())*1000 AND
     (r.body->>'kind'='private' OR (r.body->>'kind'='packing' AND r.body->>'state'='published')))
 )
$$;
-- The compatibility and recovery path expands the original row image in the same snapshot.
CREATE FUNCTION cv021.recovery_cells() RETURNS TABLE(kind text,id text,body jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.kind,r.id,CASE WHEN a.id IS NULL THEN r.body ELSE
  jsonb_set(r.body #- '{data,assetHash}','{data,body}',to_jsonb(replace(encode(a.bytes,'base64'),chr(10),''))) END
 FROM cv021.records r LEFT JOIN cv021.private_assets a USING(tenant,kind,id) WHERE r.tenant='021'
 UNION ALL SELECT 'posts',p.id,p.body FROM cv021.postings p WHERE p.tenant='021'
$$;
REVOKE ALL ON FUNCTION cv021.fetch_asset(text,text,bigint), cv021.recovery_cells() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cv021.fetch_asset(text,text,bigint), cv021.recovery_cells() TO cv021_runtime;
