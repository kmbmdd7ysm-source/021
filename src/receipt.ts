import sharp from 'sharp'
import { check } from './model.ts'

// Only a normalized raster enters private storage. A browser never receives the uploaded PDF.
export async function receiptPage(data: string) {
  const prefix = 'data:application/pdf;base64,'
  check(data.length < 4000000 && data.startsWith(prefix))
  const raw = Buffer.from(data.slice(prefix.length), 'base64')
  check(
    raw.length <= 2800000 &&
      raw.toString('base64') === data.slice(prefix.length) &&
      /^%PDF-\d\.\d/.test(raw.toString('ascii', 0, 8)) &&
      /%%EOF\s*$/.test(raw.subarray(-64).toString('latin1')),
  )
  const { PDFiumLibrary } = await import('@hyzyla/pdfium/inline')
  const library = await PDFiumLibrary.init({ disableBase64Warning: true })
  try {
    const doc = await library.loadDocument(raw)
    try {
      check(doc.getPageCount() === 1, 'Submit a one-page receipt / أرفق إيصالاً من صفحة واحدة')
      const page = doc.getPage(0)
      const { originalWidth: w, originalHeight: h } = page.getOriginalSize()
      check(w >= 36 && h >= 36 && w <= 3000 && h <= 3000 && page.getObjectCount() <= 10000)
      const {
        width,
        height,
        data: pixels,
      } = await page.render({
        colorSpace: 'RGBA',
        transparent: false,
        scale: Math.min(3, 1800 / Math.max(w, h)),
      })
      const image = await sharp(pixels, { raw: { width, height, channels: 4 } })
        .webp({ quality: 90 })
        .toBuffer()
      check(image.length <= 2500000)
      return image.toString('base64')
    } finally {
      doc.destroy()
    }
  } finally {
    library.destroy()
  }
}
