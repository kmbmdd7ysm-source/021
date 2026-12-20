# Operating and recovery notes

This package is restricted to an isolated evaluation. It contains no secret, production connection, live merchant credential, carrier integration account or production release switch. Keep its uploads and generated files private. Only use invented people, reference images you control and test orders.

## Start, stop and recover
Use Node 24, the lockfile and the source tree together. Run `npm ci` then `npm run verify`. The default server listens on port 3000. Set `HOST=127.0.0.1` when testing locally. Start the browser-test instance separately with `npm run lab` on 127.0.0.1 port 3102. Stop a local foreground instance with Ctrl+C. SIGINT and SIGTERM close the listener and database. Wait for shutdown before maintenance. Never remove a live database lock.

| Procedure | Command and expected result |
|---|---|
| Seed the isolated test instance | `npm run seed` opens only `runtime/test/data`. On a new instance the catalog contains 13 variants. Running again preserves existing records |
| Archive the stopped test instance | `npm run cleanup` moves `runtime/test` to a dated archive and preserves it. Run seed to create the next test database |
| Back up the stopped evaluation instance | `npm run backup` writes a private gzip under `runtime/backup-…gz` from `runtime/021/data`. Store it on encrypted media with access controls |
| Restore without overwrite | Run `npm run restore -- runtime/backup-…gz` using the printed filename. It creates a new archive directory that contains the database itself and prints the 021 record count. Stop on a mismatch |
| Verify the restore path | `node test/restore.ts` independently checks a disposable dump for a known stock value, a journal entry and an attempted posting mutation |

The backup excludes the session, test-provider and authenticator keys. Keep any required keys in a separate restricted vault. For a local recovery, stop the instance, preserve the old directory, and put the verified recovered database directory at `runtime/021/data` under a fresh, private `runtime/021`. Starting without the previous keys invalidates browser sessions and changes the authenticator. Verify stock counts, order totals and journal balance before admitting test traffic. These utilities refuse the staging URL. The staging DBA owns encrypted snapshots, point-in-time recovery, retention policy and restore rehearsals.

## Day-to-day checks
1. Use a separate staff profile. The console requires an explicit reason for staff mutations. Confirm the active tenant and role. Never paste tokens in a case, event note or screenshot. Parcel notes are visible to the holder of a tracking code. Keep the notes free of names, addresses and supplier evidence.
2. Review the dashboard for drift, late orders and backlog. Check each order’s reservation, payment, shipping history, balance and pending refunds. A due job alone cannot prove a settlement. Never retry a refund until its external state is known. The test worker runs every 30 seconds while the server is on. Reads and order commands also expire holds.
3. Use **Catalog & stock** for item details and barcodes, counts, damaged stock, inspections, transfers and purchases. The bulk entry format is one `SKU,count` per line. Review the before and after values. A stale digest must fail. Receive purchase orders in parts and retain the actual cost components. A returned unit enters quarantine first.
4. In **Cases & approvals**, reconcile each private reference with the correct case. New quote revisions invalidate previous approval forms. Only record external proof acceptance after review. Sandbox production and Restore training start off. No user-facing pickup or point of sale is enabled.
5. In **Publishing**, choose a slot, provide both languages, an internal destination, ordered SKUs where relevant and UTC start/end. Preview the draft from an authorized account and test both languages. Schedule, verify the visible result, then use rollback to withdraw the revision and expose the previous eligible one. Hero headline scheduling is separate. Only add licensed local media under `public/p`. Restart to refresh the allowlist. Film controls appear only when a local MP4 or WebM and a rights reference are present. A silent clip is user-controlled and uses its poster before playback.
6. Use **Demand** for the 30-day cohort, search misses, units, voting and suggested buys. The forecast divides delivered units over 30 days and uses the configured lead time, safety stock, sellable and incoming units. The confidence label is a volume heuristic. A suggestion goes to purchasing review. A suggestion never places a supplier order.
7. In **Finance**, compare processor, bank and COD balances against independent evidence, then review exceptions. All postings use integer minor units. Close only a reconciled period. Preserve correction references. The test console can mark local outcomes only. Tax classification, valuation and commercial rules require an accountant.

