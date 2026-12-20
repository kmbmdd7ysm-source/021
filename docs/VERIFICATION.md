# Verification record

**Scope** — private 021 evaluation using fictional records. There are no staging or live passes. [The feature matrix](../MATRIX.html) links each covered capability to its evidence. “Verified local” means the described fixture workflow passed the specified tests. It does not imply every device, supplier, payment provider or release condition was exercised.

## Executed commands and results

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
Physical proofs, staff training, cross-channel pickup and returns, warehouse and factory hardware, real media rights, manufacturing tolerances, identity grants, production controls, certified provider adapters, unattended monitoring and policy review remain outstanding. The receipt and document proofs are test-only. See [the runbook](RUNBOOK.md) and [CV contract](INTEGRATION.md).

## Package validation
The committed application tree was extracted to a separate directory with no shared dependency directory. A clean install, full verification and creative rebuild passed. npm warned about the support status of ESLint 9 and esbuild script approval. The build used the lockfile versions and the dependency audit returned zero known advisories. Review tooling support before the next release. The matrix browser harness embeds its own bundled fonts and mark in memory for testing because the managed browser disables local file navigation.

[Clean install and rebuild](../evidence/clean-install.txt) · [Delivery checks](../evidence/delivery.txt) · [Private HTTP checks](../evidence/preview.txt)
