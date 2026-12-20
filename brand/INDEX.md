# 021  /  Asset index  ·  فهرس الملفات

**Private working proofs  ·  نماذج خاصة للمراجعة**

The attached master was preserved byte for byte. The cap and wearer imagery is generated for evaluation. It cannot evidence stock, real wearers, product provenance, endorsements or a route between cities. The master mark is never rebuilt from a font.

الشعار الأصلي محفوظ زي ما هو. صور الكابات والأشخاص نماذج مولّدة للتجربة. ما تدلّش على مخزون أو شراكة أو زبائن حقيقيين. ما تنشرش المواد قبل اعتماد الصور والحقوق والتفاصيل التجارية.

| English | العربية | Files |
|---|---|---|
| Original artwork and brief | الشعار والمواصفات الأصلية | [WebP](source/021-logo-original.webp) · [Brief](source/021-Codex.txt) |
| Bilingual identity, photography and motion | الهوية والتصوير والحركة | [Guide PDF](Guide.pdf) · [Editable HTML](Guide.html) · [Tokens](tokens.json) |
| Approved silhouette derivatives | نسخ الشعار من نفس الشكل | [Navy](../public/logo.png) · [Cream](../public/reverse.png) · [Avatar](../public/avatar.png) · [Favicon](../public/favicon.png) · [Touch](../public/touch.png) |
| Type and icons | الخطوط والأيقونات | [Latin license](dm-sans-OFL.txt) · [Arabic license](noto-sans-arabic-OFL.txt) · [Display license](bodoni-OFL.txt) · [Icon paths](../src/ui.ts) · [Styles](../public/style.css) |
| Test imagery, editable sheets | نماذج الصور للتجربة | [Hero](source/hero.png) · [Front](source/front.png) · [Back](source/back.png) · [Portraits](source/look.png) |
| Boxes, bags, accessories and display | العلب والأكياس والإكسسوارات والعرض | [SKU index](pack/assets.json) · [Assembly and QC](pack/ASSEMBLY.md) · [Parameters](packaging.json) · [Costs](pack/costs.csv) |
| Business stationery and inserts | مطبوعات العمل والبطاقات | [Print PDF](Print.pdf) · [Editable HTML](Print.html) · [QR proof](pack/qr.png) · [Barcode](pack/barcode.svg) |
| Launch campaigns, scripts and art | حملة الإطلاق والسيناريوهات والتصاميم | [Launch PDF](Launch.pdf) · [Editable HTML](Launch.html) · [Calendar](Calendar.csv) · [Copy source](campaigns.mjs) |
| Portraits and location permissions | الأشخاص والمواقع والأذونات | [21 portraits](Portraits.csv) · [Street shoots](Spotted.csv) |
| Transactional copy and notices | رسائل الطلبات والتنبيهات | [Review](Messages.html) · [104 drafts](Messages.json) |
| Social studies with matching HTML | نماذج منشورات وقصص ومصادرها | [Teaser](social/teaser-post.jpg) · [Waitlist](social/waitlist-story.jpg) · [Cover](social/waitlist-cover.jpg) · [First drop](social/first-drop-post.jpg) · [Street](social/streets-story.jpg) |

## Editing and proofs  /  تعديل النماذج
Keep the project folder structure when editing HTML. All working files reference the local type and media exports. For durable changes, edit `campaigns.mjs`, `packaging.json` and the corresponding generators under `../tools`. From the project root run `npm run kit`. It refreshes the proofs, overwrites generated output and requires local Chromium, Sharp, Poppler and the project dependencies. Keep manual revisions outside generated files. Check the original with `sha256sum -c evidence/original.sha256`. Preserve font and library licenses when distributing derivatives.

راجع الملفات باللغتين قبل الطباعة. خلّي المجلدات بنفس الترتيب باش الروابط والخطوط تشتغل. الأسعار والمقاسات مؤقتة. خذ عيّنة فعلية واعتمدها قبل الإنتاج.

## Launch controls
The launch day stays unset. To render a dated proof, set `LAUNCH_DAY` to an approved YYYY-MM-DD in the build environment. Calendar output uses 21:00 Tripoli time. Configure the storefront separately with UTC epoch milliseconds in `launch`. Reconcile these values and confirm the live window before use. The member lead is 21 minutes. No countdown appears when the date is blank. The six-city concept is editorial research only.

Use the URL slug in the calendar as the landing route after the locale. Add `?src=` with the approved campaign, creator or QR identifier. Never put customer information in URLs. Validate attribution with a completed test checkout, reversal and net contribution. A code or tracking parameter alone cannot authorize a discount. Dates, partners, membership terms and commercial claims remain subject to review.

### Proposed experiments
- Test a fit-first waitlist against the campaign hook. Measure consented signups per unique landing session and opt-outs. Stop if invalid signups increase.
- Compare saved-size sorting with ordinary stock sorting. Measure filtered search failures, paid conversion and fit-related return requests after the return window.
- Compare box suggestions with the unbundled bag. Check net contribution per completed order after discounts, packaging, fees, returns and acquisition cost. Keep real unit economics private.
- Evaluate the street series by attributed first-time buyers and repeat purchasers. Acquisition cost equals recorded campaign costs divided by attributed first purchases. Report an empty result when there are no acquired buyers.

These are hypotheses. Use a predeclared sample and attribution window. No paid traffic, public test or customer activity has occurred.


## Updated engineering handoff  /  مراجعة التصنيع
[Dimensional checks](pack/engineering.csv) · [Adjustable separator](pack/divider.svg) · [Assembly and sample gates](pack/ASSEMBLY.md) · [Continuation](source/Continuation.txt)

أبعاد تجريبية للتسعير والعينة. افحص الخامة وأبعاد الكاب والثبات وسلامة الإغلاق، وسجّل النتيجة قبل اعتماد الطباعة والإنتاج.
