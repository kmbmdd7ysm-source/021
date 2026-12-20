# 021 and Center Vision

## Current operational boundary

The Center Vision bridge from PR 97 is extended by PRs 101 and 102. The existing Center Vision API handles only the two dedicated 021 endpoints locally. Other business traffic follows the original routes. The web ticket route forwards only the bearer, challenge and exact scope to that API. Its identity check uses the existing authenticated profile endpoint. A live session, enabled MFA and active grant must also match in PostgreSQL. The server uses the existing active business code, brand, unit, identity, MFA and grant checks. The signed server operation endpoint uses a separate credential and nonce. Health, catalog, browse and customer order reads use limited projections. Complex mutations currently page through tenant metadata, then commit only changes against the expected revision. Large-volume tuning remains open.

Production without credentials displays the prelaunch page. For the existing authorized CV database use the private migration entry packages/database/cv021/apply.sql with the direct migration role after checking the tenant, cost and restore window. The Vercel API also uses the separately reviewed service.sql access migration. Use a dedicated restricted login with only the two procedure grants. Supply CV021_DATABASE_URL only to the Center Vision production API. No demonstration inventory or commercial terms are included. The matching pause.sql stops operational traffic without altering identity or financial history. Never run the lab attach, detach or recovery scripts on the shared database.

Verify the signed operations endpoint separately from the shared health route. The shared upstream may legitimately report a different revision. Configure CV021_API_ORIGIN and CV021_ADMIN_ORIGIN for the same-origin web handoff and the approved CV021_ADMIN_ORIGIN at the API. Configure CV021_SERVICE_SECRET and CV021_BRIDGE_SECRET on the service and the storefront. Use separate random 36-byte hex values for these and the 021 session and hook secrets. Set CV021_API_ORIGIN, CV021_ADMIN_ORIGIN and CV021_STOREFRONT_ORIGIN to the approved HTTPS origins. NEXT_PUBLIC_CV021_ORIGIN belongs only on the CV web application. Verify matching session grants and the fresh MFA login. Exercise the noncustomer lifecycle on a separately authorized staging target.

The live path requires CV021_MODE set to live, CV021_RELEASE set to approved, matching passport and storefront origins and explicit database mode activation. Do not enable until commercial approval. No external channel is enabled by these variables alone.

An owner may pause catalog access in Configuration and restore the inherited release setting. The pause preserves account and order support. Search visibility is opt-in and applies only to public pages on an approved live storefront. Private drops, previews and account pages stay outside the sitemap. The initial prelaunch state can never be upgraded by the publishing UI.

An optional CV021_MEDIA_ORIGIN must be an approved, dedicated HTTPS media origin. Only files under /021/ are accepted. The catalog editor accepts an asset license reference, a silent WebM or MP4, and a self-contained static GLB 2.0 file up to 12 MiB. Configure CORS and Content-Length on the asset server. A poster revision can reference that product. Removing the reference restores the stills. Real media and physical camera calibration require separate review.

## Original laboratory contract

| Authority | Writable surface | Consumer and boundary |
|---|---|---|
| CV identity and MFA | Existing CV user, assignment and scope system | Signed short-lived one-use ticket, authenticated subject and one 021 role |
| CV 021 catalog and pricing | Catalog, fit chart, pricing and program actions | Projected SKUs only. Availability, program, totals and quote fingerprint checked on confirmation |
| CV 021 stock and orders | Transactional commands in commerce, operations and lots | Held, allocated, incoming, sellable, damaged and inspection quantities separated. Ordered parcel histories use staff events |
| CV 021 finance | Signed adapter events, staff review, settlement, journal and linked correction | Original currency and FX snapshot retained. Deposits post to advances. Delivery earns the sale |
| 021 buyer | Authenticated session and optional recovery key | Private images, claim, preferences and feedback. Opaque share and vote links expose constrained fields |
| CV 021 marketing | Scheduled bilingual copy, media selections, rights and approved programs | Storefront reads on request. All messages remain internal drafts |

