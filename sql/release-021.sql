-- Run only through the Center Vision migration role, during an approved release.
-- Bind cv021.approver, cv021.approval_session and cv021.commercial_approval
-- in the same transaction. Never include the session identifier in the audit.
-- The storefront also requires live mode and release approval on Vercel.
DO $release$
DECLARE
  actor text := current_setting('cv021.approver',true);
  rev bigint;
  cfg jsonb;
  methods text[];
  first_methods text[];
  balance_methods text[];
  bank boolean;
  entry jsonb;
  code constant text := 'commercial-release-021-v1';
BEGIN
  SELECT revision INTO rev FROM cv021.business WHERE tenant='021' AND mode='prelaunch' FOR UPDATE;
  IF NOT FOUND OR current_setting('cv021.commercial_approval',true) IS DISTINCT FROM 'BR-021'
    OR NOT EXISTS (SELECT FROM cv021.active_grants WHERE staff=actor AND role='owner'
      AND session_id=current_setting('cv021.approval_session',true))
    THEN RAISE EXCEPTION 'Explicit approval from the current 021 owner session required'; END IF;

  SELECT jsonb_object_agg(id,body) INTO cfg FROM cv021.records WHERE tenant='021' AND kind='cfg';
  methods := string_to_array(cfg->>'methods',',');
  first_methods := coalesce(string_to_array(cfg->>'firstMethods',','),methods);
  balance_methods := coalesce(string_to_array(cfg->>'balanceMethods',','),methods);
  IF (cfg->>'authority'='center' AND cfg->>'location'='021' AND cfg->>'gallery'='021-caps-v1'
    AND (cfg->>'fx')::int > 0 AND (cfg->>'standard')::int > 0 AND (cfg->>'cost_standard')::int > 0
    AND (cfg->>'days')::int=15 AND (cfg->>'deposit')::int IN (0,50)
    AND cardinality(methods)>0 AND methods <@ ARRAY['bank','cod']
    AND first_methods && methods) IS NOT TRUE
    THEN RAISE EXCEPTION 'Verify 021 costs, packaging, reservation terms and manual payment methods'; END IF;

  bank := 'bank'=ANY(methods)
    AND btrim(cfg->>'bankName')<>'' AND btrim(cfg->>'bankHolder')<>''
    AND btrim(cfg->>'bankAccount') ~ '^[A-Za-z0-9 -]{6,48}$';
  -- At least one product must work end to end. Ineligible variants stay isolated.
  IF NOT EXISTS (
    WITH eligible AS (
    SELECT v.body->>'mode'='pre' AS pre,
      'cod'=ANY(methods)
        AND (coalesce(cfg->>'cashCities','')='' OR r.id=ANY(regexp_split_to_array(btrim(cfg->>'cashCities'),'\s*,\s*')))
        AND (coalesce(cfg->>'cashCarriers','')='' OR r.body->>'carrier'=ANY(regexp_split_to_array(btrim(cfg->>'cashCarriers'),'\s*,\s*'))) AS cash,
      r.body->>'cod'='true' AS courier
    FROM cv021.records v JOIN cv021.records r ON r.tenant=v.tenant AND r.kind='routes'
    WHERE v.tenant='021' AND v.kind='variants' AND v.body->>'publication'='published'
      AND v.body->>'location'='021' AND (v.body->>'cost')::int>0
      AND (v.body#>>'{price,LYD}')::int>0 AND v.body#>>'{media,0}'<>v.body#>>'{media,1}'
      AND ((v.body->>'mode'='ready' AND (v.body->>'available')::int>0)
        OR (v.body->>'mode'='pre' AND (v.body->>'incoming')::int>0))
      AND EXISTS (SELECT FROM cv021.records e WHERE e.tenant=v.tenant AND e.kind='events'
        AND e.body->>'kind'='inventory' AND e.body#>>'{data,sku}'=v.id AND e.body->>'state'='posted')
      AND r.body->>'active'='true' AND r.body->>'currency'='LYD'
      AND coalesce(r.body->>'country','') IN ('','LY') AND btrim(r.body->>'carrier')<>''
      AND r.body->>'city'=r.id AND (r.body->>'rate')::int>=0 AND (r.body->>'days')::int>=0
      AND NOT (coalesce(r.body->'exclude','[]'::jsonb) ? v.id)
    )
    SELECT FROM eligible WHERE
      ((bank AND 'bank'=ANY(first_methods)) OR (cash AND 'cod'=ANY(first_methods) AND
        (CASE WHEN pre THEN btrim(cfg->>'cashInstructions')<>''
          AND (cfg->>'cashMode'='point' OR (cfg->>'cashMode'='courier' AND courier))
         ELSE courier AND coalesce(cfg->>'deliveryCash','on')='on' END)))
      AND (NOT pre OR coalesce(cfg->>'fullPayment','on')='on'
        OR (coalesce(cfg->>'splitPayment','on')='on' AND
          ((bank AND 'bank'=ANY(balance_methods)) OR
           (cash AND courier AND coalesce(cfg->>'deliveryCash','on')='on' AND 'cod'=ANY(balance_methods)))))
  ) THEN RAISE EXCEPTION 'No published 021 stock with an eligible LYD route and payment method'; END IF;

  entry:=jsonb_build_object('id',code,'kind','commercial release','state','approved','owner',actor,
    'at',floor(extract(epoch FROM now())*1000),'until',0,'link','',
    'data',jsonb_build_object('from','prelaunch','to','live','methods',cfg->>'methods'));
  IF (cv021.dispatch(jsonb_build_object('tenant','021','action','apply','version',rev::text,
      'updates',jsonb_build_array(jsonb_build_object('kind','audit','id',code,'body',entry)),
      'deletes','[]'::jsonb),gen_random_uuid())->>'ok') IS DISTINCT FROM 'true'
    THEN RAISE EXCEPTION '021 release revision conflict'; END IF;
  UPDATE cv021.business SET mode='live' WHERE tenant='021' AND mode='prelaunch';
  IF NOT FOUND THEN RAISE EXCEPTION '021 release state changed'; END IF;
END $release$;
