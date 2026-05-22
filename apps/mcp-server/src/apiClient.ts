import axios from "axios"
import * as shared from "@airport/shared"

const API_BASE = process.env.API_BASE_URL ?? (shared as any).appConfig.apiBaseUrl

const USE_DIRECT =
  process.env.API_DIRECT === "true" ||
  API_BASE === "local" ||
  API_BASE === "inproc" ||
  API_BASE === "in-process"

export async function callApi(path: string, method: string = "GET", body?: any) {
  if (USE_DIRECT) {
    const { callLocalApi } = await import("./localApiClient.js")
    return callLocalApi(path, method, body)
  }

  const url = path.startsWith("/") ? `${API_BASE}${path}` : `${API_BASE}/${path}`

  const config: any = {
    url,
    method,
    timeout: 15000,
  }

  // Only include a JSON body and header when a body is provided. For
  // non-GET requests with no provided body, send an explicit empty JSON
  // object to avoid axios defaulting to urlencoded content-type.
  if (typeof body !== "undefined") {
    config.data = body
    config.headers = { "content-type": "application/json" }
  } else if (method.toUpperCase() !== "GET") {
    config.data = {}
    config.headers = { "content-type": "application/json" }
  }

  const res = await axios(config)

  return res.data
}
