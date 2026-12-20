# Verification record

**Scope** — private 021 evaluation using fictional records. The private Vercel and Supabase checks are recorded separately. No live commerce has been verified. [The feature matrix](../MATRIX.html) links each covered capability to its evidence. “Verified local” means the described fixture workflow passed the specified tests. It does not imply every device, supplier, payment provider or release condition was exercised.

## Prelaunch and connected acceptance

The published bilingual prelaunch returned connected health through the original Center Vision API and Neon. The closed storefront, brand image and protected staff redirects were checked independently of the catalog preview. No business fixture entered production.

A separate empty database on the same Neon compute held only 021 staging data and the necessary identity tables. The local Center Vision AuthService enrolled a synthetic account, revoked its initial session and validated a fresh TOTP. Only the verified test subject and session references were mirrored into the disposable database. The Center Vision Prisma client checked the remote session, profile and exact scope. A local instance of the merged API handler signed the staff handoff and served database operations against Neon. The browser exercise used the Center Vision page bundle and in-process routing with that isolated issuer.

The [connected results](../evidence/operations.txt) cover duplicate submission, a controlled transfer receipt, invoice, inventory and reversal. The staging account and database were removed after reconciliation. A human sign-in on the deployed system remains a separate acceptance step. Never run the commerce fixture in production.

Run `node test/prelaunch-private.mjs` to exercise the production router with an isolated local gateway. It verifies that anonymous media, export and incorrectly routed requests stop before a database call. Use the disposable PostgreSQL test below to repeat the full signed flow locally.

## Git connection and Mirror

The first publication to the dedicated public repository used a separate history with private emails replaced, CV source patches omitted and the Cloud lab address removed. The full working history remains in the owner bundle. The first automatic main build stopped at the production restriction. Subsequent commits disable that trigger. Only the preview branch should be deployed during evaluation.

[Studio renders](../evidence/silhouettes.jpg) · [Camera exercise](../evidence/mirror-expanded.jpg) · [Results](../evidence/mirror-expanded.txt). The selection follows the current product, filters restricted inventory and falls back to the corresponding product image when a matching worn sample is unavailable. Chromium used a synthetic camera feed and software WebGL. Physical acceptance remains open.

## Continuation results

| Scope | Execution and evidence |
|---|---|
| 021 | [61 passed, no skips](../evidence/verify-release.txt) including pricing, split refunds, late payment, settlement, deposits, permission checks, Black QC, NFC, service returns, store credit and POS. Lint, types and production compilation passed. |
| Clean package | [Fresh offline install and build](../evidence/install-release.txt) from the standalone application tree. ESLint 10 and an explicit esbuild 0.28.2 script approval removed both earlier warnings. [Audit](../evidence/audit-release.json) reported zero known advisories for this lockfile. |
| Layout and access | [60 measurements and two checkouts](../evidence/flows-release.txt) at 320, 430 and 1440 CSS px. [Twelve new axe scans](../evidence/changed-access.json) at 390 px. No tagged violations observed. Recorded DOM times are local measurements only. [Tab, proof, palette and network exercises](../evidence/practical-release.txt). |
| Camera and visual search | [Mirror](../evidence/mirror2.txt) starts, switches, handles lost tracking, rotation, revocation, recovery, dual capture and deletion using a fixture. [Retrieval](../evidence/vision.txt) returned the expected first model for 14 transformed sample views. Early tests matched 3 of 14. Normalizing exposure, handling the observed backdrop and comparing mirrored alternate views corrected that failure. No independent natural-image benchmark. |
| Search | Retained the [original 24 queries](../evidence/search.json) and added twelve different phrases plus runtime brand, fractional label, team and typo checks in [finance-flow.test.ts](../test/finance-flow.test.ts). These are authored examples. No field accuracy claim. |
| CV code | [Four focused API checks](../evidence/bridge-focus.txt), web build and [PR verification](../evidence/ci.txt). The Next build repeated an existing unrelated LHA CSS alignment warning. No changes to that stylesheet. |
| Local acceptance | [Full transaction](../evidence/connected.txt) passes. Real CV controller, Prisma client and guard on a new loopback database. [Browser harness](../test/handoff.mjs) bundles the merged React page and API client, supplies fixture context and intercepts the test domains in process. No human SSO, external merchant or hosted staff claim. |
| Supabase | [Migration drill](../evidence/db-migration.txt) preceded bootstrap. [Grants and security advisor](../evidence/isolated.json) after pinning the function search path. [Last-unit race](../evidence/remote.txt), [compiled entry with two simultaneous submissions](../evidence/edge-flow.txt), [read-only snapshot recovery](../evidence/recovery-preview.txt). No identity backup, durable offsite archive or point-in-time restoration has been verified. |
| Vercel | [Twelve authenticated URLs](../evidence/deployment.txt). The two languages returned HTTP 200, an unknown route returned 404 and unauthenticated access redirected to Vercel SSO. Cookies were Secure, HttpOnly and SameSite=Lax. A first build classified by the platform as production was blocked before release. The successful target was explicitly staging. |
| Packaging | [17 dimension checks](../evidence/engineering.txt), provisional separator and stand geometry. Physical samples are untested. |

