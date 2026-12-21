-- 021 only. Stage the owner's proposed distribution for review. No sellable stock,
-- purchase, reservation, cost or financial posting is created by this operation.
DO $opening$
DECLARE
  rev bigint;
  plan jsonb;
  entry jsonb;
  key constant text := 'opening-021-v1';
BEGIN
  SELECT revision INTO STRICT rev FROM cv021.business WHERE tenant='021' FOR UPDATE;
  IF EXISTS (SELECT FROM cv021.records WHERE tenant='021' AND kind='audit'
     AND id=key AND body->>'kind'='opening proposal') THEN RETURN; END IF;
  IF EXISTS (SELECT FROM cv021.records WHERE tenant='021' AND kind='audit' AND id=key)
     OR NOT EXISTS (SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg'
        AND id='gallery' AND body='"021-caps-v1"')
     OR NOT EXISTS (SELECT FROM cv021.business WHERE tenant='021' AND mode='prelaunch')
     THEN RAISE EXCEPTION 'Unexpected opening scope'; END IF;
  WITH items AS (
    SELECT id,body->>'model' model,body->>'size' size
    FROM cv021.records WHERE kind='variants' AND tenant='021' AND body ? 'galleryFolder'
      AND body->>'location'='021' AND id=(body->>'model')||'-'||(body->>'size')
  ), models AS (
    SELECT model, array_agg(size ORDER BY size) sizes FROM items GROUP BY model
  )
  SELECT jsonb_object_agg(id,CASE size WHEN 'OS' THEN '5' WHEN '58' THEN '3' ELSE '1' END)
    INTO plan FROM items
  HAVING count(*)=174 AND (SELECT count(*) FROM models)=92 AND
    (SELECT bool_and(sizes=ARRAY['OS'] OR sizes=ARRAY['56','58','60']) FROM models);
  IF plan IS NULL OR (SELECT sum(value::integer) FROM jsonb_each_text(plan))<>460
     THEN RAISE EXCEPTION 'Reconcile the model and size list first'; END IF;
  entry:=jsonb_build_object('id',key,'kind','opening proposal','state','proposed','owner','021',
    'at',floor(extract(epoch FROM now())*1000),'until',0,'link','',
    'data',plan||jsonb_build_object('reason','Proposed sizes only. Verify actual counts and values before posting.'));
  IF (cv021.dispatch(jsonb_build_object('tenant','021','action','apply','version',rev::text,
      'updates',jsonb_build_array(jsonb_build_object('kind','audit','id',key,'body',entry)),
      'deletes','[]'::jsonb),gen_random_uuid())->>'ok') IS DISTINCT FROM 'true'
    THEN RAISE EXCEPTION 'Opening proposal conflict'; END IF;
END $opening$;
