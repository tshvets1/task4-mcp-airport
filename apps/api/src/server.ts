import { buildApp } from "./app"

const port = process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : 3000

const host = process.env.HOST ?? "0.0.0.0"

async function start() {
  const app = buildApp()

  try {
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
