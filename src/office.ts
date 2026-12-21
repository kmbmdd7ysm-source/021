import { adjustStock, recordSale, voidSale, saleLines, tickets } from './till.ts'
import { launchPanel, approveBatch, confirmOpening, openingForm } from './opening.ts'
import { awaitingBank, verifyPart, payable, collectable, outstanding } from './payments.ts'
import { locations, pick, recount, transferUnits } from './locations.ts'
import { asset, setStudio } from './studio.ts'
import { noticePanel, setTemplate } from './notices.ts'
import { overview, edits, duplicateProduct, publishProduct, importProducts } from './desk.ts'
import { inspect, returnCost, blackCheck } from './returns.ts'
import { canHost, dinarEnabled } from './merchant.ts'
import { hostedPayment } from './stripe.ts'
import {
  tags,
  tagForm,
  venue,
  venueForm,
  samples,
  modelPhoto,
  releasePhoto,
  submissionFields,
} from './field.ts'
import { documents, purchaseDoc } from './documents.ts'
import { deliveryForm, parcelEvent, payLiability } from './shipping.ts'
import { registerPanel, register, attachImage } from './catalog.ts'
import { publishChart, chartPanel } from './charts.ts'
import { openStatement, reconcile } from './reconciliation.ts'
import { draft, slots, mediaFiles, films, destinations } from './content.ts'
import { all, id, check, hash, row, format, type Dict } from './model.ts'
import { e, field, select, shell, tick, fold, img, type Ctx } from './ui.ts'
import {
  allow,
  pos,
  closeShift,
  audit,
  units,
  receive,
  balance,
  insight,
  bulk,
  makeProgram,
  ticket,
  publish,
  rotate,
} from './operations.ts'
import { priceChange } from './discovery.ts'
import { callback, progress, settle, job, receiveReturn, post, reverse, cancel } from './commerce.ts'
const groups: Dict<string[]> = {
  stock: [
    'samples',
    'tags',
    'warehouse',
    'stock',
    'damage',
    'inspection',
    'transfer',
    'bulk',
    'caseStock',
  ],
  receive: ['purchase', 'receive'],
  price: ['price'],
  ship: ['assign', 'blackQC', 'ship', 'parcel'],
  capture: ['capture'],
  administerTill: ['pos', 'voidSale'],
  settle: ['closeShift', 'recovery', 'returnCost', 'remit', 'settle', 'statement', 'agreement'],
  verify: ['verify', 'collectPart'],
  refund: ['refund', 'replay'],
  return: ['return'],
  quote: ['quote'],
  service: ['orderNote', 'service', 'address'],
  review: ['review'],
  campaign: ['venue', 'modelPhoto', 'program', 'approve'],
  content: ['template', 'publish', 'withdraw', 'layout', 'schedule'],
  cost: ['cost'],
  period: ['period'],
  reverse: ['reverse'],
  admin: [
    'opening',
    'studio',
    'packSpec',
    'publication',
    'unitCost',
    'duplicate',
    'import',
    'bank',
    'bankForOrder',
    'paymentChannels',
    'details',
    'register',
    'catalogImage',
    'config',
    'route',
    'chart',
    'product',
  ],
  reports: ['suggest'],
  supply: ['procure'],
}
export function operate(c: Ctx, b: Dict<string>) {
  if (b.op === 'config' && b.key === 'fxDecimal') {
    check(/^\d{1,2}(?:\.\d{1,3})?$/.test(b.value))
    b = { ...b, key: 'fx', value: String(Math.round(Number(b.value) * 1000)) }
  }
  const { d, role, staff } = c,
    { key, op, reason } = b,
    perm = Object.keys(groups).find((k) => groups[k].includes(op))
  check(perm && allow(role, perm) && reason?.trim().length >= 3)
  const v = d.variants[key],
    o = d.orders[key],
    r = d.rows[key],
    j = d.jobs[key]
  const target = () => v || o || j || r || d.cfg[key] || d.routes[key] || b.data || '—'
  const before = structuredClone(target())
  const n = () => units(b.n)
  let after: unknown
  switch (op) {
    case 'voidSale':
      check(role === 'owner' && d.cfg.authority === 'center')
      after = voidSale(d, staff, b)
      break
    case 'pos': {
      if (d.cfg.authority === 'center') {
        check(role === 'owner' && b.cart)
        after = recordSale(d, staff, b)
        break
      }
      check(
        /^[\w-]{24}$/.test(key) && !all(d.rows).some((x) => x.kind === 'shift' && x.data.key === key),
      )
      const shift = pos(d, staff, b.barcode, n())
      shift.data.key = key
      after = shift
      break
    }
    case 'closeShift':
      closeShift(d, r, n())
      break
    case 'blackQC':
      after = blackCheck(d, o, b, staff)
      break
    case 'returnCost':
      after = returnCost(d, r, b, staff)
      break
    case 'recovery': {
      const ar = d.posts[key]
      check(
        ar?.debit === 'Partner receivable' &&
          /^[\w-]{5,65}$/.test(b.reference) &&
          !all(d.rows).some(
            (x) => x.kind === 'remittance' && (x.data.item === key || x.data.reference === b.reference),
          ),
      )
      const p = post(d, ar.ref, 'Bank', 'Partner receivable', ar.amount, ar.currency, ar.fx)
      after = row(
        d,
        'remittance',
        staff,
        { item: key, posting: p!.id, reference: b.reference },
        'recovered',
      )
      break
    }
    case 'tags':
      after = tags(d, b, staff)
      break
    case 'venue':
      after = venue(d, r, b)
      break
    case 'samples':
      after = samples(d, r, b, staff)
      break
    case 'modelPhoto':
      after = modelPhoto(c, b)
      break
    case 'packSpec': {
      check(
        ['single', 'double', 'triple', 'gift', 'black'].includes(key) &&
          b.supplier?.trim() &&
          b.material?.trim() &&
          b.reference?.trim() &&
          b.supplier.length < 120 &&
          b.material.length < 180 &&
          b.reference.length < 180,
      )
      const dims = [b.length, b.width, b.height].map((x) => units(x, 3000))
      check(dims.every((x) => x > 0))
      for (const r of all(d.rows))
        if (r.kind === 'packSpec' && r.data.type === key && r.state === 'current') r.state = 'superseded'
      after = row(
        d,
        'packSpec',
        staff,
        {
          type: key,
          mm: dims.join(' × '),
          material: b.material,
          supplier: b.supplier,
          reference: b.reference,
          cost: String(units(b.n)),
        },
        'current',
      )
      break
    }
    case 'orderNote':
      check(o && b.text?.trim() && b.text.length <= 600)
      after = row(d, 'staffNote', staff, { order: key, text: b.text }, 'internal')
      break
    case 'assign': {
      check(
        o?.status === 'confirmed' &&
          o.parcels[n()] &&
          ['received', 'packing', 'warehouse', 'arrived'].includes(o.parcels[n()].stage) &&
          b.driver?.trim() &&
          b.driver.length <= 100,
      )
      for (const x of all(d.rows))
        if (
          x.kind === 'dispatch' &&
          x.state === 'assigned' &&
          x.data.order === key &&
          x.data.parcel === String(n())
        )
          x.state = 'superseded'
      after = row(
        d,
        'dispatch',
        staff,
        { order: key, parcel: String(n()), driver: b.driver.trim(), carrier: o.route.carrier },
        'assigned',
      )
      break
    }
    case 'opening':
      if (key === 'opening-021-v1') return approveBatch(c, b)
      return confirmOpening(c, b)
    case 'paymentChannels': {
      check(role === 'owner' && d.cfg.authority === 'center' && ['cod', 'cod,bank'].includes(b.value))
      d.cfg.bankFlow = 'request'
      d.cfg.methods = b.value
      d.cfg.firstMethods = b.value
      d.cfg.balanceMethods = b.value
      after = { methods: b.value, bankFlow: 'request' }
      break
    }
    case 'bankForOrder':
    case 'bank': {
      check(
        b.bank?.trim() &&
          b.holder?.trim() &&
          b.bank.length < 120 &&
          b.holder.length < 120 &&
          /^[A-Za-z0-9 -]{6,48}$/.test(b.account),
      )
      if (d.cfg.authority === 'center') {
        check(
          !/[<>\p{Cc}]/u.test(b.bank + b.holder) &&
            b.account.replace(/[ -]/g, '').length >= 6 &&
            ((d.cfg.bankFlow !== 'request' && !d.cfg.gallery) || /\d/.test(b.account)),
        )
        if (op === 'bankForOrder') {
          check(o && awaitingBank(o) && d.cfg.bankFlow === 'request')
          o.transfer = { bank: b.bank.trim(), holder: b.holder.trim(), account: b.account.trim() }
          after = { order: o.id, ending: b.account.slice(-4) }
          break
        }
      }
      check(op === 'bank')
      d.cfg.bankName = b.bank.trim()
      d.cfg.bankHolder = b.holder.trim()
      d.cfg.bankAccount = b.account.trim()
      if (d.cfg.authority === 'center' && b.pending === 'yes')
        for (const order of all(d.orders))
          if (awaitingBank(order))
            order.transfer = {
              bank: d.cfg.bankName,
              holder: d.cfg.bankHolder,
              account: d.cfg.bankAccount,
            }
      after = { bank: b.bank, ending: b.account.slice(-4) }
      break
    }
    case 'studio':
      setStudio(v, b)
      break
    case 'unitCost':
      check(v && v.galleryFolder && !v.held && !v.allocated && n() > 0)
      if (d.cfg.authority === 'center') {
        check(role === 'owner')
        adjustStock(d, staff, v, 0, n())
      } else {
        check(v.publication !== 'published')
        v.cost = n()
      }
      break
    case 'publication':
      publishProduct(d, v, b)
      break
    case 'duplicate':
      after = duplicateProduct(d, v, b)
      break
    case 'details': {
      check(v && b.en?.trim() && b.ar?.trim() && b.en.length <= 600 && b.ar.length <= 600)
      const ids = [
        ...new Set(
          (b.related || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
        ),
      ]
      check(ids.length <= 8 && ids.every((x) => x !== key && Object.hasOwn(d.variants, x)))
      v.description = [b.en, b.ar]
      v.related = ids
      v.sequence = units(b.n, 10000)
      break
    }
    case 'import':
      after = importProducts(d, b.data, staff)
      break
    case 'register':
      after = register(d, b, staff)
      break
    case 'catalogImage':
      after = attachImage(c, b)
      break
    case 'stock':
    case 'damage':
    case 'inspection':
    case 'warehouse':
      check(v)
      if (op === 'stock') {
        const initial = v.available
        recount(v, b.location || v.location, n())
        adjustStock(d, staff, v, v.available - initial)
      }
      if (op === 'damage') {
        check(n() <= v.available)
        pick(v, n(), b.location || v.location)
        v.damaged += n()
      }
      if (op === 'inspection') {
        inspect(d, key, n(), !!b.writeOff)
      }
      if (op === 'warehouse') v.threshold = n()
      if (v.available > 0)
        for (const a of all(d.rows))
          if (a.kind === 'reminder' && a.data.sku === key && a.state === 'active') {
            a.state = 'triggered'
            row(d, 'restock', a.owner, { sku: key }, 'queued', 0, 'jobs')
          }
      break
    case 'transfer':
      check(v && b.location)
      transferUnits(v, b.from || v.location, b.location, n())
      break
    case 'price':
      check(v && ['LYD', 'USD'].includes(b.currency))
      priceChange(d, key, b.currency as 'LYD' | 'USD', n())
      break
    case 'product':
      check(v && b.en && b.ar && ['ready', 'pre', 'soon', 'restock'].includes(b.mode))
      if (b.size !== undefined && b.size !== v.size) {
        check(
          role === 'owner' &&
            b.size.trim().length > 0 &&
            b.size.trim().length <= 32 &&
            !/[<>\p{Cc}]/u.test(b.size) &&
            !v.held &&
            !v.allocated,
        )
        check(
          !all(d.variants).some(
            (x) =>
              x.model === v.model &&
              x.id !== v.id &&
              x.size.toLowerCase() === b.size.trim().toLowerCase(),
          ),
        )
        v.size = b.size.trim()
      }
      v.name = [b.en, b.ar]
      v.mode = b.mode as typeof v.mode
      v.collection = b.collection
      v.incoming = n()
      break
    case 'chart':
      after = publishChart(d, b, staff)
      break
    case 'bulk': {
      check(b.digest === hash(JSON.stringify(bulk(d, b.data))))
      const plan = bulk(d, b.data, true)
      for (const item of plan) adjustStock(d, staff, d.variants[item.sku], item.after - item.before)
      after = plan
      break
    }
    case 'purchase':
      check(v && n() && b.supplier)
      after = row(d, 'PO', staff, { sku: v.id, supplier: b.supplier, qty: b.n, left: b.n }, 'ordered')
      break
    case 'receive':
      check(r?.kind === 'PO' && +r.data.left >= n())
      check(
        d.cfg.authority !== 'center' || b.invoice?.trim(),
        'Enter the supplier invoice / أدخل رقم فاتورة المورد',
      )
      receive(
        d,
        r.data.sku,
        n(),
        units(b.total),
        units(b.freight),
        units(b.customs),
        units(b.handling),
        key,
        b.location,
        b.invoice
          ? { number: b.invoice.trim(), currency: b.currency as 'LYD' | 'USD', fx: units(b.fx, 50000) }
          : undefined,
      )
      r.data.left = String(+r.data.left - n())
      r.state = +r.data.left ? 'partial' : 'received'
      break
    case 'capture': {
      check(
        o && o.id === b.confirm && b.redacted && b.media && o.parcels.some((p) => p.stage === 'packing'),
      )
      const file = d.rows[b.media]
      check(file?.owner === c.u && file.kind === 'private')
      file.kind = 'packing'
      file.data.order = o.id
      file.owner = o.owner
      file.state = 'published'
      after = { photo: file.id }
      break
    }
    case 'ship':
      check(
        o &&
          (!o.wrap.startsWith('gift') ||
            all(d.rows).some(
              (x) => x.kind === 'recipient' && x.data.order === o.id && x.state === 'ready',
            )),
      )
      progress(d, o, n(), b.stage, reason)
      break
    case 'collectPart':
      verifyPart(d, o, b, staff)
      break
    case 'verify': {
      check(!o?.installments)
      check(o && ['holding', 'confirmed'].includes(o.status))
      check(o?.method === 'bank' && o.pay === 'review' && o.receipt && b.reference === o.receipt)
      const receipt = all(d.events).find(
        (x) => x.kind === 'receipt' && x.data.digest === b.reference && x.data.order === o.id,
      )
      check(
        receipt && Number(receipt.data.amount) === (o.status === 'holding' ? o.due : o.total - o.paid),
      )
      if (b.reject) {
        if (o.status === 'holding') cancel(d, o)
        else {
          o.receipt = ''
          o.pay = 'deposit'
        }
      } else
        callback(d, {
          order: key,
          reference: o.receipt,
          event: 'bank-' + o.receipt,
          currency: o.currency,
          amount: Number(receipt.data.amount),
          status: 'paid',
        })
      break
    }
    case 'statement':
      after = reconcile(d, o, b, staff)
      break
    case 'agreement':
      check(
        r?.kind === 'collab' &&
          r.state === 'rights cleared' &&
          b.contract?.trim().length >= 3 &&
          r.data.reviewer !== staff,
      )
      r.data.contract = b.contract
      r.data.finance = staff
      r.state = 'approved'
      break
    case 'remit':
      after = payLiability(d, b, staff)
      break
    case 'parcel':
      parcelEvent(d, o, b, staff)
      break
    case 'settle':
      settle(d, o, n())
      break
    case 'return':
      receiveReturn(d, o, n(), !!b.exchange)
      break
    case 'refund':
      check(j?.kind === 'refund' && !hostedPayment(d.orders[j.data.order]))
      job(d, j.id, !b.failed)
      break
    case 'replay':
      check(j?.state === 'failed')
      j.state = 'queued'
      j.until = 0
      j.data.attempt = '0'
      break
    case 'quote':
    case 'review':
    case 'service':
    case 'approve':
    case 'address': {
      const scope: Dict<string[]> = {
        quote: ['custom', 'team', 'finder', 'restore'],
        service: ['support', 'exchange', 'recipient'],
        address: ['support'],
        review: ['submission', 'review'],
        approve: ['campaign', 'hunt', 'partner', 'battle', 'collab', 'drop'],
      }
      check(r && scope[op].includes(r.kind))
      if (op === 'review' && r.kind === 'submission') {
        releasePhoto(d, r, b, staff)
        after = { state: b.next }
        break
      }
      if (op === 'approve' && ['partner', 'hunt'].includes(r.kind) && b.next === 'approved')
        check(r.data.location && r.data.contract && r.data.partner)
      if (op === 'quote' && b.media) {
        const file = d.rows[b.media]
        check(
          ['team', 'custom'].includes(r.kind) &&
            ['proof', 'quoted'].includes(b.next) &&
            b.rights &&
            file?.kind === 'private' &&
            file.owner === c.u &&
            file.until > Date.now(),
        )
        file.owner = r.owner
        file.data.quote = 'yes'
        file.data.case = r.id
        r.data.proof = file.id
        r.data.proofHash = file.data.assetHash || hash(file.data.body)
      }
      if (op === 'address') {
        const order = d.orders[r.data.order]
        check(
          order?.owner === r.owner &&
            order.status === 'confirmed' &&
            order.parcels.every((p) => p.stage === 'received') &&
            r.data.confirmed &&
            r.data.request === 'address',
        )
        order.address = r.data.text
      }
      if (r.kind === 'collab' && r.state === 'draft' && b.next === 'approved') {
        check(b.response && b.response.trim().length >= 3)
        r.state = 'rights cleared'
        r.data.reviewer = staff
        r.data.approval = b.response
      } else ticket(d, r, b)
      break
    }
    case 'program':
      after = makeProgram(d, b, staff)
      break
    case 'template':
      after = setTemplate(d, b)
      break
    case 'layout':
      after = draft(d, staff, b)
      break
    case 'schedule':
      check(r?.kind === 'layout' && r.state === 'draft' && r.until > Date.now())
      r.state = 'scheduled'
      break
    case 'publish':
      after = publish(d, b.en, b.ar, b.link, Date.parse(b.start + 'Z'), Date.parse(b.end + 'Z'))
      rotate(d)
      break
    case 'withdraw':
      check(['revision', 'layout'].includes(r?.kind))
      r.state = 'withdrawn'
      rotate(d)
      break
    case 'config': {
      const limits: Dict<number> = {
        freeShipTier: 4,
        perkMargin: 10000000,
        days: 180,
        hold: 1800,
        deposit: 99,
        paymentExpiry: 604800,
        wrap: 5000000,
        points: 100,
        expiry: 1000,
        returns: 365,
        fx: 50000,
        tax: 9000,
        percent: 50,
        standard: 10000,
        gift: 10000,
        black: 10000,
        cost_standard: 10000000,
        cost_gift: 10000000,
        cost_black: 10000000,
        blackMargin: 10000000,
      }
      if (key === 'libyaRate') {
        check(role === 'owner' && d.cfg.authority === 'center')
        const rate = units(b.value, 10000000)
        for (const route of all(d.routes))
          if (route.currency === 'LYD' && (!route.country || route.country === 'LY')) route.rate = rate
      } else if (Object.hasOwn(limits, key)) {
        const value = units(b.value, limits[key])
        if (['fx', 'hold', 'expiry', 'paymentExpiry', 'deposit'].includes(key)) check(value >= 1)
      } else if (key === 'valuation')
        check(['FIFO', 'WEIGHTED'].includes(b.value) && !all(d.rows).some((r) => r.kind === 'lot'))
      else if (key === 'start') check(['payment', 'supplier'].includes(b.value))
      else if (key === 'displayMode') check(['normal', 'maintenance', 'coming'].includes(b.value))
      else if (key === 'searchIndex') check(['on', 'off'].includes(b.value))
      else if (
        [
          'fullPayment',
          'splitPayment',
          'deliveryCash',
          'showCommunity',
          'showDrops',
          'showVoting',
          'showPartners',
          'showWardrobe',
          'showCustom',
          'showGifts',
          'showFinder',
        ].includes(key)
      )
        check(['on', 'off'].includes(b.value))
      else if (['depositChecks', 'bankChecks'].includes(key)) check(['single', 'dual'].includes(b.value))
      else if (key === 'balanceWindow') check(['arrival', 'packing'].includes(b.value))
      else if (key === 'cashMode') check(['off', 'courier', 'point'].includes(b.value))
      else if (key === 'shippingTiming') check(['now', 'delivery'].includes(b.value))
      else if (['cashCities', 'cashCarriers', 'cashInstructions'].includes(key))
        check(b.value.length <= 500 && !/[<>]/.test(b.value))
      else if (['firstMethods', 'balanceMethods'].includes(key))
        check(/^(card|local|jawwal|bank|cod)(,(card|local|jawwal|bank|cod))*$/.test(b.value))
      else if (key === 'methods') {
        check(
          b.value === '' ||
            /^(card|bank|local|jawwal|apple|google|cod)(,(card|bank|local|jawwal|apple|google|cod))*$/.test(
              b.value,
            ),
        )
        if (d.cfg.authority === 'center')
          check(
            (!b.value ||
              b.value
                .split(',')
                .every((x) => ['bank', 'cod'].includes(x) || canHost(d, x) || dinarEnabled(d, x))) &&
              (!b.value.includes('bank') || d.cfg.bankAccount || d.cfg.bankFlow === 'request'),
          )
      } else if (key === 'launch') check(Number.isFinite(+b.value))
      else if (key === 'coupon') check(/^[A-Z0-9]{1,16}$/.test(b.value))
      else if (key === 'tiers') check(/^0,\d+,\d+,\d+$/.test(b.value))
      else if (['production', 'trained'].includes(key)) check(['off', 'sandbox'].includes(b.value))
      else check(false)
      d.cfg[key] = b.value
      break
    }
    case 'route':
      check(/^[A-Za-z -]{2,48}$/.test(key) && b.ar && b.carrier && ['USD', 'LYD'].includes(b.currency))
      check(!(key in Object.prototype) && (!b.country || /^[A-Z]{2}$/.test(b.country)))
      check(b.carrier.trim() && (b.currency !== 'LYD' || !b.country || b.country === 'LY'))
      check(!b.exclude || b.exclude.split(',').every((x) => Object.hasOwn(d.variants, x.trim())))
      d.routes[key] = {
        exclude: b.exclude ? b.exclude.split(',').map((x) => x.trim()) : [],
        country: b.country || '',
        expense: b.expense ? units(b.expense) : undefined,
        city: key,
        currency: b.currency as 'USD' | 'LYD',
        ar: b.ar,
        carrier: b.carrier,
        days: units(b.days, 120),
        rate:
          d.cfg.libyaRate && (!b.country || b.country === 'LY') && b.currency === 'LYD'
            ? units(d.cfg.libyaRate)
            : n(),
        active: !!b.active,
        cod: !!b.cod && b.currency === 'LYD',
      }
      break
    case 'period':
      check(+b.value >= +d.cfg.closed && +b.value <= Date.now())
      d.cfg.closed = b.value
      break
    case 'reverse':
      check(d.rows[d.posts[key]?.ref]?.kind !== 'stock adjustment')
      check(!d.rows[d.posts[key]?.ref]?.data.lines || d.rows[d.posts[key]?.ref]?.kind !== 'shift')
      after = reverse(d, key)
      break
    case 'cost':
      check(
        ['Fees', 'Expenses', 'Subsidy', 'Campaign', 'Chargeback', 'Return expense'].includes(b.account),
      )
      after = post(d, key, b.account, 'Bank', n())
      break
    case 'procure': {
      check(r?.kind === 'suggestion' && r.state === 'for purchasing review')
      if (b.reject) {
        r.state = 'rejected'
        break
      }
      check(b.supplier?.trim() && n() > 0)
      const sku = r.data.sku
      const item = d.variants[sku]
      check(
        r.data.available === String(item.available) && r.data.incoming === String(item.incoming),
        'Recheck stock / راجع الرصيد',
      )
      const po = row(
        d,
        'PO',
        staff,
        { sku, supplier: b.supplier, qty: b.n, left: b.n, suggestion: r.id },
        'ordered',
      )
      r.state = 'converted'
      r.data.purchase = po.id
      after = { suggestion: r, purchase: po }
      break
    }
    case 'suggest':
      check(v && n() > 0)
      after = row(
        d,
        'suggestion',
        staff,
        {
          sku: key,
          qty: b.n,
          available: String(v.available),
          incoming: String(v.incoming),
          evidence: JSON.stringify(insight(d).replenishment.find((x) => x.sku === key)),
        },
        'for purchasing review',
      )
      break
    default:
      check(false)
  }
  audit(d, staff, op, key, reason, before, after || target())
}
export function officeView(c: Ctx, journal = false) {
  const { d, q, staff, role, form, t, a } = c,
    can = (op: string) => allow(role, op)
  check(role && staff)
  const title = t('021 Operations', 'عمليات 021')
  const action = (op: string, key: string, fields: string, label: string) =>
    fold(
      label,
      form(
        'cv',
        fields + field('reason', t('Reason', 'السبب'), '', 'text', 'minlength="3" required'),
        key ? { op, key } : { op },
        t('Confirm', 'تأكيد'),
      ),
    )
  const opt = (name: string, label: string, val = '') => field(name, label, val, 'text', '')
  const count = (label: string, val = '0', k = 'n') => field(k, label, val, 'number', 'required min="0"')
  const amount = count(t('Minor units', 'بالوحدة الصغرى')),
    currency = select('currency', t('Currency', 'العملة'), ['LYD', 'USD'])
  const dual = field('en', 'English') + field('ar', 'العربية'),
    qty = count(t('Quantity', 'العدد'), '1')
  const sku = select('sku', 'SKU', Object.keys(d.variants)),
    named = (x: string) => e(x).slice(0, 100)
  const actions: string[] = []
  let items: { title: string; body: string; id: string }[] = []
  const collect = (key: string, title: string, body: string) => items.push({ title, id: key, body })
  const tabs: Dict<string> = { dashboard: t('Overview', 'نظرة عامة') }
  if (can('stock') || can('price') || can('receive') || can('inventory'))
    tabs.stock = t('Catalog & stock', 'الكتالوج والمخزون')
  if (can('ship') || can('verify') || can('service'))
    tabs.orders = t('Orders & parcels', 'الطلبات والشحنات')
  if (can('quote') || can('service') || can('review') || can('receive') || can('campaign'))
    tabs.queue = t('Cases & approvals', 'المعاملات والموافقات')
  if (can('administerTill') || can('settle')) tabs.till = t('Point of sale', 'نقطة البيع')
  if (can('cost')) tabs.finance = t('Finance', 'المالية')
  if (can('reports')) tabs.analytics = t('Demand', 'الطلب')
  if (can('content')) tabs.notices = t('Notifications', 'الإشعارات')
  if (can('content')) tabs.content = t('Publishing', 'المحتوى')
  if (can('admin')) {
    tabs.register = t('New SKU', 'منتج جديد')
    tabs.charts = t('Manufacturer charts', 'جداول المصنّع')
    tabs.config = t('Configuration', 'الإعدادات')
    tabs.history = t('Audit', 'التدقيق')
    tabs.people = t('Customers & loyalty', 'العملاء والنقاط')
  }
  if (can('stock')) tabs.tags = t('Tags & samples', 'الشرائح والعيّنات')
  if (can('partner')) tabs.partner = t('My links', 'روابطي')
  if (journal && can('cost')) tabs.journal = t('Journal entries', 'القيود المحاسبية')
  const tab = q.tab || 'dashboard'
  check(Object.hasOwn(tabs, tab))
  const code = (v: unknown) => '<pre dir="auto">' + e(JSON.stringify(v, null, 2)) + '</pre>'
  if (tab === 'journal') {
    for (const p of all(d.posts).sort((a, b) => b.at - a.at)) {
      const value = format(p.amount, p.currency, c.ar)
      const line = (label: string, detail: string) =>
        '<div><dt>' + e(label) + '</dt><dd dir="auto">' + e(detail) + '</dd></div>'
      const date = new Date(p.at).toLocaleString(c.ar ? 'ar-LY-u-nu-latn' : 'en-GB', {
        timeZone: 'Africa/Tripoli',
      })
      collect(
        p.id,
        e([p.doc, p.ref, value, p.debit + ' → ' + p.credit].join(' · ')),
        '<dl>' +
          line(t('Debit', 'مدين'), p.debit) +
          line(t('Credit', 'دائن'), p.credit) +
          line(t('Amount', 'المبلغ'), value) +
          line(t('Exchange rate', 'سعر الصرف'), String(p.fx / 1000)) +
          line(t('Tripoli time', 'توقيت طرابلس'), date) +
          '</dl>' +
          fold(t('Entry details', 'تفاصيل القيد'), code(p)),
      )
    }
  }
  const metrics = insight(d)
  if (tab === 'dashboard')
    actions.push(
      launchPanel(c),
      overview(c, journal),
      fold(
        t('Operational checks', 'فحص العمليات'),
        code({
          [t('Orders', 'الطلبات')]: metrics.orders,
          ...(can('cost') || can('inventory') ? { [t('Alerts', 'التنبيهات')]: metrics.alerts } : {}),
          [t('Complete', 'اكتملت')]: metrics.completed,
          [t('Waiting jobs', 'الطابور')]: metrics.queue,
          [t('Stock drift', 'فروقات المخزون')]: metrics.drift,
          [t('Late deliveries', 'تأخير')]: can('ship') ? metrics.stuck : metrics.stuck.length,
        }),
      ),
    )
  if (tab === 'register')
    actions.push(
      a('cv/products.json', t('Export catalog JSON', 'تصدير قائمة المنتجات'), 'chip'),
      action(
        'import',
        '',
        '<label>' +
          t('JSON array of new products · drafts only', 'قائمة JSON لمنتجات جديدة كمسودات') +
          '<textarea required name="data" maxlength="120000"></textarea></label>',
        t('Import products', 'استيراد المنتجات'),
      ),
      registerPanel(c),
    )
  if (tab === 'notices') actions.push(noticePanel(c, action))
  if (tab === 'charts') actions.push(chartPanel(c))
  if (tab === 'stock') {
    if (
      role === 'owner' &&
      d.cfg.preModels === 'C3,P40,P46' &&
      d.audit['opening-021-v1'] &&
      !all(d.audit).some((x) => x.kind === 'opening inventory')
    ) {
      actions.push(
        action(
          'opening',
          'opening-021-v1',
          '<p>' +
            t(
              '445 on hand and 15 for pre-order. Each model has five units. Sizes 56, 58 and 60 receive 1, 3 and 1. Cost includes standard packaging and equals 70% of each list price. Items without two photos stay on display only.',
              '445 قطعة جاهزة و15 بالحجز. خمس قطع لكل موديل. توزيع المقاسات 56 و58 و60 هو 1 و3 و1. التكلفة شاملة التغليف العادي تساوي 70٪ من سعر كل قطعة. تبقى المنتجات التي تنقصها صورة ثانية للعرض فقط.',
            ) +
            '</p>' +
            field('source', t('Stock and supply reference', 'مرجع الجرد والتوريد')) +
            field('supplier', t('Supplier', 'المورّد')) +
            select('counterpart', t('Physical stock offset', 'الحساب المقابل للمخزون'), {
              '': '—',
              'Opening equity': t('Opening equity', 'حقوق الملكية الافتتاحية'),
              'Supplier payable': t('Supplier payable', 'ذمم الموردين'),
            }) +
            tick(
              'confirmed',
              t('I verified the full inventory and costs', 'راجعت كامل الجرد والتكاليف'),
              false,
              true,
            ) +
            tick('publish', t('Publish eligible sizes', 'نشر المقاسات المستوفية للشروط')),
          t('Approve opening count for all 92 models', 'اعتماد جرد الموديلات الـ92 دفعة واحدة'),
        ),
      )
    }
    if (can('stock')) {
      actions.push(
        `<form class="stack">${'<label>SKU,count<textarea name="data" rows="4">' + e(q.data || (d.cfg.authority === 'center' ? '' : 'C1-56,5')) + '</textarea></label>'}<input type="hidden" name="tab" value="stock"><button>${t('Preview counts', 'معاينة الجرد')}</button></form>`,
      )
      if (q.data) {
        const plan = bulk(d, q.data)
        actions.push(
          code(plan) +
            action(
              'bulk',
              'counts',
              `<input type="hidden" name="data" value="${e(q.data)}"><input type="hidden" name="digest" value="${hash(JSON.stringify(plan))}">`,
              t('Apply batch', 'تطبيق الجرد'),
            ),
        )
      }
    }
    for (const v of c.variants) {
      const k = v.id
      collect(
        k,
        [
          k,
          (v.galleryFolder ? t('Internal Code 128', 'رمز داخلي 128') + ' ' : '') + v.barcode,
          v.name[c.L],
          v.location,
          '×' + v.available,
        ].join(' · '),
        code(v) +
          openingForm(c, v, action) +
          (can('inventory')
            ? fold(
                t('Available by location', 'المتاح حسب الموقع'),
                locations(v)
                  .map((x) => '<p>' + e(x.place) + ' · ' + x.qty + '</p>')
                  .join(''),
              )
            : '') +
          (can('stock')
            ? fold(
                t('Inventory movements', 'حركات المخزون'),
                code(
                  all(d.events)
                    .filter((x) => x.kind === 'inventory' && x.data.sku === k)
                    .sort((a, b) => b.at - a.at)
                    .slice(0, 50)
                    .map((x) => ({ at: x.at, ...x.data })),
                ),
              )
            : '') +
          `<img class="barcode" alt="${v.barcode}" src="/barcode/${v.barcode}"><button data-print>${t('Print', 'طباعة')}</button>` +
          (can('stock')
            ? ['stock', 'damage', 'inspection', 'warehouse']
                .map((op, i) =>
                  action(
                    op,
                    k,
                    (op === 'stock'
                      ? count(
                          t('Verified count at this location', 'الكمية الفعلية في الموقع'),
                          String(locations(v)[0].qty),
                        ) +
                        (d.cfg.authority === 'center'
                          ? '<small>' +
                            t(
                              'The inventory value changes by the count difference.',
                              'يُسجّل فرق الجرد في قيمة المخزون.',
                            ) +
                            '</small>'
                          : '')
                      : qty) +
                      (op === 'stock'
                        ? field('location', t('Count at location', 'الجرد في موقع'), v.location)
                        : op === 'damage'
                          ? select(
                              'location',
                              t('At location', 'في الموقع'),
                              locations(v).map((x) => x.place),
                            )
                          : '') +
                      (op === 'inspection'
                        ? tick('writeOff', t('Failed inspection, write off', 'تالف بعد الفحص'))
                        : ''),
                    [
                      t('Count', 'الجرد'),
                      t('Damage', 'تالف'),
                      t('Inspected return', 'مرتجع مفحوص'),
                      t('Threshold', 'حد المخزون'),
                    ][i],
                  ),
                )
                .join('') +
              action(
                'transfer',
                k,
                select(
                  'from',
                  t('From', 'من'),
                  Object.fromEntries(locations(v).map((b) => [b.place, b.place + ' · ' + b.qty])),
                ) +
                  field('location', t('Destination bin', 'الموقع المستلم')) +
                  qty,
                t('Transfer stock', 'نقل المخزون'),
              )
            : '') +
          (can('price')
            ? action(
                'price',
                k,
                currency +
                  count(
                    t(
                      'Price in dirhams for LYD or cents for USD',
                      'السعر بالدرهم للدينار أو بالسنت للدولار',
                    ),
                    String(v.price.LYD),
                  ),
                t('Set price', 'تعديل السعر'),
              ) +
              action(
                'purchase',
                k,
                qty + field('supplier', t('Supplier', 'المورّد')),
                t('Purchase order', 'طلب شراء'),
              )
            : '') +
          (can('admin')
            ? edits(c, v, action) +
              action(
                'catalogImage',
                k,
                select('slot', t('View', 'الزاوية'), ['front', 'back', 'extra']) +
                  field(
                    'photo',
                    t('Licensed image', 'صورة مرخّصة'),
                    '',
                    'file',
                    'accept="image/jpeg,image/png,image/webp" required',
                  ) +
                  field('rights', t('License reference', 'مرجع الترخيص')),
                t('Replace or append image', 'تغيير أو إضافة صورة'),
              ) +
              a('cv?tab=charts', t('Fit chart', 'جدول المقاس'), 'chip') +
              action(
                'product',
                k,
                field('en', 'English', v.name[0]) +
                  field('ar', 'العربية', v.name[1]) +
                  field('collection', t('Collection', 'التشكيلة'), v.collection) +
                  field('size', t('Size label', 'المقاس'), v.size) +
                  select('mode', t('State', 'الحالة'), ['ready', 'pre', 'soon', 'restock'], v.mode) +
                  count(t('Incoming', 'وارد'), String(v.incoming)),
                t('Edit variant', 'تعديل النوع'),
              )
            : ''),
      )
    }
  }
  if (tab === 'orders')
    for (const o of all(d.orders).sort(
      (a, b) => Number(awaitingBank(b)) - Number(awaitingBank(a)) || b.at - a.at,
    )) {
      const k = o.id,
        recipient = all(d.rows).find((x) => x.kind === 'recipient' && x.data.order === k)
      const proof = all(d.rows).find(
        (x) => x.kind === 'private' && x.data.order === k && x.data.receipt === o.receipt,
      )
      collect(
        k,
        [
          k,
          o.status,
          o.pay,
          o.route.city,
          o.method,
          ...o.lines.map((l) => l.sku),
          ...(awaitingBank(o) && d.cfg.bankFlow === 'request'
            ? [t('Bank details needed', 'بانتظار بيانات المصرف')]
            : []),
        ].join(' · '),
        (can('admin') && awaitingBank(o) && d.cfg.bankFlow === 'request'
          ? action(
              'bankForOrder',
              k,
              field('bank', t('Bank', 'المصرف'), d.cfg.bankName) +
                field('holder', t('Account holder', 'اسم صاحب الحساب'), d.cfg.bankHolder) +
                field('account', t('Account or IBAN', 'رقم الحساب أو الآيبان'), d.cfg.bankAccount),
              t('Provide bank details for this order only', 'إضافة بيانات التحويل لهذا الطلب فقط'),
            )
          : '') +
          (o.installments
            ? code({
                percent: o.schedule?.percent,
                days: o.parcelDays,
                remaining: outstanding(o),
                cod: o.parcels.map((_, i) => collectable(o, i)),
              }) +
              o.installments
                .map((p) => {
                  if (!can('verify') && !can('settle')) return ''
                  const file = all(d.rows).find(
                    (r) =>
                      r.kind === 'private' &&
                      r.owner === o.owner &&
                      r.data.order === k &&
                      p.digest &&
                      r.data.receipt === p.digest,
                  )
                  const info = code(p)
                  if (
                    !can('verify') ||
                    p.reviewed?.staff === staff ||
                    !payable(o, p) ||
                    !(p.method === 'cod' || (p.method === 'bank' && p.status === 'review' && file))
                  )
                    return info
                  return (
                    info +
                    (file ? img('/private/' + file.id, t('Transfer proof', 'إثبات التحويل')) : '') +
                    action(
                      'collectPart',
                      k,
                      `<input type="hidden" name="installment" value="${e(p.id)}"><input type="hidden" name="digest" value="${e(p.digest || '')}">` +
                        count(t('Actual amount in minor units', 'المبلغ المستلم بالوحدة الصغرى'), '') +
                        field(
                          'reference',
                          t('Unique collection or transfer ID', 'مرجع التحصيل أو التحويل الفريد'),
                          p.reviewed?.reference || '',
                          'text',
                          p.reviewed ? 'readonly' : 'maxlength="90"',
                        ) +
                        opt(
                          'customerReason',
                          t(
                            'If rejected, explain the correction to the customer',
                            'عند الرفض وضّح المطلوب للزبون',
                          ),
                        ) +
                        tick('reject', t('Reject', 'رفض')),
                      p.reviewed
                        ? t('Second approval', 'الاعتماد الثاني')
                        : p.method === 'bank'
                          ? t('Verify bank receipt', 'تحقق من الحوالة')
                          : t('Verify cash received', 'تأكيد استلام الكاش'),
                    )
                  )
                })
                .join('')
            : '') +
          (can('settle')
            ? code(openStatement(d, o)) +
              action(
                'statement',
                k,
                select('kind', t('Statement type', 'نوع كشف الحساب'), [
                  'card',
                  'bank',
                  'cod',
                  'refund',
                  'chargeback',
                ]) +
                  (o.installments
                    ? select('installment', t('Carrier collection', 'تحصيل المندوب'), {
                        '': t('All pending settlements', 'كل التحصيلات المعلّقة'),
                        ...Object.fromEntries(
                          o.installments
                            .filter(
                              (p) =>
                                p.status === 'paid' &&
                                p.when === 'delivery' &&
                                p.method === 'cod' &&
                                !p.settlement,
                            )
                            .map((p) => [p.id, p.receipt!]),
                        ),
                      })
                    : '') +
                  field('reference', t('Unique remittance ID', 'رقم الحركة الفريد')) +
                  currency +
                  count(t('Gross minor units', 'الإجمالي بالوحدة الصغرى'), '0', 'amount') +
                  count(t('Fee', 'الرسوم'), '0', 'fee'),
                t('Match statement', 'مطابقة كشف الحساب'),
              )
            : '') +
          (can('service')
            ? action(
                'orderNote',
                k,
                field('text', t('Internal note', 'ملاحظة داخلية')),
                t('Add a note', 'إضافة ملاحظة'),
              ) +
              all(d.rows)
                .filter((x) => x.kind === 'staffNote' && x.data.order === k)
                .map((x) => '<p>' + e(x.data.text) + '</p>')
                .join('')
            : '') +
          (can('settle') || can('ship') ? documents(c, o) : '') +
          code({
            lines: o.lines,
            route: o.route,
            total: o.total,
            currency: o.currency,
            paid: o.paid,
            refund: o.refunded,
            parcels: o.parcels,
            expires: o.expires,
            return: o.returnState,
            ...(can('ship')
              ? { delivery: recipient?.data || { address: o.address, phone: o.phone } }
              : {}),
          }) +
          (can('ship')
            ? (o.wrap === 'black'
                ? o.parcels[0].stage === 'packing' &&
                  !all(d.rows).some((x) => x.kind === 'black qc' && x.data.order === k)
                  ? action(
                      'blackQC',
                      k,
                      field('sku', t('Rescan SKU', 'رمز القطعة')) +
                        field('serial', t('Collector insert number', 'رقم بطاقة الإصدار')) +
                        tick(
                          'verified',
                          t('Serial matches the insert', 'تطابق رقم البطاقة'),
                          false,
                          true,
                        ) +
                        tick(
                          'padded',
                          t('Bag fitted and brim clear', 'الكيس في مكانه والحافة حرة'),
                          false,
                          true,
                        ) +
                        tick(
                          'magnets',
                          t('Magnets enclosed and clear of tag', 'المغناطيس محمي وبعيد عن الشريحة'),
                          false,
                          true,
                        ),
                      t('Release Black box', 'اعتماد العلبة السوداء'),
                    )
                  : code(
                      all(d.rows)
                        .filter((x) => x.kind === 'black qc' && x.data.order === k)
                        .map((x) => x.data),
                    )
                : '') +
              action(
                'assign',
                k,
                count(t('Parcel index from 0', 'رقم الشحنة من صفر')) +
                  field('driver', t('Driver or carrier reference', 'السائق أو مرجع شركة التوصيل')),
                t('Assign delivery', 'إسناد التوصيل'),
              ) +
              (o.status === 'confirmed'
                ? o.parcels
                    .map((_, i) =>
                      a(
                        'cv/label/' + o.id + '/' + i,
                        t('Shipping label ', 'بوليصة التوصيل ') + (i + 1),
                        'chip',
                      ),
                    )
                    .join('')
                : '') +
              action('parcel', k, deliveryForm(c), t('Carrier event', 'حركة الناقل')) +
              action(
                'ship',
                k,
                count(t('Parcel index from 0', 'رقم الشحنة من صفر')) +
                  select('stage', t('Event', 'الحركة'), [
                    'supplier',
                    'warehouse',
                    'inbound',
                    'arrived',
                    'packing',
                    'courier',
                    'delivered',
                    'delay',
                  ]),
                t('Record scan', 'تسجيل حركة'),
              ) +
              action(
                'capture',
                k,
                field('confirm', t('Rescan order ID', 'أعد مسح رقم الطلب')) +
                  field(
                    'photo',
                    t('Label-free photo', 'صورة بدون بيانات'),
                    '',
                    'file',
                    'required accept="image/*" capture="environment"',
                  ) +
                  tick('redacted', t('All labels removed', 'الملصقات محذوفة'), false, true),
                t('Packing photo', 'صورة التغليف'),
              )
            : '') +
          (can('return')
            ? action(
                'return',
                k,
                count(t('Line index from 0', 'رقم القطعة من صفر')) +
                  tick('exchange', t('Exchange', 'تبديل')),
                t('Receive return', 'استلام مرتجع'),
              )
            : '') +
          (can('verify') && !o.installments && o.pay === 'review' && proof
            ? img('/private/' + proof.id, 'Receipt') +
              action(
                'verify',
                k,
                field('reference', t('Receipt digest', 'مرجع الإيصال'), o.receipt) +
                  tick('reject', t('Reject', 'رفض')),
                t('Verify transfer', 'اعتماد الحوالة'),
              )
            : '') +
          (can('settle') && !o.installments && o.method === 'cod'
            ? action('settle', k, count(t('Fee', 'العمولة')), t('Settle COD', 'تسوية التحصيل'))
            : '') +
          '<button data-print>' +
          t('Print slip', 'طباعة') +
          '</button>',
      )
    }
  if (tab === 'tags') {
    for (const r of all(d.rows)) {
      if (r.kind === 'passport' && r.state === 'owned' && r.until > Date.now())
        collect(r.id, r.data.order + ' · ' + r.data.sku + ' #' + r.data.card, tagForm(c, r))
      if (r.kind === 'partner' && r.data.partner)
        collect(
          r.id,
          r.data.en + ' · ' + r.data.partner,
          code(
            all(d.rows)
              .filter((x) => x.kind === 'sample' && x.data.partner === r.id)
              .map((x) => [x.data.sku, x.state]),
          ) +
            action(
              'samples',
              r.id,
              sku +
                select('task', t('Action', 'الحركة'), {
                  issue: t('Issue sample', 'تسليم عينة'),
                  return: t('Return for inspection', 'إرجاع للفحص'),
                }),
              t('Sample movement', 'حركة عيّنة'),
            ),
        )
    }
  }
  if (tab === 'queue' && can('campaign'))
    actions.push(
      action(
        'modelPhoto',
        'model',
        sku +
          field(
            'photo',
            t('Portrait', 'صورة'),
            '',
            'file',
            'accept="image/png,image/jpeg,image/webp" required',
          ) +
          field('credit', t('Public credit', 'الاسم للنشر')) +
          field('release', t('Signed release', 'مرجع الموافقة')) +
          field('location', t('Place', 'المكان')) +
          field('text', t('Fit notes', 'المقاس')) +
          tick('confirmed', t('Consent verified', 'راجعت الموافقة'), false, true),
        t('Submit model portrait', 'إحالة صورة عارض'),
      ),
    )
  if (tab === 'queue')
    for (const r of all(d.rows)) {
      if (r.kind === 'suggestion' && can('supply')) {
        collect(
          r.id,
          e(r.data.sku) + ' · ' + e(r.state),
          code(r.data) +
            (r.state === 'for purchasing review'
              ? action(
                  'procure',
                  r.id,
                  count(t('Order quantity', 'كمية الشراء'), r.data.qty) +
                    opt('supplier', t('Supplier ID', 'معرّف المورد')) +
                    tick('reject', t('Reject suggestion', 'رفض الاقتراح')),
                  t('Review proposed PO', 'مراجعة طلب الشراء'),
                )
              : ''),
        )
        continue
      }
      const k = r.id,
        op = ['PO', 'lot'].includes(r.kind)
          ? 'receive'
          : ['finder', 'custom', 'team', 'restore'].includes(r.kind)
            ? 'quote'
            : ['review', 'submission'].includes(r.kind)
              ? 'review'
              : ['campaign', 'drop', 'hunt', 'partner', 'collab', 'battle'].includes(r.kind)
                ? 'approve'
                : ['support', 'exchange'].includes(r.kind)
                  ? 'service'
                  : ''
      if (!op || !can(op === 'approve' ? 'campaign' : op)) continue
      const fields =
        select('next', t('Next state', 'الحالة التالية'), [
          'approved',
          'rejected',
          'condition',
          'intake',
          'cleaning',
          'reshaped',
          'returning',
          'quoted',
          'proof',
          'production',
          'shipped',
          'resolved',
          'ready',
          'closed',
        ]) +
        opt('response', t('Reply, sizes & ETA', 'الرد والمقاس والموعد')) +
        sku +
        count('LYD', '0', 'amount') +
        (['team', 'custom'].includes(r.kind)
          ? field(
              'photo',
              t('Private proof artwork', 'صورة العيّنة الخاصة'),
              '',
              'file',
              'accept="image/png,image/jpeg,image/webp"',
            ) + tick('rights', t('Proof authorized for buyer review', 'العينة معتمدة لمراجعة الزبون'))
          : '')
      collect(
        k,
        r.kind + ' · ' + r.state + ' · ' + named(r.data.text || r.data.sku || ''),
        (r.kind === 'PO' ? purchaseDoc(c, r.id) : '') +
          code(r.data) +
          (op === 'approve' ? '<code>' + r.link + '</code>' : '') +
          (['partner', 'hunt'].includes(r.kind)
            ? r.state === 'draft'
              ? action('venue', r.id, venueForm(c), t('Partner agreement and venue', 'الاتفاق والمكان'))
              : r.state === 'approved'
                ? img('/code/' + r.kind + '/' + r.link, 'QR', 'barcode')
                : ''
            : '') +
          (r.data.media && d.rows[r.data.media] ? img('/private/' + r.data.media, 'Review') : '') +
          (r.data.proof && d.rows[r.data.proof]
            ? img('/private/' + r.data.proof, t('Proof', 'عيّنة'))
            : '') +
          (op === 'receive'
            ? r.kind === 'PO'
              ? action(
                  'receive',
                  k,
                  qty +
                    field(
                      'location',
                      t('Receiving bin', 'موقع الاستلام'),
                      d.variants[r.data.sku].location,
                    ) +
                    field(
                      'invoice',
                      t('Supplier invoice or installment reference', 'فاتورة المورد أو مرجع الدفعة'),
                    ) +
                    currency +
                    count(t('LYD thousandths for USD 1', 'د.ل بالألف للدولار'), d.cfg.fx, 'fx') +
                    count(
                      t('Acquisition in invoice minor units', 'تكلفة الشراء بأصغر وحدة للفاتورة'),
                      '0',
                      'total',
                    ) +
                    count(t('Freight · LYD thousandths', 'النقل بالألف من الدينار'), '0', 'freight') +
                    count(t('Customs · LYD thousandths', 'الجمارك بالألف من الدينار'), '0', 'customs') +
                    count(
                      t('Handling · LYD thousandths', 'المناولة بالألف من الدينار'),
                      '0',
                      'handling',
                    ),
                  t('Receive PO', 'استلام شراء'),
                )
              : ''
            : action(
                op,
                k,
                fields + (r.kind === 'submission' ? submissionFields(c) : ''),
                t('Review', 'مراجعة'),
              )) +
          (r.data.request === 'address'
            ? action(
                'address',
                k,
                '<input type="hidden" name="next" value="resolved">' + opt('response', 'Reply'),
                t('Approve address', 'اعتماد العنوان'),
              )
            : ''),
      )
    }
  if ((tab === 'till' || tab === 'orders') && can('administerTill')) {
    for (const r of tickets(d)) {
      const x = r.data
      const status =
        r.state === 'void'
          ? t('Voided', 'ملغي')
          : r.state === 'open'
            ? t('Awaiting count', 'بانتظار الجرد')
            : r.state === 'balanced'
              ? t('Balanced', 'مطابق')
              : t('Check difference', 'راجع الفرق')
      const method = x.method === 'bank' ? t('Bank transfer', 'حوالة مصرفية') : t('Cash', 'كاش')
      const stamp = new Date(r.at).toLocaleString(c.ar ? 'ar-LY-u-nu-latn' : 'en-GB', {
        timeZone: 'Africa/Tripoli',
      })
      const amount = (n: number) => format(n, 'LYD', c.ar)
      collect(
        r.id,
        e(['021 POS', r.id, stamp, method, x.sku, amount(+x.amount), status].join(' · ')),
        '<h3>' +
          t('021 · Store receipt', '021 · إيصال مبيعات') +
          '</h3>' +
          saleLines(r)
            .map(
              (l) =>
                '<p>' +
                e(
                  [
                    l.name[c.L],
                    l.size,
                    l.sku,
                    l.qty + ' × ' + amount(l.price),
                    amount(l.price * l.qty),
                  ].join(' · '),
                ) +
                '</p>',
            )
            .join('') +
          '<p>' +
          t('Total', 'الإجمالي') +
          ' · ' +
          e(amount(+x.amount)) +
          '</p><button data-print>' +
          t('Print receipt', 'طباعة الإيصال') +
          '</button>' +
          fold(
            t('Cost and profit', 'التكلفة والربح'),
            '<p>' +
              t('Goods', 'البضاعة') +
              ' · ' +
              amount(+x.cost) +
              '</p><p>' +
              t('Packaging', 'التغليف') +
              ' · ' +
              amount(+x.packaging) +
              '</p><p>' +
              t('Profit', 'الربح') +
              ' · ' +
              amount(r.state === 'void' ? 0 : +x.profit) +
              '</p>' +
              code({
                reference: x.reference,
                counted: x.counted,
                staff: r.owner,
                postings: all(d.posts).filter((p) => p.ref === r.id),
              }),
          ) +
          (r.state === 'open'
            ? action(
                'closeShift',
                r.id,
                count(t('Cash counted in dirhams', 'قيمة الكاش بعد الجرد بالدرهم')),
                t('Close and compare', 'إقفال ومطابقة'),
              )
            : '') +
          (r.state !== 'void'
            ? action(
                'voidSale',
                r.id,
                field('confirm', t('Re-enter the receipt ID', 'أعد إدخال رقم الإيصال')) +
                  tick(
                    'returned',
                    t(
                      'Payment was returned or never received, and goods and unused packaging are back in stock',
                      'أُعيد المبلغ أو لم يُستلم، ورجعت البضاعة والعبوة غير المستعملة للمخزون',
                    ),
                    false,
                    true,
                  ),
                t('Void and restore stock', 'إلغاء البيع وإرجاع المخزون'),
              )
            : ''),
      )
    }
  }
  if (tab === 'till') {
    if (can('administerTill') && !(journal && d.cfg.authority === 'center'))
      actions.push(
        action(
          'pos',
          id(),
          field('barcode', t('Scan a ready item', 'امسح رمز قطعة جاهزة')) +
            count(t('Cash received in LYD dirhams', 'المستلم بالدرهم الليبي')),
          t('Record cash sale', 'تسجيل بيع نقدي'),
        ),
      )
    for (const r of all(d.rows).filter((x) => x.kind === 'shift' && !x.data.lines))
      collect(
        r.id,
        r.data.sku + ' · ' + r.state,
        code(r.data) +
          '<button data-print>' +
          t('Print receipt', 'طباعة إيصال') +
          '</button>' +
          (can('settle') && r.state === 'open'
            ? action(
                'closeShift',
                r.id,
                count(t('Counted in dirhams', 'الجرد بالدرهم')),
                t('Close and compare', 'إقفال ومطابقة'),
              )
            : ''),
      )
  }
  if (tab === 'finance') {
    for (const r of all(d.rows))
      if (r.kind === 'failed delivery')
        collect(
          r.id,
          r.data.order + ' · ' + r.state,
          code(r.data) +
            (r.state === 'awaiting finance'
              ? action(
                  'returnCost',
                  r.id,
                  field('document', t('Carrier document', 'مستند الناقل')) +
                    count(t('Return expense in order minor units', 'تكلفة الإرجاع بالوحدة الصغرى')),
                  t('Reconcile return', 'تسوية الإرجاع'),
                )
              : ''),
        )
    for (const p of all(d.posts))
      if (p.debit === 'Partner receivable') {
        const match = all(d.rows).find((r) => r.kind === 'remittance' && r.data.item === p.id)
        collect(
          p.id,
          p.doc + ' · ' + p.debit + ' · ' + c.money(p.amount, p.currency),
          match
            ? code(match.data)
            : action(
                'recovery',
                p.id,
                field('reference', t('Recovery reference', 'مرجع التحصيل')),
                t('Confirm recovered commission', 'تأكيد استرداد العمولة'),
              ),
        )
      }
    for (const p of all(d.posts))
      if (
        ['Supplier payable', 'Freight payable', 'Carrier payable', 'Partner payable'].includes(
          p.credit,
        ) &&
        p.debit !== 'Partner receivable' &&
        !all(d.posts).some((v) => v.reverses === p.id)
      ) {
        const match = all(d.rows).find((r) => r.kind === 'remittance' && r.data.item === p.id)
        collect(
          p.id,
          p.doc + ' · ' + p.credit + ' · ' + c.money(p.amount, p.currency),
          code(p) +
            (match
              ? code(match.data)
              : action(
                  'remit',
                  p.id,
                  field('reference', t('Unique settlement reference', 'مرجع التسوية')) +
                    count(t('Settlement FX', 'سعر التسوية'), String(p.fx), 'fx'),
                  t('Record settlement', 'تسجيل التسوية'),
                )),
        )
      }
    actions.push(
      code(balance(d)),
      action(
        'cost',
        '',
        field('key', 'Reference / campaign', 'operations') +
          amount +
          select('account', t('Cost', 'التكلفة'), [
            'Fees',
            'Expenses',
            'Subsidy',
            'Campaign',
            'Chargeback',
            'Return expense',
          ]),
        t('Post cost', 'قيد تكلفة'),
      ),
      action('period', 'closed', field('value', 'UTC ms'), t('Close through', 'إقفال الفترة')),
    )
    for (const r of all(d.rows)) {
      if (r.kind === 'store credit') collect(r.id, r.data.order + ' · ' + r.state, code(r.data))
      if (r.kind === 'statement') collect(r.id, r.data.kind + ' · ' + e(r.data.reference), code(r.data))
      if (r.kind === 'collab' && r.state === 'rights cleared')
        collect(
          r.id,
          '021 × ' + e(r.data.en),
          code(r.data) +
            action(
              'agreement',
              r.id,
              field('contract', t('Agreement reference', 'مرجع الاتفاق')),
              t('Approve split', 'اعتماد النسبة'),
            ),
        )
    }
    for (const r of all(d.jobs))
      collect(
        r.id,
        r.kind + ' · ' + r.state + ' ' + (r.data.order || ''),
        code(r.data) +
          (r.state === 'failed'
            ? action('replay', r.id, '', t('Retry', 'إعادة'))
            : r.kind === 'refund' && r.state === 'queued'
              ? hostedPayment(d.orders[r.data.order])
                ? action(
                    'stripeRefund',
                    r.id,
                    field('reference', t('Verified Stripe payment intent', 'مرجع دفع Stripe المؤكد')),
                    t('Refund in Stripe test mode', 'استرداد تجريبي عبر Stripe'),
                  )
                : action(
                    'refund',
                    r.id,
                    tick('failed', t('Simulate failure', 'تجربة فشل')),
                    t('Settle refund', 'رد المبلغ'),
                  )
              : ''),
      )
    for (const p of all(d.posts))
      collect(
        p.id,
        p.doc + ' · ' + p.ref + ' · ' + p.debit + ' / ' + p.credit,
        code(p) + action('reverse', p.id, '', t('Reverse', 'عكس القيد')),
      )
  }
  if (tab === 'analytics') {
    const { replenishment, ...summary } = metrics
    if (can('cost')) actions.push(code(balance(d)))
    if (!can('cost')) summary.campaigns = []
    actions.push(code(summary))
    for (const r of replenishment)
      collect(
        r.sku,
        r.sku + ' · ' + r.buy,
        code(r) +
          action(
            'suggest',
            r.sku,
            count('Units', String(r.buy)),
            t('Request purchase review', 'إحالة للمشتريات'),
          ),
      )
  }
  if (tab === 'content') {
    const start = field('start', 'UTC', '', 'datetime-local')
    actions.push(
      action(
        'layout',
        'slots',
        select(
          'slot',
          t('Destination', 'الموضع'),
          Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, v[c.L]])),
        ) +
          dual +
          select('link', t('Page', 'الصفحة'), destinations) +
          select(
            'image',
            t('Image', 'الصورة'),
            d.cfg.authority === 'center'
              ? {
                  '': '—',
                  ...Object.fromEntries(
                    all(d.rows)
                      .filter(
                        (x) =>
                          x.kind === 'catalog image' &&
                          x.state === 'approved' &&
                          d.variants[x.data.sku]?.publication === 'published',
                      )
                      .map((x) => [
                        x.link,
                        x.data.sku +
                          ' · ' +
                          (d.variants[x.data.sku].media.indexOf('/catalog/' + x.link) + 1),
                      ]),
                  ),
                }
              : ['', ...mediaFiles],
          ) +
          (films.length
            ? select('film', t('Silent clip', 'فيديو بدون صوت'), ['', ...films]) +
              opt('rights', t('Rights', 'الحقوق'))
            : '') +
          (c.variants.some((v) => asset(v, 'film') || asset(v, 'mesh'))
            ? select('showcase', t('Hero video or 3D product', 'منتج الغلاف بالفيديو أو المجسّم'), [
                '',
                ...c.variants
                  .filter((v) => v.publication === 'published' && (asset(v, 'film') || asset(v, 'mesh')))
                  .map((v) => v.id),
              ])
            : '') +
          opt('sequence', t('Ordered SKUs, comma separated', 'ترتيب القطع، افصل بفاصلة إنجليزية')) +
          start +
          field('end', 'UTC end', '', 'datetime-local'),
        t('Draft page content', 'مسودة محتوى الصفحة'),
      ),
    )
    for (const item of all(d.rows).filter((x) => x.kind === 'layout')) {
      const slot = item.data.slot,
        dest = ['arrivals', 'styles', 'featured', 'poster', 'edit', 'seo'].includes(slot) ? '' : slot
      collect(
        item.id,
        slots[slot][c.L] + ' · ' + e(item.state),
        code(item.data) +
          a(dest + '?preview=' + item.id, t('Preview', 'معاينة'), 'chip') +
          (item.state === 'draft'
            ? action('schedule', item.id, '', t('Schedule', 'جدولة'))
            : item.state === 'scheduled'
              ? action('withdraw', item.id, '', t('Roll back', 'تراجع'))
              : ''),
      )
    }
    actions.push(
      action(
        'publish',
        'hero',
        dual +
          select('link', t('Link', 'رابط'), [
            'shop',
            'new',
            'discover',
            'collections',
            'ready',
            'teams',
            'drops',
            'community',
          ]) +
          start +
          field('end', 'UTC end', '', 'datetime-local'),
        t('Schedule hero', 'جدولة الغلاف'),
      ),
      action(
        'program',
        'campaign',
        select('program', t('Type', 'النوع'), [
          'campaign',
          'hunt',
          'partner',
          'drop',
          'battle',
          'collab',
        ]) +
          dual +
          field('slug', t('Page', 'الصفحة')) +
          start +
          sku +
          select('other', 'SKU 2', Object.keys(d.variants)) +
          count('Limit', '1', 'limit') +
          count('%', '0', 'percent') +
          tick('member', t('Members', 'الأعضاء')) +
          select('minimum', t('Minimum tier for drops', 'الدرجة المطلوبة للإصدار'), {
            '0': 'Member',
            '1': 'Insider',
            '2': 'VIP',
            '3': '021 Black',
          }) +
          select(
            'earlyTier',
            t('Early access from', 'الدخول المبكر من'),
            { '4': t('Off', 'مغلق'), '0': 'Member', '1': 'Insider', '2': 'VIP', '3': '021 Black' },
            '4',
          ) +
          count(t('Early minutes', 'دقائق التبكير'), '21', 'minutes') +
          select('discipline', t('Collaboration category', 'مجال التعاون'), [
            'club',
            'player',
            'artist',
            'barber',
            'cafe',
            'apparel',
            'academy',
          ]) +
          opt('contributor', t('Collaborator ID', 'معرف المتعاون')) +
          field('rights', t('Rights reference', 'مرجع الإذن')),
        t('Create draft', 'إنشاء مسودة'),
      ),
    )
    for (const r of all(d.rows).filter((x) => x.kind === 'revision'))
      collect(
        r.id,
        r.state + ' · ' + r.data.en,
        code(r.data) + action('withdraw', r.id, '', t('Roll back', 'تراجع')),
      )
  }
  if (tab === 'config') {
    actions.push(
      action(
        'config',
        'fxDecimal',
        field(
          'value',
          t('021 exchange rate · LYD per USD', 'سعر الصرف في 021 · دينار ليبي لكل دولار'),
          +d.cfg.fx ? String(+d.cfg.fx / 1000) : '',
          'number',
          'min="0.001" max="50" step="0.001" required',
        ) +
          '<small>' +
          t(
            'Applies to new calculations. Listed prices and earlier transactions stay unchanged.',
            'يسري على الحسابات الجديدة. تبقى أسعار البيع والمعاملات السابقة ثابتة.',
          ) +
          '</small>',
        t('Update rate', 'تحديث سعر الصرف'),
      ),
    )
    const plan = d.audit['opening-021-v1']
    if (role === 'owner' && plan?.kind === 'opening proposal') {
      let total = 0,
        qty = 0
      for (const v of all(d.variants)) {
        const n = Number(plan.data[v.id] || 0)
        total += n * v.price.LYD
        qty += n
      }
      const money = (amount: number) => c.money(amount, 'LYD')
      actions.push(
        '<section><h3>' +
          t('Opening plan · estimated gross profit', 'خطة الافتتاح · تقديرات إجمالي الربح') +
          '</h3><p>' +
          qty +
          t(' units at list price · ', ' قطعة بسعر البيع الحالي · ') +
          money(total) +
          '</p><p>' +
          t(
            'Assumes all units sell. Cost limits include packaging. Estimates exclude delivery, fees, tax and overhead. No entries are posted.',
            'بافتراض بيع جميع القطع. يشمل سقف التكلفة التغليف ولا يشمل التوصيل والرسوم والضرائب والمصاريف التشغيلية. لا تُسجّل هذه التقديرات في الحسابات.',
          ) +
          '</p>' +
          (d.cfg.targetMargin ? [Number(d.cfg.targetMargin)] : [30, 40, 50])
            .map((rate) => {
              const profit = Math.round((total * rate) / 100),
                budget = total - profit
              return (
                '<p>' +
                rate +
                t('% margin · gross profit ', '٪ هامش ربح · إجمالي الربح ') +
                money(profit) +
                t(' · cost limit ', ' · سقف التكلفة ') +
                money(budget) +
                (+d.cfg.fx ? ' ≈ ' + c.money(Math.round((budget * 100) / +d.cfg.fx), 'USD') : '') +
                '</p>'
              )
            })
            .join('') +
          '</section>',
      )
    }
    actions.push(
      action(
        'config',
        'displayMode',
        select(
          'value',
          t('Storefront status', 'حالة العرض'),
          {
            normal: t('Use the approved release setting', 'حسب إعداد الإصدار المعتمد'),
            maintenance: t('Maintenance', 'صيانة'),
            coming: t('Coming soon', 'قريباً'),
          },
          d.cfg.displayMode || 'normal',
        ),
        t('Pause or restore storefront', 'إيقاف أو استئناف العرض'),
      ),
      action(
        'config',
        'searchIndex',
        select(
          'value',
          t('Search after launch', 'الفهرسة بعد الإطلاق'),
          {
            off: t('Private', 'خاص'),
            on: t('Public catalog pages only', 'صفحات المتجر العامة فقط'),
          },
          d.cfg.searchIndex || 'off',
        ),
        t('Search engine visibility', 'الظهور في محركات البحث'),
      ),
      action(
        'packSpec',
        '',
        select('key', t('Packaging', 'التغليف'), ['single', 'double', 'triple', 'gift', 'black']) +
          field('supplier', t('Supplier', 'المورّد')) +
          field('material', t('Material', 'الخامة')) +
          field('reference', t('Specification reference', 'مرجع المواصفة')) +
          field('length', t('Length mm', 'الطول ملم'), '', 'number') +
          field('width', t('Width mm', 'العرض ملم'), '', 'number') +
          field('height', t('Height mm', 'الارتفاع ملم'), '', 'number') +
          amount,
        t('Packaging specification and quote', 'مواصفة التغليف وعرض السعر'),
      ),
    )
    for (const r of all(d.rows).filter((x) => x.kind === 'packSpec'))
      collect(r.id, r.data.type + ' · ' + r.state + ' · ' + r.data.mm, code(r.data))
    if (d.cfg.authority === 'center')
      actions.push(
        '<p>' +
          t(
            'Cash and manual bank transfers only. Online processors remain disabled.',
            'الكاش والحوالات المصرفية اليدوية فقط. الدفع الإلكتروني موقوف.',
          ) +
          '</p>',
        action(
          'paymentChannels',
          'methods',
          select(
            'value',
            t('Checkout methods', 'طرق الدفع عند الطلب'),
            {
              cod: t('Cash only', 'كاش فقط'),
              'cod,bank': t('Cash and bank transfer by request', 'كاش وحوالة مصرفية عند الطلب'),
            },
            d.cfg.methods,
          ),
          t('Configure cash and bank transfers', 'إعداد الكاش والحوالات المصرفية'),
        ),
      )
    actions.push(
      action(
        'bank',
        '',
        field('bank', t('Bank', 'المصرف'), d.cfg.bankName) +
          field('holder', t('Account holder', 'اسم صاحب الحساب'), d.cfg.bankHolder) +
          field('account', t('Account or IBAN', 'رقم الحساب أو الآيبان'), d.cfg.bankAccount) +
          (d.cfg.authority === 'center'
            ? tick(
                'pending',
                t(
                  'Also supply these details to open transfers still awaiting instructions',
                  'إظهار البيانات أيضًا للطلبات المفتوحة التي تنتظر تعليمات التحويل',
                ),
              )
            : ''),

        t('Bank transfer details', 'بيانات التحويل المصرفي'),
      ),
    )
    for (const [k, label, values] of [
      ['fullPayment', t('Full prepayment', 'الدفع بالكامل'), ['on', 'off']],
      ['splitPayment', t('Split payments', 'تقسيم الدفعات'), ['on', 'off']],
      ['deliveryCash', t('Cash on delivery', 'الدفع عند الاستلام'), ['on', 'off']],
      [
        'bankChecks',
        t('Bank receipt verification · staff required', 'اعتماد الحوالة من موظف أو اثنين'),
        ['single', 'dual'],
      ],
      [
        'depositChecks',
        t('Initial collection · staff required', 'اعتماد الدفعة الأولى من موظف أو اثنين'),
        ['single', 'dual'],
      ],
      ['balanceWindow', t('Open balance payment at', 'فتح سداد الباقي عند'), ['arrival', 'packing']],
      ['shippingTiming', t('Split payment shipping fee', 'تحصيل شحن الدفع المقسّم'), ['delivery', 'now']],
      ['cashMode', t('Cash deposit collection', 'استلام العربون النقدي'), ['off', 'point', 'courier']],
      ['cashInstructions', t('Collection locations and instructions', 'مواقع وتعليمات التحصيل'), []],
      [
        'cashCities',
        t('Cash cities · comma separated, blank for all', 'مدن الكاش بفاصلة إنجليزية، فارغ للكل'),
        [],
      ],
      [
        'cashCarriers',
        t('Cash carriers · comma separated, blank for all', 'شركات التحصيل بفاصلة إنجليزية، فارغ للكل'),
        [],
      ],
      ['firstMethods', t('First methods', 'وسائل الدفعة الأولى'), []],
      ['balanceMethods', t('Balance methods', 'وسائل دفع الباقي'), []],
      ['paymentExpiry', t('Payment expiry in seconds', 'مهلة الدفع بالثواني'), []],
      ...['Community', 'Drops', 'Voting', 'Partners', 'Wardrobe', 'Custom', 'Gifts', 'Finder'].map(
        (x) => ['show' + x, t('Visibility', 'ظهور') + ' · ' + x, ['on', 'off']] as const,
      ),
    ] as const) {
      const val = d.cfg[k] ?? (k.endsWith('Methods') ? d.cfg.methods : values[0] || '')
      collect(
        k,
        label + ' · ' + val,
        action(
          'config',
          k,
          values.length
            ? select('value', label, [...values], val)
            : field('value', label, val, 'text', k.startsWith('cash') ? 'maxlength="500"' : 'required'),
          t('Update', 'تعديل'),
        ),
      )
    }
    actions.push(
      '<p>' +
        t(
          'Deposits require a verified receipt. Set cash collection instructions before enabling collection.',
          'تأكيد العربون مشروط بالتحقق من الاستلام. اكتب تعليمات استلام الكاش قبل التفعيل.',
        ) +
        '</p>',
    )
    for (const k of [
      'days',
      'start',
      'freeShipTier',
      'perkMargin',
      'valuation',
      'hold',
      'deposit',
      'methods',
      'wrap',
      'expiry',
      'returns',
      'tax',
      'tiers',
      'percent',
      'coupon',
      'standard',
      'gift',
      'black',
      'cost_black',
      'cost_gift',
      'cost_standard',
      'blackMargin',
      'launch',
      'production',
      'trained',
    ])
      collect(
        k,
        k + ' · ' + (k === 'deposit' && !Number(d.cfg[k]) ? '50' : d.cfg[k] || '—'),
        action(
          'config',
          k,
          field('value', k, k === 'deposit' && !Number(d.cfg[k]) ? '50' : d.cfg[k]),
          t('Update', 'تعديل'),
        ),
      )
    actions.push(
      action(
        'route',
        '',
        field('key', t('City', 'المدينة')) +
          field('ar', 'العربية') +
          field('carrier', t('Carrier', 'الناقل')) +
          field('country', t('ISO country', 'رمز الدولة'), 'LY', 'text', 'pattern="[A-Z]{2}"') +
          opt('exclude', t('Excluded SKUs, comma separated', 'القطع الممنوعة بفاصلة إنجليزية')) +
          opt('expense', t('Cost per shipment, minor units', 'تكلفة الشحنة بالوحدة الصغرى')) +
          currency +
          (d.cfg.libyaRate
            ? count(
                t('Libya · fixed rate in dirhams', 'ليبيا · التعرفة الثابتة بالدرهم'),
                d.cfg.libyaRate,
              )
            : amount) +
          count(t('Days', 'أيام'), '2', 'days') +
          tick('active', t('Active', 'تفعيل')) +
          tick('cod', 'COD'),
        t('Create or revise route', 'إضافة أو تعديل منطقة'),
      ),
    )
    if (d.cfg.authority === 'center') {
      const label = t('Libya shipping rate in dirhams', 'تعرفة التوصيل داخل ليبيا بالدرهم')
      collect(
        'libyaRate',
        label + ' · ' + d.cfg.libyaRate,
        action(
          'config',
          'libyaRate',
          count(label, d.cfg.libyaRate, 'value'),
          t('Update all Libya routes for new orders', 'تعديل تعرفة كل مناطق ليبيا للطلبات الجديدة'),
        ),
      )
    }
    for (const r of all(d.routes))
      collect(
        r.city,
        r.city + ' · ' + r.ar + ' · ' + r.carrier,
        code(r) +
          action(
            'route',
            r.city,
            field('ar', t('Arabic city name', 'المدينة بالعربية'), r.ar) +
              field('carrier', t('Carrier', 'شركة التوصيل'), r.carrier) +
              opt('country', t('Country code', 'رمز الدولة'), r.country || '') +
              opt('exclude', t('Excluded SKUs', 'رموز القطع المستثناة'), r.exclude?.join(',') || '') +
              opt(
                'expense',
                t('Expense in minor units', 'تكلفة الشحنة بالوحدة الصغرى'),
                String(r.expense ?? ''),
              ) +
              select('currency', t('Currency', 'العملة'), ['LYD', 'USD'], r.currency) +
              (r.currency === 'LYD' && d.cfg.libyaRate
                ? '<small>' + t('Libya uses the shared rate.', 'تُطبّق تعرفة ليبيا الموحّدة.') + '</small>'
                : count(t('Delivery fee in minor units', 'التعرفة بالوحدة الصغرى'), String(r.rate))) +
              count(t('Days', 'الأيام'), String(r.days), 'days') +
              tick('active', t('Active', 'تفعيل'), r.active) +
              tick('cod', t('Cash collection', 'تحصيل الكاش'), r.cod),
            t('Edit delivery area', 'تعديل منطقة التوصيل'),
          ),
      )
  }
  if (tab === 'history')
    for (const r of all(d.audit))
      collect(r.id, r.owner + ' · ' + r.kind + ' · ' + r.data.reason, code(r))
  if (tab === 'people')
    for (const [k, p] of Object.entries(d.profiles))
      if (p.member || p.cm)
        collect(
          k,
          hash(k).slice(0, 10),
          code({
            member: p.member,
            name: p.name,
            phone: p.phone,
            language: p.language,
            currency: p.currency,
            cm: p.cm,
            feedback: p.feedback,
            consent: p.consent,
            ledger: all(d.rows)
              .filter((r) => r.owner === k && r.kind === 'points')
              .map((r) => r.data),
          }),
        )
  if (tab === 'partner')
    for (const r of all(d.rows).filter((x) => x.owner === staff && x.kind === 'partner'))
      collect(
        r.id,
        r.state,
        e(r.link) +
          (r.state === 'approved' ? img('/code/partner/' + r.link, 'QR', 'barcode') : '') +
          code(
            all(d.rows)
              .filter((x) => x.kind === 'attribution' && x.data.source === r.id)
              .map((x) => ({
                amount: x.data.amount,
                currency: x.data.currency,
                state: x.state,
                settled: all(d.rows).some((y) => y.kind === 'remittance' && y.data.item === x.data.post),
              })),
          ),
      )
  const term = (q.filter || '').trim().toLowerCase()
  const exact = items.filter((r) => r.id.toLowerCase() === term)
  items = term && exact.length ? exact : items.filter((r) => r.title.toLowerCase().includes(term))
  const at = Math.max(0, +q.at || 0)
  return { title, tab, tabs, at, actions, total: items.length, items: items.slice(at, at + 12) }
}