### Git and storage verification

[Git preview](../evidence/git-preview.txt) served the selected branch with private access and the expected bilingual routes. [Build and 64 tests](../evidence/verify-git.txt) include migration refusal, isolation, rollback, expiry and release visibility parity. [Database permissions](../evidence/requests-roles.json) were checked after installation. [Two independent HTTP clients](../evidence/edge-v3.txt) exercised the shared allowance on the isolated preview and compared the catalog with its source. The synthetic checkout is a compiled local request against remote storage. No external payment or hosted customer POST is claimed.

### Private media

[65 local tests](../evidence/verify-assets.txt) cover binary separation, metadata-only reads, integrity checks, revoked and expired attachments, deletion, stale generation refusal and recovery. [Remote verification](../evidence/edge-v4.txt) used an isolated stock photograph fixture with temporary ownership and the compiled app on loopback. The private table was empty after cleanup. The Supabase security advisor reported no lints after deployment. Large-scale storage, external backup custody and retention approval are open.

### Clean public code verification

A fresh extraction of the public application source passed the locked dependency install, production refusal, preview preparation, lint, strict types, build and [65 tests plus Chromium checks](../evidence/checkout-git.txt). The English desktop and Arabic mobile guest flows both reached cancellation. An unrelated browser was denied a custom artwork proof. These browser tests used an isolated local server. A byte comparison also detected a difference in minified worker symbol names introduced by omitting the internal database address. The monitor now uses a common pinned origin digest. We rebuilt the worker, deployed the canonical module and checked both files read back from the isolated function. [The second scheduled trial](../evidence/worker.txt) verified actual release without any storefront traffic.

### Scheduled expiration and additional camera tests

The [scheduled worker](../evidence/worker.json) ran independently of web traffic. [The trial](../evidence/worker.txt) verified expired reservation release, restoration of stock and packaging, search retention, no drift and temporary profile cleanup. The first worker build failed with HTTP 500 because its dependency graph included a filesystem read of the storefront gallery. Removing that unused import from the serverless bundle and checking the built file resolved the startup error. The updated worker returned 401 and 403 on unauthorized calls and 204 on a scheduled request. The database security advisor reported no lints after activation. The SQL HTTP extension's transient queue can be visible to SQL roles. Only an empty payload and a single-purpose expiring challenge are sent. There are no outside application logins in this preview.

The [additional Mirror exercise](../evidence/mirror-conditions.txt) used a local fixture, translated and tilted frames at two light levels, a mock sharing destination, background and foreground events and a delayed camera grant. No third-party network transfer was observed. These checks do not validate a physical phone, diverse real faces or the OS sharing UI.

### Local integration acceptance

Use a clean build of CV including PR 97. Set `CV021_TEST_REPO` to the checkout, `CV021_TEST_PG_PORT` to a dedicated nonstandard loopback PostgreSQL port, and `CV021_TEST_PG_PASSWORD_FILE` to the private password file for the disposable local role `trial`. Keep shared URLs unset. `CV021_TEST_BROWSER=1 node test/connected.mjs` makes a separate database and disables new connections at completion. It requires Chromium and the Playwright runtime. Do not provide a production database.

1. Steps 1–4 create a scoped SKU using the staff endpoint, check front and back media, price and stock in the storefront projection and verify the staff price change.
2. Steps 5–9 submit a synthetic order concurrently, verify one reservation, confirm allocation and customer advance before revenue, inspect the Arabic invoice and deny another customer access.
3. Steps 10–14 progress the parcel, read tracking in the buyer session, accept a return, post the reversal, release quarantine after inspection, settle the refund and verify inventory and ledger balances.
4. Steps 15–16 revoke the staff session, verify the next write is refused, compare the unrelated sentinel, detach and recover the isolated schema and archive the disposable database.

### Earlier CV skips

Other application test details are kept in the private integration record.

### Release limits and corrections

The remote write path initially rejected JSON array bindings. Explicit text-to-JSONB conversion fixed it. The repeated race created one durable hold and the cancellation restored availability. Returns retain issue value in LYD and restore inventory only after inspection. Failed delivery costs and deposited bank balances have separate review paths. Partner overpayment becomes a recoverable balance. Do not use these records as audited financial statements.

The authenticated Vercel connector verified GETs. An automatic approval review denied creation or reuse of a transferable access URL. No such link is distributed. The compiled serverless entry used a loopback HTTP origin for POST tests against the isolated Supabase project. Staging does not have a human CV session.

