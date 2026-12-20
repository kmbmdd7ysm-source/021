-- Only on the isolated free 021 project. Inert until a verified origin is configured.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM cv021.environment WHERE id='isolated-preview')
  OR NOT EXISTS(SELECT 1 FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='preview' AND body='"isolated"'::jsonb)
 THEN RAISE EXCEPTION 'Isolated 021 preview required'; END IF;
END $$;
-- The isolated project uses the native Cron and HTTP extensions.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE TABLE cv021.maintenance (
 tenant text PRIMARY KEY CHECK(tenant='021'),
 active boolean DEFAULT false NOT NULL,
 origin text CHECK(encode(sha256(convert_to(origin,'UTF8')),'hex')='a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067'),
 proof text CHECK (length(proof)=64), expires timestamptz, last_request bigint,
 last_success timestamptz, last_start timestamptz, failures integer NOT NULL DEFAULT 0,
 report jsonb, CHECK (NOT active OR origin IS NOT NULL)
);
INSERT INTO cv021.maintenance(tenant) VALUES('021');
REVOKE ALL ON cv021.maintenance FROM PUBLIC,cv021_runtime;

CREATE FUNCTION cv021.tick() RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
 state cv021.maintenance%ROWTYPE;
 token text;
 sent bigint;
 stamp bigint := floor(extract(epoch FROM statement_timestamp())*1000);
 prev bigint;
 tripoli integer := extract(hour FROM (statement_timestamp() AT TIME ZONE 'Africa/Tripoli'));
 quiet text[];
BEGIN
 SELECT * INTO state FROM cv021.maintenance WHERE tenant='021' AND active FOR UPDATE SKIP LOCKED;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM cv021.environment WHERE id='isolated-preview') OR
    NOT EXISTS(SELECT 1 FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='preview' AND body='"isolated"'::jsonb)
 THEN RETURN false; END IF;
 DELETE FROM cv021.request_limits WHERE digest IN (
   SELECT digest FROM cv021.request_limits WHERE expires<=statement_timestamp() ORDER BY expires LIMIT 1000 FOR UPDATE SKIP LOCKED
 );
 IF state.last_start>statement_timestamp()-interval '55 seconds'
    OR (state.proof IS NOT NULL AND state.expires>statement_timestamp()) OR state.failures>=5
 THEN RETURN false; END IF;
 prev:=coalesce(extract(epoch FROM state.last_success)*1000,0);
 SELECT string_to_array(body#>>'{}',',') INTO quiet FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='quiet';
 IF NOT EXISTS(
  SELECT 1 FROM cv021.records WHERE tenant='021' AND (
    (kind='orders' AND body->>'status'='holding' AND (body->>'expires')::bigint<=stamp)
    OR (kind='jobs' AND body->>'kind' IN ('price','restock','notice') AND body->>'state'='queued'
        AND (body->>'until')::bigint<=stamp AND tripoli<quiet[1]::int AND tripoli>=quiet[2]::int)
    OR (kind='rows' AND (
        (body->>'kind' IN ('private','wardrobe','packing','submission','search','waitlist','recipient')
         AND (body->>'until')::bigint BETWEEN 1 AND stamp)
        OR (body->>'kind'='redemption' AND body->>'state'='claimed' AND (body->>'until')::bigint<=stamp)
        OR (body->>'kind'='revision' AND body->>'state'<>'withdrawn' AND
            ((body->>'at')::bigint BETWEEN prev+1 AND stamp OR (body->>'until')::bigint BETWEEN prev+1 AND stamp))
        OR (body->>'kind'='attribution' AND (body->>'state'='reversed' OR
           (body->>'state'='pending' AND (body->>'until')::bigint<=stamp)) AND
           (state.last_success IS NULL OR state.last_success<now()-interval '1 hour'))
    ))
  )
 ) THEN RETURN false; END IF;
 token:=replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
 SELECT net.http_post(url:=state.origin||'/functions/v1/cv021-maintain',body:='{}'::jsonb,
   headers:=jsonb_build_object('Content-Type','application/json','x-021-tick',token),timeout_milliseconds:=12000) INTO sent;
 UPDATE cv021.maintenance SET proof=encode(sha256(convert_to(token,'UTF8')),'hex'),
   expires=statement_timestamp()+interval '50 seconds',last_start=statement_timestamp(),
   failures=failures+1,last_request=sent WHERE tenant='021';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION cv021.tick() FROM PUBLIC,cv021_runtime;
