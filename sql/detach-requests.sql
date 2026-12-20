-- After restoring the previous Edge function and server. Preserve historical commerce records.
BEGIN;
REVOKE EXECUTE ON FUNCTION cv021.admit(text,text) FROM cv021_runtime;
REVOKE EXECUTE ON FUNCTION cv021.catalog_cells(text) FROM cv021_runtime;
ALTER FUNCTION cv021.catalog_cells(text) RENAME TO catalog_cells_detached;
ALTER FUNCTION cv021.admit(text,text) RENAME TO admit_detached;
ALTER TABLE cv021.request_limits RENAME TO request_limits_detached;
ALTER INDEX cv021.cv021_limits_expiry RENAME TO cv021_limits_detached_expiry;
COMMIT;
