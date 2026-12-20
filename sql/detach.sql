BEGIN;
UPDATE "Brand" SET status='INACTIVE',"updatedAt"=now() WHERE id='cv021-brand' AND code='021';
UPDATE "BusinessUnit" SET status='INACTIVE',"updatedAt"=now() WHERE id='cv021-unit' AND code='021';
COMMIT;
