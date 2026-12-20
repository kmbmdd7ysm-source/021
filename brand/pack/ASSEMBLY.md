# 021 / Hand samples and supplier review
**Provisional sizes in mm · نموذج تجريبي قبل الإنتاج**

No dimensions have been confirmed against real stock. None of the physical tests below has been run. Use [the inspection register](inspection.csv) for the results. Do not release tooling, packaging claims or a production purchase order based on these drawings.

## Measure and rebuild
Measure the largest rigid fitted crown, highest top button, brim projection and non-crushable depth in the actual packing orientation. Record maximum width, front-to-back depth and vertical height after fitting the support. Include tolerances for the inner wrap. Edit [packaging.json](../packaging.json). Run `node tools/pack.mjs` from the project root. Confirm a 1:1 control dimension with a steel rule and check grain direction before cutting.

Current sample values are 200 × 260 × 132 mm with 12 mm clearance around each cap, 2 mm stock and a 10 mm divider gap. The generator makes a separate tray and slip lid. Provisional tray width equals the number of caps times the padded crown width, plus divider gaps and board, plus two outer board thicknesses. The lid adds 2 mm slip plus two board thicknesses. Confirm the turn-in, hinge, kerf, glue and board crush with the converter.

| Format | Tray study W × D × H | Plain outer study W × D × H |
|---|---|---|
| Single, gift, Black | 228 × 288 × 158 | 272 × 332 × 202 |
| Double | 464 × 288 × 158 | 508 × 332 × 202 |
| Triple | 700 × 288 × 158 | 744 × 332 × 202 |

The outer study adds 44 mm per dimension for protection. Re-measure the finished lidded box before signing off that allowance. Prototype a smaller nesting alternative only for crushable soft crowns accepted by merchandising. The gift and Black designs each hold one cap.

## Convert and pack
1. In the SVGs, isolate the magenta cut paths, blue scores, green bleed and safe-zone paths, print and finish groups. Hide guides and dimensions on artwork output. Check 3 mm bleed, 6 mm safety and the source mark. Ask the converter for spot-ink, foil, emboss relief and wrap trapping proofs.
2. Hand-cut the tray cross. Score the panel edges, raise opposite walls to 90°, square the tray, tape corners from outside and wrap. Repeat for the lid. Use matte navy wrap, a raised warm-cream mark on the lid and a smooth cream liner. Set the small inside-lid line “IT’S ALWAYS 021.” Confirm that ink and adhesive cannot transfer.
3. For Black, trial a near-black navy wrap, blind-debossed mark, enclosed magnets, cotton dust bag and numbered collector insert. Verify that magnets cannot dislodge, pinch or interfere with NFC. Separate the tag from foil and magnets. Use a removable cream ribbon and blank personal note for the gift study.
4. Lay the visor-pattern tissue, place the crown support and center the brim without pressure. Fold tissue over without crushing the cap and close with the navy seal. Add the localized note, care card, passport and correct collector card. Check for unwanted price disclosure on gifts.
5. Close the retail lid. Put the intact retail box into an unbranded corrugated shipper with fitted corners and top and bottom pads. Seal the outer only. Apply the carrier label to the outer only. A waterproof over-mailer may protect the carton. Never put an unprotected retail box into a soft mailer.
6. Scan SKU, size, order and parcel. Compare with the packing slip, mask address labels before any optional packing photo, record QC, and release only after the accepted payment and shipping checks.

## Convert the box to a stand
Remove [the flat insert](PK-STAND-net.svg). Raise B and C around A on the two main scores to form a triangular prism. Seat C’s tongue in A’s slot. Put the lid upside down as a plinth, set the locked insert on it and rest the crown on the padded ridge. The brim must float clear. Test lateral slip and repeated conversions. Flatten and stow before stacking closed boxes. Verify the slot width against actual caliper before loading.

## Sample acceptance
Request 10 representative packed units per size. Inspect each after 50 controlled dry rubs, 24 hours at 80% RH, five-high compression for 48 hours and a 76 cm face, edge and corner drop series. Log mass, orientation, conditioning, elapsed time, dimensional changes, cap deformation, abrasion, loose parts and any opening. Quarantine any failed unit and repeat after redesign. Check stand stability on a level counter and repeat folding. Record actual safe working load only after a qualified sample test.

Scan printed codes under bright and low light using more than one phone, including angled scans and after scuff testing. Retain a four-module quiet zone. Validate that QR and NFC resolve the same approved HTTPS passport, with no identity, payment data or supplier evidence on the tag. The included QR is an inert digital round-trip proof. Physical readability and tag durability are unverified.

## Supplier response
Quote board, liner, alternate stock, surface finish, tooling, packing, per-unit cost, freight, currency, MOQ, spoilage, lead time, sample fee and corrective terms separately. Return a dimensioned drawing, board certificate, assembly sample, color drawdown, tested tolerances and the inspection record. Record accepted costs in [costs.csv](costs.csv). Keep unknown costs blank until approved.

## تعليمات الفريق
قيس أكبر كاب مع الدعامة قبل القص. جرّب العلبة والغطاء باليد، وخلي الحافة بعيدة عن الضغط. غلّف الكاب بالورق الكريمي وثبّته بالختم، وحط البطاقة وجواز الكاب. حط العلبة كاملة في كرتونة خارجية سادة مع حماية للزوايا. ملصق التوصيل على الكرتونة الخارجية بس. للعرض، اطوِ الدعامة على الخطين وركّب اللسان في الفتحة، وحطها فوق الغطاء المقلوب. ما تعتمدش الإنتاج قبل فحص العينات وتسجيل النتائج.

## Drawing control and sample sign-off

Run `node tools/engineering.mjs` after rebuilding the pack. Compare [engineering.csv](engineering.csv) with the issued dielines at 100% scale. It checks 17 sheets, component layers, nominal locking dimensions and the space needed to stow the flat insert. Retain each released version and supplier quote outside the generator directory. Measure the actual folded material and agree tolerances with the converter before machining.

For double and triple formats, cut one [separator](divider.svg) for each gap. Score the blue line and turn the foot inwards 90°. Dry-fit on the center of the 12 mm allowance. Fit the foot below the liner. Check that the brim, crown and lid do not contact exposed edges or adhesive. Validate the measured caliper, score position, glue area and tab strength. Replace the separator design if the foot does not stay seated. Log failure, correction and the retest on a new sample.

Record sample ID, revision, cut scale, board lot, conditioned caliper, tool, operator, measured slot width and length, assembled square, lid clearance and cap mass. Weigh the highest supported sample. Apply its equivalent load to the padded stand in the packing orientation for 24 hours. Repeat after ten fold cycles. Record deflection, residual set and time to any slip. Reject collapse, lock release, transferred marks, cap distortion, unsupported brim contact or loose magnets. Stop and isolate all associated units on a safety failure. Have the converter confirm the test method, limits and approved operating load before publishing a rating.

Black requires one cap, a qualifying member tier, an available kit and contribution above the configured minimum. At packing rescan the SKU and unique insert serial, check the bag, visor clearance and magnet retention. Record the result in Orders before courier release. Sign-off needs a released revision, an inspection register with ten passed units per format, supplier and 021 reviewer signatures, dated sample photos, approved unit cost and a retained physical reference. No units have been certified.
