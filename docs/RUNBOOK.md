# Operating and recovery notes

This package is restricted to an isolated evaluation. It contains no secret, production connection, card processor, carrier integration account or production release switch. Keep its uploads and generated files private. Only use invented people, reference images you control and test orders.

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

