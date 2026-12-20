-- Preview concurrency only. Do not mix direct and HTTP writers.
CREATE TABLE cv021.revision (tenant text PRIMARY KEY CHECK(tenant='021'), version bigint NOT NULL DEFAULT 0);
INSERT INTO cv021.revision(tenant) VALUES ('021');
CREATE TABLE cv021.gateway (id text PRIMARY KEY CHECK(id='preview'), verifier text NOT NULL CHECK(length(verifier)=64));
REVOKE ALL ON cv021.gateway,cv021.revision FROM PUBLIC;
GRANT SELECT,UPDATE ON cv021.revision TO cv021_runtime;
GRANT cv021_runtime TO postgres;
