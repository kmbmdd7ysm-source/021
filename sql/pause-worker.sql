-- Target the 021 schedule only. Keep the extensions and all records.
BEGIN;
UPDATE cv021.maintenance SET active=false,proof=NULL WHERE tenant='021';
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname='cv021-expiry' AND command='SELECT cv021.tick()';
COMMIT;