## 021 operating controls

- **New SKU and Manufacturer charts** allow the owner to register a barcode, prices, care, front and rear media and accessory constraints. Attach rights-cleared WebP views. Import a complete chart per brand and model with source, version and unit, one size and both bounds per line. Omitted rows disable recommendations. Validate SKU stock before publication.
- **Cases** holds wearer photos for documented rights review and withdrawal. Set a venue agreement and merchant, choose dates and caps, then review before issuing any link. **Tags & samples** records sample issue, inspection and NFC readback. Never publish personal data on a tag. The partner role sees its own codes and aggregate settlements.
- **Orders** accepts a unique tracking reference, a failed attempt, retry with a revised ETA, return in transit and receipt. An undelivered return enters quarantine, reverses the affected amount, preserves unaffected lines and creates a carrier review. Use **Finance** for the separate return cost, including zero if documented. Inspect before restock or write off. Verify the Black serial and protection checklist before dispatch.
- **Finance** reviews each bank installment on its own upload. Each reference can be accepted once. A member may explicitly exchange an eligible pending bank or COD refund for same-currency store credit. Store credit must cover an entire order and cannot be redeemed for cash. Match remittances by unique external reference. A paid partner reversal becomes a receivable until separately collected. Compare the journal and stock movements with original documents.
- **Point of sale** restricts the scanned cash sale to the owner and uses an idempotent sale key. Finance compares actual cash to the shift record. This is a single-location cash test. Document shortages and investigate disputed counts before opening a real register.
- **Health** returns readiness at `/api/v1/health`. Check drift, outstanding refunds, failed jobs, inspections and late-delivery indicators in the control panel. External alerts remain unconfigured. Local process rate limits are insufficient for a distributed production deployment.
- **Hosted test checkout** requires an isolated Stripe test account, its webhook signing secret and the authorized HTTPS origin. Only test keys, non-live Checkout sessions, USD amounts and verified payment intents are accepted. Listen at `/api/v1/stripe`. Test retries, refunds and delayed events with the actual merchant sandbox before changing the release guard. With no test account configured, the site labels payments as simulations. No private key, bank receipt, QR token or test identity belongs in screenshots or issue reports.

## Incident response

| Signal | Containment and verification |
|---|---|
| Incorrect tenant, stale staff role or private image exposure | Remove access to the 021 host, disable the bridge, revoke grants and rotate affected keys. Retain redacted event IDs. Inspect access and deletion logs. Verify denials for unrelated profiles and foreign brands before restoring access |
| Missing, duplicated or late payment | Pause the affected method in Configuration. Preserve the event reference and statement. Compare exact minor amount, FX and state. Check suspense and refund jobs. A late callback must never allocate stock a second time |
| Quantity drift, lost shipment or damage | Stop sales of the affected SKU. Freeze the relevant bin, record the last scan, count, compare to holds, lots and receipts, then have warehouse and finance approve correction. Recheck drift before reactivation |
| Delayed or failed jobs | Check reasons, age, attempts and provider status. Fix the external cause, verify any prior effect and perform one controlled replay with a reason. Escalate an ambiguous result to finance |
| Regression or broken publication | Withdraw the content revision or stop the 021 process and revert the isolated build. Disable its CV switch, archive only the 021 schema per [integration notes](INTEGRATION.md), and preserve all journals |
| Failed restore | Keep traffic closed, retain both copies, validate the checksum and retry to a fresh target. Require matching counts, no stock drift, a balanced journal and tested permissions |

The reference console displays current exceptions. Before any production release, connect authenticated monitoring for p50/p95 latency, event rejection and payment failure rates, worker age, backlog depth, settlement mismatches, stock drift, late deliveries and browser vitals. Establish paging thresholds and recovery objectives with owners. No pager, production monitoring or field data was available.

## Provider activation checklist

