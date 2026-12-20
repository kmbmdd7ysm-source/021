import lighthouse from 'lighthouse'
import { launch } from 'chrome-launcher'
import fs from 'node:fs'
const chrome = await launch({
  chromePath: '/usr/bin/chromium',
  chromeFlags: ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
})
const results = []
try {
  for (const path of ['en/', 'ar/', 'en/shop', 'ar/product/C1-56']) {
    const result = await lighthouse((process.env.BASE || 'http://127.0.0.1:3102') + '/' + path, {
      port: chrome.port,
      output: 'json',
      onlyCategories: ['performance'],
      logLevel: 'error',
    })
    const { lhr } = result
    const record = {
      path,
      version: lhr.lighthouseVersion,
      form: lhr.configSettings.formFactor,
      throttle: lhr.configSettings.throttling,
      score: lhr.categories.performance.score * 100,
      metrics: Object.fromEntries(
        [
          'largest-contentful-paint',
          'cumulative-layout-shift',
          'total-blocking-time',
          'speed-index',
          'first-contentful-paint',
        ].map((k) => [k, lhr.audits[k].numericValue]),
      ),
    }
    results.push(record)
    console.log(path, record.score)
    fs.writeFileSync('evidence/lighthouse.json', JSON.stringify(results, null, 2))
  }
} finally {
  await chrome.kill()
}
