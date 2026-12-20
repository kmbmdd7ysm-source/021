-- Operates exclusively in the dedicated 021 trial schema. One short-lived opaque counter per bucket.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cv021.environment WHERE id='isolated-preview')
     OR NOT EXISTS (SELECT 1 FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='preview' AND body='"isolated"'::jsonb)
  THEN RAISE EXCEPTION '021 preview required';
  END IF;
END $$;
CREATE TABLE cv021.request_limits (
  digest text PRIMARY KEY CHECK(digest ~ '^[0-9a-f]{64}$'),
  hits integer NOT NULL CHECK (hits BETWEEN 1 AND 301),
  expires timestamptz NOT NULL
);
CREATE INDEX cv021_limits_expiry ON cv021.request_limits(expires);
REVOKE ALL ON cv021.request_limits FROM PUBLIC, cv021_runtime;
CREATE FUNCTION cv021.admit(client_key text, category text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  deadline timestamptz;
  tally integer;
  ceiling integer := CASE category WHEN 'read' THEN 300 WHEN 'write' THEN 70 WHEN 'auth' THEN 12 ELSE 0 END;
  stamp timestamptz := statement_timestamp();
BEGIN
  IF ceiling=0 OR client_key IS NULL OR client_key !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid quota bucket';
  END IF;
  DELETE FROM cv021.request_limits WHERE digest IN (
    SELECT digest FROM cv021.request_limits WHERE expires<=stamp AND digest<>client_key
    ORDER BY expires LIMIT 80 FOR UPDATE SKIP LOCKED
  );
  INSERT INTO cv021.request_limits AS q(digest,hits,expires)
    VALUES (client_key,1,stamp + interval '60 seconds')
  ON CONFLICT (digest) DO UPDATE SET
    hits=CASE WHEN q.expires<=stamp THEN 1 ELSE least(q.hits+1,ceiling+1) END,
    expires=CASE WHEN q.expires<=stamp THEN excluded.expires ELSE q.expires END
  RETURNING hits,expires INTO tally,deadline;
  IF tally<=ceiling THEN RETURN 0; END IF;
  RETURN greatest(1,ceil(extract(epoch FROM deadline-stamp))::int);
END $$;
REVOKE ALL ON FUNCTION cv021.admit(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cv021.admit(text,text) TO cv021_runtime;

-- Project just the rows needed for catalog visibility, using a single snapshot.
CREATE FUNCTION cv021.catalog_cells(subject text)
RETURNS TABLE(kind text, id text, body jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT r.kind,r.id,CASE r.kind
    WHEN 'profiles' THEN jsonb_build_object('member',r.body->'member','attr',r.body->'attr')
    WHEN 'variants' THEN jsonb_build_object('id',r.id,'name',r.body->'name','price',r.body->'price',
      'media',r.body->'media','mode',r.body->'mode','size',r.body->'size','available',r.body->'available')
    ELSE r.body END
  FROM cv021.records r
  WHERE r.tenant='021' AND subject ~ '^[A-Za-z0-9_-]{24}$' AND (
    r.kind='variants' OR (r.kind='cfg' AND r.id IN ('tiers','preview')) OR
    (r.kind='profiles' AND r.id=subject) OR
    (r.kind='rows' AND (
      (r.body->>'kind'='drop' AND r.body->>'state'='approved') OR
      (r.body->>'owner'=subject AND r.body->>'kind' IN ('redemption','points'))
    ))
  )
$$;
REVOKE ALL ON FUNCTION cv021.catalog_cells(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cv021.catalog_cells(text) TO cv021_runtime;