| Owner | Inputs and certification required |
|---|---|
| Merchant, payments and finance | Contract for LYD and USD, domestic and international coverage, wallet eligibility and domain validation. Implement provider-hosted intents, verified server callbacks, retrieval after timeout, statement matching, chargeback and partial-refund imports. Certify approved, declined, pending, duplicated, delayed, disputed and reversed transactions in provider test mode |
| Bank and COD operations | Approved beneficiary, independent deposit reference, dual review procedure, courier contract, payment remittance file and fee schedule. Reconcile duplicate proof, temporary outage and partial carrier settlement before enabling real funds |
| Fulfillment and purchasing | Confirm city and country coverage, exclusions, rate tables, currency, customs, deposit start, measured charts, cost allocation and physical packaging. Certify parcel split, revised ETA, missed pickup, failed delivery, label validation, damage and inspection |
| Marketing, privacy and service | Clear name/portrait/venue/music/product usage, retention, terms, minors, opt-in language, unsubscribe and quiet hours. Provision approved sender identities and localized templates. Connect a test-only provider sink with deduplication, delivery receipts and suppression checks before any external send |
| CV engineering | Review role grants, MFA freshness, session invalidation, audit policy, media store, scoped query performance, independent security test and disaster recovery. Verify production-domain canonical, social and structured data in an isolated copy. Do not index private content |
| Product and retail | Real phones, assistive technology, localized review, calibrated fit and camera evaluation. Require samples, vendor proof, location approval, stock transfer and reconciliation rehearsal before physical service activation |

These steps are release gates. The evaluation intentionally rejects production startup. Completing a checklist does not itself enable any external action.


## Approval and reconciliation drills

A buyer starts Custom in one browser profile. In a separate staff profile, open Cases, find that request and select a quoted revision. Attach the proof, confirm the rights, enter the test amount, SKU, lead time and reason. The buyer opens the quote, reviews the file, confirms the quote, then separately approves the proof in Account. The associated file has a retention deadline. An expired or stale proof cannot release production. Use fictional examples only.

From Demand, request a non-zero purchase quantity. Purchasing opens the resulting case with its demand and stock snapshot. Enter a supplier and confirm the reviewed quantity or reject it. A changed stock count requires a fresh suggestion. The conversion creates one internal test PO. Receive it in parts and reconcile the remaining quantity. No order leaves this service.

Under Orders, a finance operator can match a statement line to an order by type, unique reference, currency, gross amount and fee. Use minor units. A card settlement clears the processor to bank and fees. Bank matching compares the existing approved receipt credit. COD matching follows delivery. An outgoing card refund is matched only against an outstanding credit. A chargeback is limited to the remaining exposure and triggers attributed split review. Each statement must be matched only once. Never enter real settlement data.

For a local collaboration, choose the contributor category and ID, approved SKU, rights reference and provisional split. Record the rights review in Cases. A separate finance identity must approve the agreement on Finance. Local unit tests use distinct simulated identities. The single local owner cannot bypass the two-person check. Real assignments and agreements are required for a staged approval.


## Git previews and request limits

Only push reviewed 021 source to the dedicated public repository. Do not copy the private integration patch, staff data, credentials or local runtime. Use a normal fast-forward push to `preview`, verify the SHA in the Vercel status and test the protected URL in both languages. Advance `main` to the same commit after checks. The project ignores automatic main deployments. The build and runtime reject the production environment independently. A rollback should revert the affected commits and use the same preview checks. Never disable the release guard to obtain a successful status.

The isolated Edge service uses [a separate migration](../sql/preview-requests.sql) for server-side quotas. A keyed digest groups a single IPv4 address or IPv6 /56 by request class. The database allows 300 reads, 70 writes or 12 authentication requests per class in a 60-second window. The existing per-process limits also apply. Expired entries are invalid immediately and swept in bounded batches on subsequent calls. Retry requests receive HTTP 429 and a wait time. Unavailable admission returns HTTP 503. No addresses or customer identifiers are stored in the quota table.

