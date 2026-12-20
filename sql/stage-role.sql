-- Isolated project only. No public default privileges or cross-brand DDL.
CREATE ROLE cv021_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA cv021 TO cv021_runtime;
GRANT SELECT ON cv021.environment,cv021.active_grants TO cv021_runtime;
GRANT SELECT,INSERT ON cv021.postings TO cv021_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON cv021.records TO cv021_runtime;
CREATE ROLE cv021_identity NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO cv021_identity;
DO $$ DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['User','Role','RolePermission','UserPermissionOverride','UserRole','Session','Permission','Currency','Brand','BusinessUnit','LegalEntity','Location'] LOOP
   EXECUTE format('GRANT SELECT ON public.%I TO cv021_identity',t);
   EXECUTE format('CREATE POLICY cv021_identity_read ON public.%I FOR SELECT TO cv021_identity USING (true)',t);
 END LOOP;
END $$;
