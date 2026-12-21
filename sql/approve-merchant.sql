-- 021 only. Apply through the CV migration role after commercial release,
-- merchant certification and an authenticated owner approval in the same session.
BEGIN;
SET LOCAL lock_timeout='3s';
DO $migration$
DECLARE
  previous text := $guard$b->>'method' NOT IN ('bank','cod','credit')$guard$;
  replacement text := $guard$(
    (coalesce(b->>'method','') NOT IN ('bank','cod','credit') AND (
      b->>'currency'=b->'route'->>'currency' AND
      ((b->>'method'='card' AND b->>'currency'='USD' AND EXISTS (
        SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg'
        AND id='usdCheckout' AND body='"stripe-v1"'))
      OR (b->>'method' IN ('local','jawwal') AND b->>'currency'='LYD' AND
        jsonb_array_length(b->'installments')>0 AND EXISTS (
        SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg'
        AND id=(b->>'method')||'Checkout' AND body=to_jsonb((b->>'method')||'-v1'))))
    ) IS NOT TRUE)
    OR EXISTS (SELECT FROM jsonb_array_elements(b->'installments') AS t(piece)
      WHERE coalesce(piece->>'method','') NOT IN ('bank','cod')
      AND (piece->>'method' IN ('local','jawwal') AND piece->>'currency'='LYD'
        AND b->>'currency'='LYD' AND b->'route'->>'currency'='LYD' AND EXISTS (
        SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg'
        AND id=(piece->>'method')||'Checkout' AND body=to_jsonb((piece->>'method')||'-v1'))) IS NOT TRUE)
  )$guard$;
  contract text := current_setting('cv021.merchant_approved',true);
  config_id text := CASE contract WHEN 'stripe-v1' THEN 'usdCheckout'
     WHEN 'local-v1' THEN 'localCheckout' WHEN 'jawwal-v1' THEN 'jawwalCheckout' END;
  definition text;
  actor text := current_setting('cv021.approver',true);
BEGIN
  PERFORM 1 FROM cv021.business WHERE tenant='021' AND mode='live' FOR UPDATE;
  IF NOT FOUND OR config_id IS NULL
    OR NOT EXISTS (SELECT FROM cv021.active_grants WHERE staff=actor AND role='owner'
      AND session_id=current_setting('cv021.approval_session',true))
    THEN RAISE EXCEPTION 'Live 021 tenant and explicit owner approval required'; END IF;
  IF EXISTS (SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id=config_id)
    THEN RAISE EXCEPTION 'Contract already configured'; END IF;
  SELECT pg_get_functiondef('cv021.dispatch(jsonb,uuid)'::regprocedure) INTO STRICT definition;
  IF position(replacement IN definition)=0 THEN
   IF position(previous IN definition)=0 OR position('b->>''method''=''card''' IN definition)>0
    OR position('state<>''live''' IN definition)=0
    OR length(definition)-length(replace(definition,previous,''))<>length(previous)
    THEN RAISE EXCEPTION 'Review the current 021 dispatch contract'; END IF;
   EXECUTE replace(definition,previous,replacement);
  END IF;
  IF cv021.dispatch(jsonb_build_object('action','apply','tenant','021',
      'version',(SELECT revision::text FROM cv021.business WHERE tenant='021'),
      'updates',jsonb_build_array(
        jsonb_build_object('kind','cfg','id',config_id,'body',contract),
        jsonb_build_object('kind','audit','id',config_id||'-v1','body',
          jsonb_build_object('kind','merchant approval','id',config_id||'-v1','owner',actor,
            'at',floor(extract(epoch from now())*1000),'state','approved','until',0,'link','',
            'data',jsonb_build_object('contract',contract)))),
      'deletes','[]'::jsonb),gen_random_uuid())->>'ok' IS DISTINCT FROM 'true'
    THEN RAISE EXCEPTION 'Failed 021 merchant activation'; END IF;
END $migration$;
COMMIT;
