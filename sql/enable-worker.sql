-- Apply only after validating the isolated origin, extensions and worker. Never place a key in cron.job.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM cv021.environment WHERE id='isolated-preview')
 OR NOT EXISTS(SELECT 1 FROM cv021.maintenance WHERE tenant='021' AND origin IS NOT NULL)
 THEN RAISE EXCEPTION '021 worker is not provisioned'; END IF;
END $$;
UPDATE cv021.maintenance SET active=true WHERE tenant='021';
SELECT cron.schedule('cv021-expiry','* * * * *','SELECT cv021.tick()');
