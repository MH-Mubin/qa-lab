import { config } from './config'
import { seed } from './seed'
import { createApp } from './server'

seed()
  .then(() => {
    createApp().listen(config.port, () => console.log(`Ledger listening on :${config.port}`))
  })
  .catch((error) => {
    console.error('Startup failed', error)
    process.exit(1)
  })
