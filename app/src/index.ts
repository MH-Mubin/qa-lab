import { bugsEnabled } from './bugs'
import { config } from './config'
import { attachRealtime } from './realtime'
import { seed } from './seed'
import { createApp } from './server'

seed()
  .then(() => {
    const server = createApp().listen(config.port, () => console.log(`Ledger listening on :${config.port}`))
    attachRealtime(server)
    if (bugsEnabled().length) console.warn(`SEEDED FAULTS ENABLED: ${bugsEnabled().join(', ')}`)
  })
  .catch((error) => {
    console.error('Startup failed', error)
    process.exit(1)
  })