## Retained baseline evidence

The checks below are from the earlier verified build. They document unchanged behavior, including 84 screenshots, 280 measurements and 18 accessibility scans. The first table supersedes earlier dependency, CV, deployment and test counts.

| Check | Result | Evidence |
|---|---|---|
| `npm run verify` | ESLint, strict TypeScript check, TypeScript and esbuild compilation, and 45 passing tests | [Verification log](../evidence/verify.txt) |
| `npm test` | 45 passed, 0 failed and 0 skipped | [Test names and elapsed times](../evidence/tests.txt) |
| `npm audit --json` | No known dependency advisories at check time for the 021 lockfile | [Audit](../evidence/audit.json) |
| `node test/cv-contract.mjs` | Actual CV Prisma schema compiled into a transient PostgreSQL clone. Active and detached 021 rows, eight roles, archive and recovery tested. Unrelated sentinel unchanged | [Contract](../evidence/cv-contract.txt) |
| CV API and web checks | Both type checks and builds passed. API lint passed. All three focused bridge tests passed. Existing plus new API suite had 836 passes, 78 skips and no failures. Nine suites skipped | [Sanitized CV summary](../evidence/cv-build.txt) |
| `node test/restore.ts`, seed, cleanup, backup and restore | Disposable stock 17 and one immutable journal entry recovered. Offline command drill restored 65 scoped records | [Restore](../evidence/restore.txt) · [Command drill](../evidence/maintenance.txt) |
| `node test/flow.mjs` with Chromium, Firefox and WebKit | Both languages completed variant selection, quote, reserve, test payment, receipt, guest tracking, third-party denial and cancellation | [Chromium](../evidence/flow.txt) · [Firefox](../evidence/firefox.txt) · [WebKit](../evidence/webkit.txt) |
| `node test/extended.mjs` | TOTP staff access, nine bilingual console tabs, bank proof review, cart merge, decline protections, forbidden access, weak network and offline status | [Extended](../evidence/extended.txt) |
| `node test/proof.mjs` | Arabic design request, English staff artwork upload, private quote, unrelated profile denied, buyer approval and payment gate | [Proof](../evidence/proof.txt) |
| `node test/practical.mjs` | Two real tabs, artwork preview, style correction, three crops on a composite and large text in both languages | [Practical](../evidence/practical.txt) |
| `node test/mirror.mjs` and `node test/viewer.mjs` | Synthetic stream, local face model, camera shutdown, two captures, model switch, lazy 3D, keyboard rotation and focus return | [Mirror](../evidence/mirror.txt) · [Frame](../evidence/mirror.jpg) · [3D](../evidence/viewer.txt) |
| `node test/redact.mjs` | Decoded upload contained the opaque user-drawn mask and unaffected corner | [Redaction](../evidence/redaction.txt) |
| `node test/screens.mjs` | 280 measurements, 84 full-page captures and 18 axe scans. No reported overflow, missing images, tested violations or page errors in that sweep | [Measurements](../evidence/screens.json) · [Mobile contact sheet](../evidence/mobile-preview.jpg) · [Screens](../evidence/screens/) |
| `node test/lab.mjs` | Mobile Lighthouse 13.9.1 on four local routes | [Final idle run](../evidence/lighthouse.json) · [Overlapping build](../evidence/lighthouse-concurrent.json) · [Earlier run](../evidence/lighthouse-before.json) |
| `node tools/pack.mjs` and `node tools/check-kit.mjs` | Digital QR decoded, 17 object studies, 17 layered nets, 38 social exports and 38 bilingual PDF pages | [Packaging](../evidence/pack.txt) · [Book checks](../evidence/print.txt) · [Layout](../evidence/print-layout.txt) · [Contact sheet](../evidence/print-preview.jpg) |
| SHA-256 original and mask checks | Master 1535 × 1024 confirmed, equal forward and reverse masks at 72 and 910 px, primary text contrast 15.63 to 1 | [Master checksum](../evidence/original.sha256) |
| `node tools/matrix.mjs` | Checks the eight sections and 50 IDs against the supplied brief, resolves all listed evidence and code paths and writes HTML, Markdown and JSON | [Structured record](matrix.json) |

The branch is deliberately private. No checkout, message or shipment went to a real external provider. The review did not access live customer or finance records.

## Browser and performance conditions
Node 24, Linux, system Chromium and Playwright Firefox and WebKit. Chromium used a local headless test process. Firefox needed native sandbox startup support. WebKit used extracted Linux runtime libraries and Playwright host validation was skipped after provisioning the missing libraries. WebKit is a browser engine check. No physical iPhone, Android device or Safari installation was tested.

