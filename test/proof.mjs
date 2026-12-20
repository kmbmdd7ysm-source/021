import fs from 'node:fs'
import { TOTP } from 'otpauth'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:3102'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const customer = await b.newPage()
  const staff = await b.newPage()
  for (const page of [customer, staff]) page.setDefaultTimeout(6000)
  const sample = 'Lab' + String(Date.now()).slice(-7)
  await customer.goto(base + '/ar/custom')
  await customer.fill('main [name=text]', sample)
  await customer.click('main [action$="/case"] button')
  await customer.waitForURL('**/ar/account')
  await staff.goto(base + '/en/cv')
  const otp = new TOTP({ secret: fs.readFileSync('runtime/test/otp', 'utf8') })
  // The authenticator rejects an already-used interval when this follows another staff test.
  for (let i = 0; i < 2; i++) {
    if (i) {
      await staff.waitForTimeout(31000 - (Date.now() % 30000))
      await staff.goto(base + '/en/cv')
    }
    await staff.fill('[name=otp]', otp.generate())
    await staff.click('[action$="staff"] button')
    if (await staff.locator('[data-office]').count()) break
  }
  await staff.waitForSelector('[data-office]')
  await staff.goto(base + '/en/cv?tab=queue&filter=' + sample)
  const card = staff.locator('#results>details').first()
  await card.locator('summary').first().click()
  await card.locator('details>summary').last().click()
  const form = card.locator('form').filter({ has: staff.locator('input[value=quote]') })
  await form.locator('[name=next]').selectOption('quoted')
  await form.locator('[name=amount]').fill('330')
  await form.locator('[name=response]').fill('Trial proof, 10 days')
  await form.locator('[name=reason]').fill('Test design accepted')
  await form.locator('input[type=file]').setInputFiles('public/logo.png')
  await form.locator('[name=rights]').check()
  await form.locator('button').click()
  await staff.waitForSelector('[data-office]')
  await customer.reload()
  const box = customer
    .locator('details')
    .filter({ has: customer.locator('a[href*="/quote/"]') })
    .last()
  await box.locator('summary').first().click()
  await customer.click('a[href*="/quote/"]')
  const asset = await customer.locator('main img[src^="/private/"]').getAttribute('src')
  const guest = await b.newContext()
  assert.equal((await guest.request.get(base + asset)).status(), 400)
  assert.equal((await customer.request.get(base + asset)).status(), 200)
  await customer.check('main [name=confirmed]')
  await customer.click('main [action$="/accept"] button')
  const review = customer.locator('form[action$="/approve"]')
  await customer.locator('details').filter({ has: review }).last().locator('summary').first().click()
  await review.locator('[name=confirmed]').check()
  await review.locator('button').click()
  assert.equal(await customer.locator('[action$="/payquote"]').count(), 1)
  console.log(
    'PASS · Arabic customization → English staff file and quote → unrelated profile denied → buyer-only preview → separate revision approval → sandbox payment offered',
  )
} finally {
  await b.close()
}