## Schema and transaction contract
[up.sql](../sql/up.sql) creates `cv021.records(tenant,kind,id,body,updated)` and `cv021.postings(tenant,id,body)`. The first stores typed JSONB aggregates keyed by tenant, kind and ID. The second is an append-only double-entry journal. `tenant='021'` is a SQL check and an adapter invariant. The reference service rejects foreign tenant headers. Updates and deletes to posted entries, audit and event records are blocked by triggers. The staging role must have no DDL or trigger-bypass rights. SQL is parameterized.

`variants`, `profiles`, `orders`, `routes`, `cfg`, `rows`, `events`, `jobs` and `audit` are record kinds. Subtypes of `rows` include invitations, receipts and service records. `posts` live separately. See [model.ts](../src/model.ts) for field shapes. The direct PostgreSQL adapter locks 21021 inside one transaction and writes only changed records. A failed write rolls back the complete command. The prototype reads the tenant snapshot under this lock. Partitioned queries, indexes, row-level concurrency, object storage and scale tests are required before production. No async replication or shadow production ledger runs here.

Order holds use the owner plus submit key, stock revalidation and an expiry. Consumed SKUs move once from available or incoming to held, then allocated. Cancellation releases only active lines. Customer returns enter inspection. Provider events are deduplicated by event and paid reference. A late or mismatched receipt enters a suspense refund queue. Notices and refunds commit with the state change. Failed refund attempts back off and reach the failed queue after four failures. Staff replay requires permission and a reason. No worker sends money or messages.

## Local API examples
With the local server running, the following commands read the public projection and check the tenant guard.

```sh
curl --fail -H 'x-cv-brand-id: 021' http://127.0.0.1:3000/api/v1/catalog
curl -i -H 'x-cv-brand-id: other' http://127.0.0.1:3000/api/v1/catalog
```

The second request should return HTTP 403. For `GET /api/v1/orders/{id}` use the owning session. The projection excludes the address, phone, internal costs, tracking credential and receipt digest. Tracking by opaque code has a narrower status view and a 90-day limit. Browser writes go to `/{lang}/do/{action}` as URL-encoded forms with the session-bound CSRF value. A repeated submit key returns the existing order.

`POST /api/v1/events` accepts the following shape as an exact UTF-8 JSON body. Values here are illustrative. The test adapter computes a hexadecimal HMAC-SHA256 over the exact bytes in `x-signature` and checks the order, currency, reference, status and minor amount. No browser return URL authorizes a payment.

```json
{"event":"trial-event-1","reference":"test-capture-1","order":"021-example","currency":"LYD","amount":297000,"status":"paid"}
```

`297000` LYD minor units represent 297.000 LYD. USD uses two decimal places. `fx` is LYD thousandths per USD. An invalid signature fails. The browser simulator invokes the same domain callback in process. Real provider signatures, merchant mapping, hosted sessions, reconciliation imports and failure semantics must be certified separately.

## Staging sequence for CV engineering
1. Choose a fresh restricted CV staging clone that includes PR 97. Confirm the cluster, entity, brand codes, primary keys and backup target. Leave existing tenants untouched. The isolated Supabase project described below already has its own identity subset. Never run the full CV migration sequence over it.
2. Review [attach.sql](../sql/attach.sql). Use `SET cv021.entity` for the approved disposable LegalEntity ID on the same connection. Execute the opt-in script only on that clone. It adds BU-021, BR-021, 021.access and eight scoped roles. Verify the existing brand count and unrelated sentinel before and after. Assign a named MFA test identity just one new role on BR-021 through the existing CV process with no location grant.
3. On the disposable clone apply [up.sql](../sql/up.sql), [integrity.sql](../sql/integrity.sql) and [guard.sql](../sql/guard.sql). Use a constrained service role for 021. Set the database-side `cv021.environment` setting to `stage`. Provision reviewed configuration, variants, rates and opening records. The adapter checks the marker and configuration every transaction. Automatic fixture seeding is off.
4. Provide separate random values of at least 32 bytes for `CV021_SESSION_SECRET`, `CV021_HOOK_SECRET` and the shared `CV021_BRIDGE_SECRET` through the respective secret managers. Set `CV021_ENABLED=true` on the isolated CV API only, `NEXT_PUBLIC_CV021_ORIGIN` on its web build and `CV021_ADMIN_ORIGIN` on 021. Use exact HTTPS origins without a trailing slash. Use `CV021_STAGE_URL` with verified TLS for a direct PostgreSQL staging build. Leave lab mode and edge mode off. `CV021_PASSPORT_ORIGIN` requires separate approval before writing tags.
5. Start at `/[locale]/app/021` in the authorized shell. The browser goes through `/[locale]/cv/start`. CV binds its ticket to the random browser challenge, current staff session, unexpired grant and `BR-021`. The web page returns a short-lived ticket in a URL fragment. The same-origin finish script clears it and submits once. The staff cookie lasts up to five minutes. The view rechecks account status, MFA enrollment, role, brand, business unit, DENY, scope and revocation. Exercise expiry, denial and replay before using any human account.
6. Verify role-specific access using [operations.ts](../src/operations.ts) and [office.ts](../src/office.ts). Exercise bilingual checkout, callback, cost receipt, refund, exports, CSP, audit and rollback against the staging clone. Capture correlation IDs and redacted results. Keep staging status unverified until then.