Run `npm run lab` in another terminal and point tests only at the disposable fixture. Browser scripts use port 3102 by default. Install Playwright Firefox and WebKit and system Chromium first. The scripts expect `/usr/bin/chromium`. Staff tests read the test authenticator locally. A reused interval can require waiting for the next code. Stop the service before archiving a test instance. The first six visual routes use all seven widths, 320, 390, 430, 768, 1024, 1440 and 1920 CSS px. Additional routes use 320 and 1440. The nine axe samples in each language cover home, shop, product, bag, checkout, discover, custom, CV login and search. Tests also exercised reduced motion, keyboard escape, focus return, missing media, 260 ms simulated latency, disabled camera, 200% root text and an offline transition. The offline check tests the message on a loaded page. A full WCAG 2.2 AA audit, browser zoom, screen readers, assistive switches and device trials are outstanding.

| Local mobile URL | Performance | LCP | CLS |
|---|---:|---:|---:|
| `/en/` | 98 | 2.336 s | 0.0019 |
| `/ar/` | 98 | 2.333 s | 0.0013 |
| `/en/shop` | 100 | 1.516 s | 0.0005 |
| `/ar/product/C1-56` | 100 | 1.514 s | 0.0069 |

These are individual simulated runs with 150 ms RTT, about 1.6 Mbps and 4× CPU slowdown against a local origin. A concurrent build run returned 88 on the Arabic product page with about 481 ms blocking time. Its full report is retained. The isolated repeat scored 100. No field p75 LCP, INP or CLS is available. Real traffic and sustained capacity require separate verification.

## Regression paths and fixes
The tests cover last-unit contention in PostgreSQL, tab synchronization, repeated submits, expired holds, late events, duplicate and out-of-order callbacks, stale prices, sold-out sizes, regional payment restrictions, duplicate bank proof, deposit failure, split shipping, partial cancellation, return inspection, exchange request, loyalty reversal, refund retry, link expiry, party isolation and immutable restore. A signed event can create an exception instead of reopening expired stock. The gift test covers higher and lower delivery rates and private address isolation. Secret-drop checks cover the direct-SKU route, early access, capacity and expired grant recovery.

Initial checks exposed an Arabic accessible-name mismatch on the 3D control, a brand-guide text overflow, a low listing performance score, an earlier test assumption about a two-cap Black package, an ambiguous bank form locator after reconciliation was added, and a stopped test listener. The label, layout, image prioritization, one-cap policy and test locators were corrected. The lab was restarted on new disposable storage and the affected checks passed. Unrelated application logs are kept private.

[Search cases](../evidence/search.json) record the 24 authored queries, expected leading model or empty result, total execution time and zero external model calls. These are regression cases. Accuracy on independent dialect data, apparel classification in natural scenes, camera pose and stylist relevance remain unmeasured. The three-neighbor recommender runs only on local catalog features and the current shopper’s choices. It cannot alter prices, eligibility or stock.

## Finance proof
Amounts below are LYD. [The journal](../evidence/finance.json) retains integer thousandths. The first lot lands at 200 for two units. The second lands at 330 for three units. A three-unit FIFO issue costs 310. The mixed test then uses a separate ready item priced at 285 and a pre-order at 215 with two 12 delivery charges. At 50% of the pre-order line the initial amount is 416.500 and the remaining balance is 107.500. Deposits start in advances. Fulfillment, final collection, a 5 processing fee and a 285 return clear advances, processor and refund payable. The balance check is zero. The combined test also contains the standalone FIFO issue, so its negative operating result is a test artifact and carries no performance claim. Weighted valuation, remittance matching, duplicate prevention, dispute reversal, packaging, COD and returned-stock quarantine have separate tests.

## Release limits
Physical proofs, staff training, cross-channel pickup and returns, warehouse and factory hardware, real media rights, manufacturing tolerances, identity grants, production controls, certified provider adapters, operational alert delivery and policy review remain outstanding. The receipt and document proofs are test-only. See [the runbook](RUNBOOK.md) and [CV contract](INTEGRATION.md).

## Historical package validation
The committed application tree was extracted to a separate directory with no shared dependency directory. A clean install, full verification and creative rebuild passed. npm warned about the support status of ESLint 9 and esbuild script approval. The build used the lockfile versions and the dependency audit returned zero known advisories. This warning was addressed in the continuation build. The matrix browser harness embeds its own bundled fonts and mark in memory for testing because the managed browser disables local file navigation.

[Clean install and rebuild](../evidence/clean-install.txt) · [Delivery checks](../evidence/delivery.txt) · [Private HTTP checks](../evidence/preview.txt)

### Operational checks

The [monitor drill](../evidence/monitor.txt) exercised the identity-free counters and timed worker in a local fixture. The live read of the dedicated preview reported zero drift, unbalanced journals, overdue holds, failed payments or ready notifications. Three fixture SKUs were below the replenishment threshold. Four leftover notices belonged only to cancelled, already redacted test orders. They were archived without a send and the test cleanup was extended.