The health read only checks the environment flag. A catalog read selects public SKU properties, active release rules and the current buyer's minimum eligibility fields. It runs the same visibility checks as the transactional path. Test with `node test/edge-read.mjs` against the dedicated isolated preview only. It exercises disposable counters, avoiding all stock and identity changes. To revert, first restore the earlier protected app and gateway, then [detach the quota and projection functions](../sql/detach-requests.sql). Counter data is isolated from the commerce ledger.

## Media isolation

The 021 preview stores normalized WebP bytes in a private PostgreSQL table in the same project. The [media migration](../sql/preview-assets.sql) refuses another environment or existing inline media. The trigger separates incoming images as part of the same commit. Application snapshots carry only a content fingerprint. The service checks owner, active staff permissions, publication state and retention before it requests a single file. The database checks version, fingerprint and deadline. A version conflict triggers fresh authorization. Withdrawal removes the image and row deletion cascades. No anonymous read or permanent file URL is granted.

The explicit recovery path reconstructs full rows for an authorized backup. Treat any such backup as private. To revert, pause writers, restore the previous application in compatibility mode, [rehydrate the image fields](../sql/detach-assets.sql) while holding the records lock, restore the previous Edge function and verify the images before resuming. The legacy bytes remain inaccessible in the detached table until reviewed for retention. See the [remote access and cleanup test](../evidence/edge-v4.txt).

## Aggregate monitoring and maintenance

Run `node tools/monitor.mjs inspect` in a restricted worker with only the approved Supabase preview URL and store key. The target is pinned. It reports elapsed time, inventory drift, journal imbalance, unsent backlog, oldest wait, failed payments, stale holds, inspection and carrier queues, delayed parcels, refunds, and unmatched amounts over seven days. Exit 0 indicates no urgent condition, 2 requires operational review, and 1 means the check itself failed. Review low stock separately. No order, customer or staff keys appear in this output. [Observed counters](../evidence/monitor.txt) are a test snapshot.

For an approved isolated worker, `node tools/monitor.mjs maintain` also processes expiration, consent-aware notification drafts, due reward accruals and content windows atomically. It never dispatches messages or initiates payouts. The private preview already runs a [native scheduled worker](../supabase/functions/cv021-maintain/index.ts). Avoid running a second scheduler. The [monitor test](../test/monitor.mjs) and [preview test](../test/edge-worker.mjs) document the boundary. The protected web app also checks expirations during requests.

### Scheduled trial maintenance

1. On the existing 021 preview only, the [worker migration](../sql/preview-worker.sql) uses the project's Cron and HTTP extensions. The configured origin must match the approved project digest. The job is otherwise inert. This database is separate from the shared identity system.
2. Use `npm run worker:test` to build `dist/worker/tasks.js` from the same order and inventory code and exercise local scheduling, expiry and retention. Deploy both that file under the name `tasks.js` and the worker entry under `index.ts`. The worker uses one-time authorization independent of the storefront key. It does not accept account tokens, order data, target URLs or commands from its caller.
3. The origin in the private `cv021.maintenance` table must be the approved preview HTTPS origin without a trailing slash. Check `node test/edge-worker.mjs guard` before applying [enable-worker.sql](../sql/enable-worker.sql). There is already one active schedule. No repeat setup is needed.
4. Once per minute the database removes expired request counters and checks for due work. It contacts the dedicated worker only when work is pending. The payload is empty. The transient HTTP queue contains a random single-use dispatch token valid for 50 seconds. Keep database logins restricted. Neither customer details nor persistent keys belong in that queue. An accepted tick acquires the tenant revision lock, runs the tested domain rules and records only aggregate signals. Concurrent requests retry on revision conflicts.
5. Check `active`, `last_start`, `last_success`, `failures` and `report` on the private maintenance row. Five unanswered dispatches stop further attempts. [Pause only this schedule](../sql/pause-worker.sql) before maintenance, rollback or database recovery. Investigate the function log, correct the cause and verify the guard before clearing the failure count and resuming. Never reset commerce rows. Pause the worker before switching versions of the media or request migrations.
6. [Verification](../evidence/worker.txt) used a synthetic hold and temporary search. The worker never submits payments, refunds, partner remittances, email or WhatsApp. External alerting needs a designated operator and approved delivery credentials.
