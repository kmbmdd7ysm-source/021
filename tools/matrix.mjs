import fs from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const brief = fs.readFileSync('brand/source/021-Codex.txt', 'utf8')
const m = JSON.parse(fs.readFileSync('docs/matrix.json', 'utf8'))
const states = {
  V: 'verified local',
  I: 'incomplete',
  D: 'dependency blocked',
  P: 'future physical operation',
  S: 'verified staging',
  L: 'live verified',
}
const sections = [
  [
    'V',
    '/en and /ar → product → bag → order',
    'src/store.ts, src/server.ts, sql/',
    'CV engineering',
    'Isolated branch + PostgreSQL schema',
    'flow.txt, firefox.txt, webkit.txt, cv-contract.txt',
    'Private sandbox only. No production actions.',
  ],
  [
    'V',
    '/showcase, brand/Guide.pdf',
    'brand/source, public/logo.png, tools/identity.mjs',
    'Creative',
    'Identity tokens, local font subsets',
    'original.sha256, print.txt',
    'Original retained. Raster exports only. No substitute vector.',
  ],
  [
    'I',
    'Home / listing / product',
    'src/ui.ts, src/shop.ts, public/style.css',
    'Storefront',
    'CMS content slots, poster, schedule, preview, withdrawal',
    'screens.json, viewer.txt',
    '3D samples and paired stills work. No rights-cleared film, full photo set, physical-device checks or independent accessibility sign-off.',
  ],
  [
    'I',
    'Bag → checkout → receipt → orders',
    'src/commerce.ts, src/model.ts, src/shop.ts',
    'Commerce',
    'Sandbox callbacks, bank approval and COD settlement',
    'verify.txt, extended.txt, finance.json',
    'No production PSP, signed carrier or verified catalog. Full real route table, per-variant media and settlement exceptions pending.',
  ],
  [
    'I',
    'F01–F50 below',
    'src/features.ts, src/stories.ts, src/discovery.ts',
    'Product',
    'Per row below',
    'verify.txt',
    'See individual limits.',
  ],
  [
    'I',
    '/cv and CV /[locale]/app/021',
    'docs/INTEGRATION.md, sql/, src/office.ts, src/pg.ts',
    'CV engineering',
    'Tenant assignment, MFA, scope and audit',
    'cv-contract.txt, extended.txt, cv-build.txt',
    'Schema isolation verified on disposable clone only. Staging credentials and audited grants absent. Full media management, automation, role lifecycle, accounting review and POS integration outstanding.',
  ],
  [
    'I',
    'brand/Guide.pdf, Print.pdf, Launch.pdf',
    'brand/, tools/pack.mjs, tools/print.mjs',
    'Creative + operations',
    'Calendar, proofs and consent workflow',
    'pack.txt, print.txt, print-layout.txt',
    'Digital proofs only. No real partners, licensed stock, measured materials, approved contacts or printer proofs.',
  ],
  [
    'I',
    'README.md → docs/RUNBOOK.md',
    'test/, tools/, src/contracts.ts',
    'Engineering',
    'Security, isolation, restore and launch gates',
    'verify.txt, restore.txt, lighthouse.json, screens.json',
    'Manual screen-reader and real-phone checks, field vitals, production monitoring, load tests and independent security review remain.',
  ],
]
const features = [
  [
    'D',
    'fit, shop',
    'discovery',
    'Charts',
    'cm / inches, known size, overlap and remembered fit',
    'Obtain versioned manufacturer charts. Only trial chart loaded.',
  ],
  [
    'I',
    'mirror/C1-56',
    'mirror',
    'Prepared models',
    'Local face landmarks, calibrated 3D mesh, occluder, model switch, capture, optional sharing and camera shutdown',
    'Synthetic feed passed. Real-device occlusion, fit across hair, glasses, skin tones and extreme poses unverified.',
  ],
  [
    'V',
    'finder, account',
    'discovery',
    'Service + purchasing',
    'Optional local crop or private reference file or URL, stock first, case, private quote with size, ETA, expiry and checkout',
    'URLs stay inert. Checkout is sandboxed. Catalog sourcing still needs staff and supplier access.',
  ],
  [
    'V',
    'match',
    'tools',
    'Catalog',
    'Local palette, tonal, patterned or contrast inference, manual correction, fit and availability ranking',
    'Image heuristics only. Validate quality on consented outfits, shoes and jackets.',
  ],
  [
    'V',
    'custom',
    'features',
    'Quotes + production',
    'Browser placement, embroidery constraints, priced quote, private supplier proof, versioned acceptance and production gate',
    'Trial proof and test release only. Physical samples and production vendor approval are outstanding.',
  ],
  [
    'V',
    'account',
    'features',
    'Fulfillment',
    'Delivery creates owned collection, color gaps and revocable share',
    'Trial orders only.',
  ],
  [
    'V',
    'gift, bag',
    'discovery',
    'Fulfillment + service',
    'Private claim, renewal, swap and sandbox shipping difference capture or refund',
    'One ready cap and one currency. No external transaction.',
  ],
  [
    'V',
    'compare',
    'features',
    'Catalog',
    'Two or three selections, specifications, prices and statuses',
    'Prepared models only.',
  ],
  [
    'V',
    'account → passport',
    'features',
    'Warehouse',
    'Issued QR, care and Club, buyer-only batch, chart, parcel history, reorder and exchange',
    'Use an approved HTTPS origin for physical QR. Supplier evidence stays private.',
  ],
  [
    'V',
    'club, account',
    'commerce',
    'Finance',
    'Tier points, expiry, reversals, margin-gated shipping, Black eligibility and early window per drop',
    'Trial thresholds and eligibility rules need owner review.',
  ],
  [
    'V',
    'discover',
    'features',
    'Catalog',
    'Gesture and button choices, save, undo and local recommendations',
    'Deterministic selection from fixture catalog.',
  ],
  [
    'V',
    'account',
    'features',
    'Preferences',
    'Personal fit, restock and drop links, color gaps, reset and opt-out',
    'Suggestions depend on remembered preferences and approved stock.',
  ],
  [
    'V',
    'compare',
    'tools',
    'Media',
    'Synchronized front/back stills using a single camera scale',
    'Matching-still fallback. No captured 360 set.',
  ],
  [
    'D',
    'community',
    'stories',
    'Marketing',
    'Consented private submissions, credit, review and removal',
    'No licensed real wearers. Sample imagery is generated.',
  ],
  [
    'V',
    'account → delivered item',
    'features',
    'Service',
    'Tight, right and loose feedback affects per-model suggestions',
    'Uses provisional chart.',
  ],
  [
    'V',
    'favorites → shared',
    'discovery',
    'Voting',
    'Expiry, owner exclusion, revocation, single guest ballot and polling',
    'Guest duplicate protection is browser-session based.',
  ],
  [
    'V',
    'color',
    'discovery',
    'Variants',
    'Named swatches and independent crown, brim and thread constraints',
    'Sample colors only.',
  ],
  [
    'V',
    'checkout',
    'commerce',
    'Reservations',
    'Concurrent last unit, expiry job, idempotency and late refund queue',
    'Load and distributed staging validation pending.',
  ],
  [
    'V',
    'favorites',
    'discovery',
    'Price control',
    'Currency-specific crossing, opt-in and one draft on qualifying change',
    'No external sends.',
  ],
  [
    'V',
    'bag → box',
    'commerce',
    'Packaging',
    'Capacity, incompatible types, color suggestions, pack preview, itemized discount',
    'Previews are digital prototypes. No physical fit sign-off.',
  ],
  [
    'V',
    'search',
    'discovery',
    'Analytics',
    '24 query cases including supplied dialect sentence, mixed scripts, typos, numerals, min, max, ranges, team, size and stock',
    'Finite grammar. Broader dialect and unseen phrasing accuracy unmeasured. Hard constraints may yield zero results.',
  ],
  [
    'V',
    'stylist',
    'discovery',
    'Catalog',
    'Three-neighbor content recommender, occasion, color, fit, availability, combined budget and item-level explanations',
    'Local examples only. No generative service or independent evaluation of stylist preference quality.',
  ],
  [
    'V',
    'visual',
    'tools',
    'Media',
    'User crop, edge and color ranking, likelihood, uncertainty, manual correction and Finder',
    'Three target crops and catalog photo verified. Unseen natural-scene precision unmeasured.',
  ],
  [
    'V',
    'wardrobe',
    'features',
    'Private preferences',
    'Consent, color-only storage, counts, matching, deletion and expiry',
    'Original never uploaded.',
  ],
  [
    'V',
    'advisor',
    'discovery',
    'Merchandising',
    'Age, occasion, budget, style, color preference, team filter, shortlist and gift checkout',
    'No child size chart. Teen selections prioritize adjustable caps. No licensed team stock.',
  ],
  [
    'V',
    'support, returns',
    'stories',
    'Service',
    'Policy lookup, owner-only status, confirmed requests, staff address approval, returns, exchange and escalation cases',
    'A restricted set of deterministic intents. No external messaging or staffed live service.',
  ],
  [
    'V',
    'cv → Demand',
    'operations',
    'Purchasing + owner',
    'Cohorts, search misses, margins, demand, item votes, 30-day coverage and audited human review with conversion to a single PO',
    'Forecast confidence is heuristic. Real data calibration and procurement operations unverified.',
  ],
  [
    'P',
    'Guide pp 6–13',
    'pack',
    'Packaging',
    'Parametric tray, lid and locking stand, panel sequence, load protocol and inspection register',
    'Sample locking tongue, shake, slip, load, scuff and pack-fit tests required.',
  ],
  [
    'V',
    'account, Print.pdf',
    'commerce',
    'Fulfillment',
    'Numbered editions, stories, set progress, single 21-point award and return reversal',
    'Physical printing, distribution and commercial reward terms pending.',
  ],
  [
    'V',
    'Print.pdf and campaigns.mjs',
    'print',
    'Fulfillment',
    'First, repeat, fifth and birthday copy, safe name fallback',
    'Local print merge only.',
  ],
  [
    'P',
    'bag → Black',
    'pack',
    'Warehouse + finance',
    'Tier, inventory and margin gate, rendered Black concept',
    'Obtain deboss, dust bag and retained magnet samples.',
  ],
  [
    'P',
    'passport, Print.pdf',
    'pack',
    'Warehouse',
    'No-PII QR proof, digital passport and Club entry point',
    'Write and test tags only after URL, tag type and placement approval.',
  ],
  [
    'D',
    'spotted, community',
    'stories',
    'Marketing',
    'Eight site briefs plus moderation, attribution and deletion',
    'No location or model releases, no live photographs.',
  ],
  [
    'V',
    'journey, Launch.pdf',
    'print',
    'Marketing',
    'Bilingual match-cut storyboard, timings, camera and release restrictions',
    'Storyboard only. No real route or film claimed.',
  ],
  [
    'V',
    'people, Portraits.csv',
    'print',
    'Marketing',
    '21 distinct roles, styling, activity and permission register',
    'No invitations sent.',
  ],
  [
    'V',
    'drops',
    'releases',
    'Campaign approvals',
    'Signed-in tier or code, early windows, transaction-ordered grant, one per profile, expiration and checkout validation',
    'Test cap per profile only. Validate actual invitation issue, abuse resistance and concurrent scale on staging.',
  ],
  [
    'P',
    'hunt',
    'discovery',
    'Partners',
    'Code redemption and attribution with accessible text alternative',
    'No approved venues or physical QR placement.',
  ],
  [
    'P',
    'barber, partner',
    'operations',
    'Partner + finance',
    'Display concept, sample plan, code, commission delay and reversal',
    'No salon agreement, sample stock, training or real sales.',
  ],
  [
    'V',
    'battle',
    'discovery',
    'Marketing',
    'Approved seven-day pair, duplicate-controlled ballots, live counts and purchasing report',
    'Scheduling is manual. No automated purchasing or promotion.',
  ],
  [
    'V',
    'account → shared year',
    'features',
    'Private collection',
    'Chronological 365-day recap, first item, count, colors, teams, repeated models and revocable selection',
    'Only delivered sample purchases. No real customer records.',
  ],
  [
    'V',
    'local, cv → Publishing',
    'operations',
    'Rights + finance',
    'Seven collaborator categories, rights reference, separate marketing and finance approvals, per-SKU split and chargeback reversal',
    'No signed collaborators or authorized commercial terms. Keep private.',
  ],
  [
    'V',
    'club → referral',
    'operations',
    'Finance',
    'Unique links, new-customer and phone checks, delayed credit, reversal and Club visibility',
    'Test credit only. Cross-device fraud, actual payouts and commercial terms require review.',
  ],
  [
    'P',
    'care, equipment',
    'stories',
    'Merchandising',
    'Material-specific care compatibility and accessory assortment',
    'Supplier compatibility tests and saleable SKUs pending.',
  ],
  [
    'P',
    'equipment → service case',
    'operations',
    'Service',
    'Default closed, photo consent, condition, quote, test payment, custody and return',
    'Requires qualified staff, approved facility and physical custody process.',
  ],
  [
    'P',
    'equipment, Guide.pdf',
    'pack',
    'Merchandising',
    'Single fitted and three soft-cap case prototypes',
    'No measured fit, abrasion, compression or hinge proof.',
  ],
  [
    'P',
    'equipment, Guide.pdf',
    'pack',
    'Merchandising',
    'Transparent stack, navy base and provisional dimensions',
    'Verify load rating, clearances and real merchandising.',
  ],
  [
    'V',
    'team-orders, account',
    'service',
    'Purchasing',
    'Size and count validation, base, artwork, color, quote revisions, customer approval, deposit, invoice and staff release workflow',
    'Only test production and dispatch events. No factory, supplier proof or real shipment.',
  ],
  [
    'V',
    'orders, cv → orders',
    'commerce',
    'Fulfillment',
    'Line and parcel events, deposits, delays, warehouse, QC, carrier and delivery',
    'Manual authorized test events only. No simulated timer movement.',
  ],
  [
    'V',
    'cv → packing',
    'redact',
    'Fulfillment',
    'Order rescan, manual browser masking before upload, buyer access and retention',
    'Manual review required. No automated identification of remaining label text.',
  ],
  [
    'V',
    'order → bag',
    'service',
    'Order service',
    'Prefill, change color and size, address, current quote and confirmation',
    'Unserviceable or sold-out selections require correction.',
  ],
]
const sources = {
  redact: 'public/redact.js, src/office.ts',
  releases: 'src/releases.ts, src/commerce.ts',
  pack: 'tools/pack.mjs, brand/pack/',
  print: 'tools/print.mjs, brand/campaigns.mjs',
  mirror: 'public/mirror.js, public/model.js',
  tools: 'public/tools.js, src/discovery.ts',
}
assert.equal(features.length, 50)
for (const [i, [status, entry, path, owner, controls, evidence, blocker]] of sections.entries()) {
  const k = '0' + (i + 1)
  Object.assign(m[k], {
    path,
    entry,
    owner,
    controls,
    dependency: 'Master section ' + k,
    test: 'See docs/VERIFICATION.md',
    evidence,
    state: states[status],
    blocker,
  })
}
for (const [i, [status, entry, module, controls, scope, blocker]] of features.entries()) {
  const k = 'F' + String(i + 1).padStart(2, '0')
  const file =
    {
      F03: 'src/discovery.ts, src/features.ts, src/operations.ts',
      F05: 'src/features.ts, public/tools.js, src/operations.ts, src/office.ts',
      F07: 'src/discovery.ts, src/service.ts, src/office.ts',
      F09: 'src/features.ts, src/server.ts',
      F10: 'src/commerce.ts, src/releases.ts',
      F26: 'src/stories.ts, src/office.ts',
      F27: 'src/operations.ts, src/service.ts, src/office.ts',
      F41: 'src/operations.ts, src/office.ts, src/reconciliation.ts',
      F47: 'src/service.ts, src/operations.ts, src/features.ts',
    }[k] ||
    sources[module] ||
    'src/' + module + '.ts'
  const evidence =
    {
      F02: 'mirror.txt, mirror.jpg, extended.txt',
      F18: 'flow.txt, verify.txt',
      F04: 'practical.txt, verify.txt',
      F05: 'practical.txt, proof.txt, verify.txt',
      F21: 'search.json, verify.txt',
      F23: 'practical.txt, extended.txt, verify.txt',
      F49: 'redaction.txt, verify.txt',
      F50: 'extended.txt, verify.txt',
    }[k] || (['pack', 'print'].includes(module) ? 'print.txt, pack.txt, verify.txt' : 'verify.txt')
  Object.assign(m[k], {
    path: file,
    entry,
    owner: 'CV 021 · ' + controls,
    controls: scope,
    dependency:
      status === 'V'
        ? 'Isolated catalog'
        : status === 'P'
          ? 'Physical samples / operating approval'
          : status === 'D'
            ? 'Owner-supplied inputs'
            : 'Further implementation or verification',
    test:
      k === 'F05'
        ? 'test/proof.mjs, test/practical.mjs, npm test'
        : ['F04', 'F23'].includes(k)
          ? 'test/practical.mjs, npm test'
          : k === 'F49'
            ? 'test/redact.mjs, npm test'
            : k === 'F02'
              ? 'test/mirror.mjs, extended.mjs'
              : k === 'F50' || k === 'F23'
                ? 'test/extended.mjs, npm test'
                : k === 'F34'
                  ? 'tools/print.mjs, PDF review'
                  : 'npm test · ' + k,
    evidence,
    state: states[status],
    blocker,
  })
}
const counts = Object.fromEntries(
  Object.values(states).map((v) => [
    v,
    features.filter((_, i) => m['F' + String(i + 1).padStart(2, '0')].state === v).length,
  ]),
)
for (const l of brief.split('\n').filter((l) => /^F\d\d  /.test(l))) assert.ok(m[l.slice(0, 3)].path)
fs.writeFileSync('docs/matrix.json', JSON.stringify(m, null, 2) + '\n')
execFileSync('node', ['tools/checkpoint.mjs'])
const md = fs.readFileSync('MATRIX.md', 'utf8').replace(
  'Statuses apply',
  'Counts for 50 features · ' +
    Object.entries(counts)
      .map(([k, n]) => k + ' ' + n)
      .join(' / ') +
    '\n\nPaths are relative to this 021 project. Evidence filenames live in evidence/. Statuses apply',
)
fs.writeFileSync('MATRIX.md', md)
execFileSync('node', ['tools/report.mjs'])
console.log(counts)
