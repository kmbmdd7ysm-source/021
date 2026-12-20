import { calendar } from '../brand/campaigns.mjs'
import fs from 'node:fs'
fs.writeFileSync(
  'src/campaign-data.ts',
  '// Generated from brand/campaigns.mjs\nexport const launches:Record<string,string[]>=' +
    JSON.stringify(Object.fromEntries(calendar.map(([, id, ...x]) => [id, x])), null, 2),
)
