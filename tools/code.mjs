import fs from 'node:fs'
import { TOTP } from 'otpauth'
console.log(new TOTP({ secret: fs.readFileSync('runtime/021/otp', 'utf8') }).generate())