export function office(c: Ctx) {
  const { d, q, staff, role, form, t, a } = c
  const can = (op: string) => allow(role, op)
  const opt = (name: string, label: string, val = '') => field(name, label, val, 'text', '')
  const { title, tab, tabs, at, actions, total, items } = officeView(c)
  const params = (at: number) =>
    'cv?' + new URLSearchParams({ tab, filter: q.filter || '', at: String(at) })
  return shell(
    c,
    title,
    `<div data-office><div class="between"><b>${e(staff)} · ${e(role)}</b>${d.cfg.authority === 'center' ? a('shop', t('Preview the shop', 'معاينة المتجر'), 'chip') : ''}${form('exit', '', {}, t('Sign out', 'خروج'), 'chip')}</div>
<div class="row">${Object.entries(tabs)
      .map(([k, v]) => a('cv?tab=' + k, v, k === tab ? 'chip active' : 'chip'))
      .join('')}</div>
<form class="row"><input type="hidden" name="tab" value="${e(tab)}">${opt('filter', t('Search or scan', 'بحث أو مسح'), q.filter)}<button>${t('Filter', 'تصفية')}</button><button type="button" id="save">${t('Save view', 'حفظ العرض')}</button><a id="view"></a></form>
${actions.join('')}<div id="results">${items
      .map((r) => fold(r.title, r.body))
      .join(
        '',
      )}</div><div class="row">${at ? a(params(at - 12), t('Previous', 'السابق')) : ''} ${at + 12 < total ? a(params(at + 12), t('Next', 'التالي')) : ''}${can('export') ? '<button id="export">' + t('Export visible summaries', 'تصدير الملخصات') + '</button>' : ''}</div></div>`,
  )
}
