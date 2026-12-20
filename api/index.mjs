// Vercel uses Node 24 and the emitted JS. No local DB, writes, timers or listen().
import app from '../dist/src/server.js'
export default app
