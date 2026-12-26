import { test } from 'node:test'
import assert from 'node:assert/strict'
import { id, seed } from '../src/model.ts'
import { context, emailLink } from '../src/ui.ts'
import { stories } from '../src/stories.ts'
import { supportEmail } from '../src/support-email.ts'

test('Only the public Center contact is linked in each locale. Bank and test fields stay private', () => {
  const d = seed()
  const visitor = id()
  d.cfg.supportEmail = 'support+caps@example.org'
  assert.equal(supportEmail(d), '')
  Object.assign(d.cfg, { authority: 'center', bankAccount: 'private-test-account' })
  for (const lang of ['ar', 'en'])
    for (const page of ['contact', 'support', 'returns']) {
      const c = context(d, visitor, lang, page, {}, '')
      const html = stories(c, '')!
      assert.match(html, /href="mailto:support\+caps@example.org"/)
      assert.doesNotMatch(html, /private-test-account/)
      d.cfg.supportEmail = 'updated@example.org'
      assert.match(emailLink(c), /mailto:updated@example.org/)
      d.cfg.supportEmail = 'support+caps@example.org'
    }
  for (const addr of [
    '',
    'setup@021.invalid',
    'hello@example.org?bcc=other@example.org',
    'a@example.org\nbcc:test',
    'a"@domain.com',
    'a'.repeat(180) + '@example.org',
  ]) {
    d.cfg.supportEmail = addr
    assert.equal(emailLink(context(d, visitor, 'ar', 'contact', {}, '')), '')
  }
})
