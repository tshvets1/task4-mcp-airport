import 'dotenv/config'
import { buildApp } from "./app"
import { ensureResources } from "./lib/ensureResources"
import * as shared from "@airport/shared"

const appConfig = (shared as any).appConfig

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : appConfig.apiPort

const host = process.env.HOST ?? appConfig.host

async function start() {
  const app = buildApp()

  try {
    // Ensure DB resources (runways/gates) exist based on config
    await ensureResources()

    await app.listen({
      port,
      host,
    })

    console.log(`API running on port ${port}`)
  } catch (error) {
    app.log.error(error)

    process.exit(1)
  }
}

start()