## Dedicated Supabase rehearsal

The isolated project was created in the approved free organization. The provisioning quote was zero. Only this project received the three [initial migrations](../evidence/isolated.json) and four [subsequent migrations](../evidence/worker.json). It contains a twelve-table identity subset with RLS, a synthetic entity, BU and BR for 021, eight role definitions, and the private commerce schema. There are no human users or active grants. Authorization intentionally fails closed. There is no shared production login.

Use [clone-stage.mjs](../tools/clone-stage.mjs) with an empty-to-schema Prisma SQL diff to reproduce the subset for a **new empty** test database only. In one transaction set `cv021.isolated` locally to `empty-preview` before executing the generated SQL and [stage-role.sql](../sql/stage-role.sql). Follow with [preview.sql](../sql/preview.sql). [up.sql](../sql/up.sql) now embeds the third migration's pinned search path. Seed only the private sample configuration and reviewed fixtures. Set `cfg.preview` to `isolated`. Existing installations must use reviewed incremental migrations.

[The edge function](../supabase/functions/cv021-store/index.ts) accepts a dedicated server-only bearer. Its database table stores a SHA-256 digest of a 36-byte random value encoded as 72 hex characters. It uses application authentication, so the platform JWT check is disabled for this endpoint. The separate [scheduled worker](../supabase/functions/cv021-maintain/index.ts) also authenticates its own requests, using short-lived single-use database challenges. Keep its bootstrap database credential in Supabase. The function verifies the bearer before accepting requests and changes to `cv021_runtime` within the transaction. Snapshot writes compare revisions and reject conflicts. Inventory movements are written with the order and audit references. The journal and audit history reject edits. The runtime cannot read the user table.

Set `CV021_STORE_KEY`, `CV021_EDGE_URL` and the distinct session and hook secrets in **Preview** on [cv-021](https://vercel.com/kmbmdd7ysm-sources-projects/cv-021). A direct PostgreSQL connection and the remote adapter are mutually exclusive. Rotate the gateway verifier and key together during a controlled pause, redeploy the protected preview and check health, wrong-key rejection and reservation release. Avoid the live deployment target. The production build rejects preview credentials. A private preview does not grant permission to use any other business.

The protected preview uses scoped health and catalog queries, a private image table and distributed quotas. Other business transactions still use tenant metadata snapshots, a bounded optimistic retry loop and a serverless function limit of 30 seconds. [The scheduled worker](RUNBOOK.md) handles unattended trial expiration and notification drafts. Further partitioning, capacity testing, outbound delivery and operational disaster recovery require additional qualification. The direct adapter and edge transport have different concurrency controls. Never write through both against the same dataset.


## Disposable clone recovery only
Stop the 021 process and disable `CV021_ENABLED`. Revoke 021 grants. [detach.sql](../sql/detach.sql) inactivates only the new brand and business unit. [down.sql](../sql/down.sql) archives the 021 schema by renaming it. [recover.sql](../sql/recover.sql) restores that name after collision checks. Re-enabling the business requires authorized reactivation of the existing rows. Do not rerun the insert script over them. Retain audit and journal records and independently verify the other tenants.

