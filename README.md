# 021  /  Private studio
**English and Arabic storefront, operating console and creative kit**

This is an isolated, working evaluation build. The only approved brand artwork supplied is the original 021 WebP. The sample caps, people, stock, contacts, prices, supplier terms and destinations are for testing. Use fictional details. No app here can charge a card, send customer messages or arrange a real shipment.

[Filterable execution record](MATRIX.html) · [Execution matrix](MATRIX.md) · [Machine-readable status](docs/matrix.json) · [Last checkpoint](RESUME.md) · [Verification](docs/VERIFICATION.md) · [Integration](docs/INTEGRATION.md) · [Runbook](docs/RUNBOOK.md) · [Creative index](brand/INDEX.md)

## Protected release

[العربية](https://cv-021-git-preview-kmbmdd7ysm-sources-projects.vercel.app/ar/) · [English](https://cv-021-git-preview-kmbmdd7ysm-sources-projects.vercel.app/en/) · [Deployment checks](evidence/git-preview.txt)

هذه معاينة خاصة بحساب Vercel. بياناتها تجريبية ومفصولة عن الأعمال القائمة. دخول الموظفين عبر Center Vision مقفول في المعاينة إلى حين اعتماد هوية الاختبار. أمر رمز الدخول أدناه يخص النسخة المحلية فقط.

Vercel serves the compiled 021 entry and the private Supabase project stores its isolated fixture state. The Cloud preview and a fresh local checkout each have a separate local lab database. The Vercel project is connected to [021 on GitHub](https://github.com/kmbmdd7ysm-source/021). Automatic builds from the production branch are switched off in the repository. The `preview` branch is reserved for protected evaluation. No production payment, shipment, public indexing or staff identity is enabled. See [the checkpoint](RESUME.md) for the exact open work and [the continuation brief](brand/source/Continuation.txt) for scope.

## Start on an isolated computer
Use Node 24 with npm. From the extracted `021` directory run the following.

```sh
npm ci
npm run verify
HOST=127.0.0.1 PORT=3000 npm start
```

Open [Arabic](http://127.0.0.1:3000/ar/) or [English](http://127.0.0.1:3000/en/). Start in a regular window for a persistent guest cart. The first boot writes isolated sample data and random local keys in `runtime/021`. Keep the directory private. Do not run two processes on one embedded database. The built-in server refuses production mode. Runtime variables are read from the process environment. Example names are in [.env.example](.env.example).

On the personal Cloud preview, replace the local origin with the private preview link. Camera and position access depend on the secure browser context and its permissions. Use the image fallback when a browser or embedded view blocks the camera.

## A seven-minute walkthrough
1. Browse the six home regions. Switch languages in the menu, save items, try the three list densities and choose two items to compare. Open `/ar/search` and try “نبي طاقية كحلة شعارها صغير وأبيض من قدام ومش فوق 300 دينار وموجودة توا”.
2. Choose `/en/product/C1-58`. Review fit and delivery. Add it to the bag. For a mixed shipment also add `C3-OS`. Compare split and combined plans in checkout. Deposits start disabled. An owner can set `deposit` to `50` in Configuration for a separate test.
3. Use Tripoli, `LAB STREET` and `0911234567` as invented inputs. Confirm a sandbox order and try a decline, then retry. The success control invokes the signed fixture adapter. There is no card form. A bank photo goes into a private review queue. Only use a sample image.
4. Check the receipt and tracking code. Open the private tracking view in another browser profile. The order page requires the original session. Cancel before packing to test inventory release. Repeat an order to check the current quote.
5. In a second terminal from this same folder run `node tools/code.mjs`. Enter the current one-time authenticator code at `/en/cv` or `/ar/cv`. Wait for the next 30-second interval after use. Anyone who can read the runtime directory can act as the local owner. This shortcut is disabled on the staging adapter.
6. Open Orders, search by order ID, use the zero-based parcel index and give a reason for each event. A ready item follows packing, courier and delivered. A pre-order also passes supplier, warehouse, inbound and arrived first. Test private photo masking at packing. Check Finance, Demand, Audit and the customer’s collection after delivery. A refund job needs a recorded settlement.
7. Try `/en/gift` after paying for one ready gift-wrapped item. Use a second profile for the recipient. The original purchaser settles any difference on the gift page. Use `/en/custom`, `/en/team-orders` or `/en/finder` for a case, staff revision and customer approval. `/ar/showcase` contains the icon and component sample.

## Source map
- `src/server.ts` serves localized server-rendered routes, form actions, media and v1 JSON projections. `src/ui.ts`, `shop.ts`, `features.ts`, `stories.ts` and `public/` contain the experience.
- `src/commerce.ts`, `lots.ts`, `releases.ts` and `service.ts` own the local transaction rules. `operations.ts`, `content.ts` and `office.ts` implement scoped staff workflows. `src/model.ts` provides typed records and the labeled fixtures.
- `src/store.ts`, `src/pg.ts` and `src/remote.ts` share the record contract. Use one backend per environment. The CV bridge is supplied as [the documented integration contract](docs/INTEGRATION.md) in this source release. The merged five-file patch stays in the private integration repository. The complete upstream repository and unrelated business source are excluded from this package.
- `brand/` contains the approved master, bilingual guides, working files, manufacturing concepts and launch materials. `tools/` contains reproducible generators. `test/` and `evidence/` retain the checks and captures. No local database, credentials or customer uploads belong in the delivery.
- `npm run build` emits TypeScript and minified top-level browser modules under `dist/`. Use `npm start` for this evaluation. Its source entry and local media files must travel together.

## تجربة النسخة
افتح المتجر من `/ar/`. اختار كاب ومقاس وراجع التوصيل، وبعدها جرّب الدفع ببيانات وهمية. تقدر تتابع الطلب من الإيصال وتلغيه قبل التجهيز. لوحة الفريق في `/ar/cv`. الكود المؤقت يطلع من أمر `node tools/code.mjs` في نفس مجلد المشروع. الملفات في `brand` فيها الهوية والتغليف والحملة. صور الكابات والأسعار والمخزون للتجربة بس. ما فيش بيع فعلي أو رسائل للزبائن.

