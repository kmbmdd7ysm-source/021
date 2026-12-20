# 021 and Center Vision

**Integration owner** — Center Vision engineering and the 021 business owner. The local bridge is compiled and unit tested. A real staging tenant and identity have not been used.

## Boundary and current decisions
The upstream baseline is `5f68e06da66f9fe0da8b5a92c172947dc96e8ec7` on Center-Vision-. The local branch is `feature/021-isolated`. The storefront is independently installable under `ventures/021`. It uses server-rendered TypeScript, a shared transactional adapter and isolated store, which avoids changing the root workspace graph, shared Prisma schema or existing business routes. CV remains the intended system of record.

Only the application module activation, new Nest module, its tests and a new Next.js page are in [the integration patch](center-vision.patch). The default API feature switch is off. No existing user gets an assignment. There is no cross-business consolidation endpoint here.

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

`variants`, `profiles`, `orders`, `routes`, `cfg`, `rows`, `events`, `jobs` and `audit` are record kinds. Subtypes of `rows` include invitations, receipts and service records. `posts` live separately. See [model.ts](../src/model.ts) for field shapes. The shared adapter locks 21021 inside one transaction and writes only changed records. A failed write rolls back the complete command. The prototype reads the tenant snapshot under this lock. Partitioned queries, indexes, row-level concurrency, object storage and scale tests are required before production. No async replication or shadow production ledger runs here.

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
1. Use a disposable, access-restricted clone of the stated baseline with a disposable LegalEntity. Confirm no production DSN, secrets or business records are present. In a separate checkout, review `git apply --check ventures/021/docs/INTEGRATION.md` before applying only this patch. The local feature branch already contains the change.
2. Review [attach.sql](../sql/attach.sql). Use `SET cv021.entity` for the approved disposable LegalEntity ID on the same connection. Execute the opt-in script only on that clone. It adds BU-021, BR-021, 021.access and eight scoped roles. Verify the existing brand count and unrelated sentinel before and after. Assign a named MFA test identity just one new role on BR-021 through the existing CV process with no location grant.
3. Apply [up.sql](../sql/up.sql) to a dedicated staging database. Scope the service login to this schema. Set the database-side marker `cv021.environment` to `stage`. Provision reviewed 021 configuration, variants, routes, opening stock and balances through the CV integration owner using the typed contract. No generic importer or automatic fixture seed runs on staging. The adapter checks the marker and a configuration record on every transaction. Setting only the URL is insufficient.
4. Supply a secret manager value of at least 32 random bytes as `CV021_BRIDGE_SECRET` on both services. Set `CV021_ENABLED=true` only for the isolated CV API. Set `CV021_STAGE_URL` only on the 021 service with verified TLS. Disable the lab flag. Supply an approved `CV021_PASSPORT_ORIGIN` for absolute QR destinations. Keep all sandbox services private and never route real customers here.
5. The CV page `/[locale]/app/021` calls `POST /v1/cv021/ticket` using existing bearer auth and `x-cv-brand-id: BR-021`. The controller requires active MFA user, role, grant expiry and active brand and business unit. Paste the one-use ticket into `/[locale]/cv` within 60 seconds. The 021 staff cookie lasts five minutes. Confirm denial for a foreign role, expired ticket, replay, missing MFA and revoked assignment. Review revocation latency and production SSO before release.
6. Verify role-specific access using [operations.ts](../src/operations.ts) and [office.ts](../src/office.ts). Exercise bilingual checkout, callback, cost receipt, refund, exports, CSP, audit and rollback against the staging clone. Capture correlation IDs and redacted results. Keep staging status unverified until then.

## Recovery
Stop the 021 process and disable `CV021_ENABLED`. Revoke 021 grants. [detach.sql](../sql/detach.sql) inactivates only the new brand and business unit. [down.sql](../sql/down.sql) archives the 021 schema by renaming it. [recover.sql](../sql/recover.sql) restores that name after collision checks. Re-enabling the business requires authorized reactivation of the existing rows. Do not rerun the insert script over them. Retain audit and journal records and independently verify the other tenants.

