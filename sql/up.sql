CREATE SCHEMA IF NOT EXISTS cv021;
CREATE TABLE IF NOT EXISTS cv021.records (
 tenant text NOT NULL DEFAULT '021' CHECK (tenant='021'), kind text NOT NULL, id text NOT NULL,
 body jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant,kind,id)
);
CREATE INDEX IF NOT EXISTS by_owner ON cv021.records(tenant,kind,(body->>'owner'));
CREATE TABLE IF NOT EXISTS cv021.postings(
 tenant text NOT NULL DEFAULT '021' CHECK(tenant='021'), id text NOT NULL, body jsonb NOT NULL,
 PRIMARY KEY(tenant,id), CHECK((body->>'amount')::bigint>0 AND body->>'debit'<>body->>'credit')
);
CREATE OR REPLACE FUNCTION cv021.no_edit() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN RAISE EXCEPTION 'Use linked reversals'; END $$;
CREATE OR REPLACE TRIGGER posted BEFORE UPDATE OR DELETE ON cv021.postings FOR EACH ROW EXECUTE FUNCTION cv021.no_edit();
CREATE OR REPLACE TRIGGER history BEFORE UPDATE OR DELETE ON cv021.records FOR EACH ROW WHEN (OLD.kind IN ('audit','events')) EXECUTE FUNCTION cv021.no_edit();
REVOKE ALL ON SCHEMA cv021 FROM PUBLIC;
