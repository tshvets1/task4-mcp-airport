import { randomUUID } from 'node:crypto'
import express, { Request, Response } from 'express'
import cors from 'cors'
import { createMcpExpressApp } from '@modelcontextprotocol/express'
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node'
import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { callApi } from './apiClient.js'
import * as shared from '@airport/shared'

const appConfig = (shared as any).appConfig

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : appConfig.mcpPort
const host = process.env.HOST ?? appConfig.host

// Determine API base and whether we should use direct (in-process) mode
const API_BASE = process.env.API_BASE_URL ?? appConfig.apiBaseUrl
const USE_DIRECT =
  process.env.API_DIRECT === 'true' ||
  API_BASE === 'local' ||
  API_BASE === 'inproc' ||
  API_BASE === 'in-process'

// Use the express helper from the MCP SDK which enables safe defaults
const app = createMcpExpressApp({ host })

// Body parsing and simple CORS for demo purposes
app.use(express.json())
app.use(
  cors({
    exposedHeaders: ['WWW-Authenticate', 'Mcp-Session-Id', 'Last-Event-Id', 'Mcp-Protocol-Version'],
    origin: '*',
  })
)

const submitFlightSchema = z.object({
  flightNumber: z.string(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  operationType: z.enum(['DEPARTURE', 'ARRIVAL']),
  requiredRunwayLength: z.number(),
  operationDurationMinutes: z.number(),
  dependencies: z.array(z.string()).optional(),
})

const getServer = () => {
  const server = new McpServer({ name: 'aiport-mcp-server', version: '1.0.0' })

  server.registerTool(
    'submit_flight',
    {
      title: 'Submit Flight',
      description: 'Submit a flight to the airport API',
      inputSchema: submitFlightSchema,
    },
    async (args) => {
      try {
        const result = await callApi('/flights', 'POST', args)

        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result as any,
        }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'generate_schedule',
    { description: 'Generate schedule' },
    async () => {
      try {
        const result = await callApi('/schedule/generate', 'POST')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'get_airport_status',
    { description: 'Get airport status' },
    async () => {
      try {
        const result = await callApi('/airport/status', 'GET')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'cancel_flight',
    {
      description: 'Cancel a flight (accepts flight id or flightNumber)',
      inputSchema: z.object({ id: z.string().optional(), flightNumber: z.string().optional() }).refine((d) => !!d.id || !!d.flightNumber, { message: 'Either id or flightNumber is required' }),
    },
    async (args: { id?: string; flightNumber?: string }) => {
      const identifier = args.id ?? args.flightNumber

      try {
        const result = await callApi(`/flights/${encodeURIComponent(identifier as string)}/cancel`, 'POST')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'reset_airport',
    { description: 'Reset airport to empty state' },
    async () => {
      try {
        const result = await callApi('/airport/reset', 'POST')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  // Read-only inspection tools/resources exposed for AI clients
  server.registerTool(
    'get_flights',
    { title: 'Get Flights', description: 'Retrieve current flight queue and statuses' },
    async () => {
      try {
        const result = await callApi('/flights', 'GET')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'get_runways',
    { title: 'Get Runways', description: 'Retrieve runway availability and usage information' },
    async () => {
      try {
        const result = await callApi('/runways', 'GET')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'get_schedule',
    { title: 'Get Schedule', description: 'Retrieve the latest schedule assignments and timeline' },
    async () => {
      try {
        const result = await callApi('/schedule', 'GET')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  server.registerTool(
    'bottleneck_analysis',
    { title: 'Bottleneck Analysis', description: 'Run bottleneck analysis over scheduled flights only (ignores queued, unscheduled, and cancelled flights)' },
    async () => {
      try {
        const result = await callApi('/analysis/bottlenecks', 'POST')

        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result as any }
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: String(error instanceof Error ? error.message : error) }] }
      }
    }
  )

  // If MCP server supports resources, try to register read-only resources as well
  if (typeof (server as any).registerResource === 'function') {
    try {
      ;(server as any).registerResource(
        'flights_queue',
        'mcp://flights_queue',
        { title: 'Flights Queue', description: 'Current flights queue (read-only)', mimeType: 'application/json' },
        async (uri: any) => {
          console.log('MCP resource read requested: flights_queue, uri=', String(uri && uri.href))
          try {
            const data = await callApi('/flights', 'GET')
            console.log('MCP resource read success: flights_queue, uri=', String(uri && uri.href))
            return { contents: [{ uri: uri.href, text: JSON.stringify(data) }] }
          } catch (err) {
            console.error('MCP resource read error: flights_queue, uri=', String(uri && uri.href), err)
            throw err
          }
        },
      )
      console.log('MCP resource registered: flights_queue -> mcp://flights_queue')

      ;(server as any).registerResource(
        'runways',
        'mcp://runways',
        { title: 'Runways', description: 'Runway availability and usage', mimeType: 'application/json' },
        async (uri: any) => {
          console.log('MCP resource read requested: runways, uri=', String(uri && uri.href))
          try {
            const data = await callApi('/runways', 'GET')
            console.log('MCP resource read success: runways, uri=', String(uri && uri.href))
            return { contents: [{ uri: uri.href, text: JSON.stringify(data) }] }
          } catch (err) {
            console.error('MCP resource read error: runways, uri=', String(uri && uri.href), err)
            throw err
          }
        },
      )
      console.log('MCP resource registered: runways -> mcp://runways')

      ;(server as any).registerResource(
        'schedule',
        'mcp://schedule',
        { title: 'Schedule', description: 'Chronological timeline of scheduled operations', mimeType: 'application/json' },
        async (uri: any) => {
          console.log('MCP resource read requested: schedule, uri=', String(uri && uri.href))
          try {
            const data = await callApi('/schedule', 'GET')
            console.log('MCP resource read success: schedule, uri=', String(uri && uri.href))
            return { contents: [{ uri: uri.href, text: JSON.stringify(data) }] }
          } catch (err) {
            console.error('MCP resource read error: schedule, uri=', String(uri && uri.href), err)
            throw err
          }
        },
      )
      console.log('MCP resource registered: schedule -> mcp://schedule')
    } catch (err) {
      // Non-fatal: continue even if resource registration fails
      console.warn('MCP resource registration failed:', err)
    }
  }

  return server
}

// Create a singleton MCP server + single transport and connect once.
// Do not override the transport's session ID generation here — allow the
// transport to use client-provided `Mcp-Session-Id` values so inspector
// and other clients can manage sessions consistently.
const serverSingleton = getServer()
const transportSingleton = new NodeStreamableHTTPServerTransport()

;(async () => {
  try {
    if (USE_DIRECT) {
      try {
        // Try a few possible import locations for ensureResources so this works
        // in dev (TSX) and built (dist) scenarios.
        const candidates = [
          '../../api/dist/lib/ensureResources.js',
          '../../api/dist/lib/ensureResources.cjs',
          '../../api/src/lib/ensureResources.ts',
          '../../api/src/lib/ensureResources.js',
          '../../api/src/lib/ensureResources',
        ]

        let loaded: any = null
        for (const p of candidates) {
          try {
            // eslint-disable-next-line no-await-in-loop
            loaded = await import(p)
            if (loaded) break
          } catch (e) {
            // ignore and try next
          }
        }

        if (loaded && typeof (loaded.ensureResources ?? loaded.default) === 'function') {
          await (loaded.ensureResources ?? loaded.default)()
          console.log('Ensured API resources (runways/gates) for direct mode')
        } else {
          // Fallback: attempt to create resources inline by accessing the API's
          // in-memory db and shared config. This ensures MCP-only runs work.
          try {
            let dbModule: any = null
            const dbCandidates = [
              '../../api/dist/lib/db.js',
              '../../api/src/lib/db.ts',
              '../../api/src/lib/db.js',
              '../../api/src/lib/db',
            ]

            for (const p of dbCandidates) {
              try {
                // eslint-disable-next-line no-await-in-loop
                dbModule = await import(p)
                if (dbModule) break
              } catch (e) {
                // ignore
              }
            }

            const db = dbModule?.default ?? dbModule?.db ?? dbModule

            const sharedMod = await import('@airport/shared')
            const { env, parsedRunwayLengths } = sharedMod as any

            const runwayCount = Number(env.RUNWAY_COUNT)
            const gateCount = Number(env.GATE_COUNT)

            const { randomUUID: rUUID } = await import('node:crypto')

            const runwayData = Array.from({ length: runwayCount }).map((_, i) => ({
              id: rUUID(),
              name: `RWY-${i + 1}`,
              lengthMeters:
                parsedRunwayLengths[i] ?? parsedRunwayLengths[parsedRunwayLengths.length - 1] ?? 3000,
              active: true,
            }))

            const gateData = Array.from({ length: gateCount }).map((_, i) => ({ id: rUUID(), name: `G${i + 1}`, active: true }))

            if (db && db.runway && typeof db.runway.deleteMany === 'function') {
              await db.runway.deleteMany({})
              if (runwayData.length > 0) await db.runway.createMany({ data: runwayData })
            }

            if (db && db.gate && typeof db.gate.deleteMany === 'function') {
              await db.gate.deleteMany({})
              if (gateData.length > 0) await db.gate.createMany({ data: gateData })
            }

            console.log('Ensured API resources (runways/gates) for direct mode (fallback)')
          } catch (err2) {
            console.warn('Fallback ensureResources failed (continuing):', err2)
          }
        }
      } catch (err) {
        console.warn('ensureResources failed in direct mode (continuing):', err)
      }
    }

    await serverSingleton.connect(transportSingleton)
    console.log('MCP server connected to singleton transport')
  } catch (error) {
    console.error('Error connecting MCP server to transport:', error)
  }
})()

// Forward POST (JSON-RPC) requests to the singleton transport
const mcpPostHandler = async (req: Request, res: Response) => {
  try {
    // console.log('MCP POST received:', {
    //   path: req.path,
    //   method: req.method,
    //   rpcMethod: (req.body && typeof req.body === 'object') ? (req.body as any).method : undefined,
    //   sessionId: req.header('Mcp-Session-Id'),
    //   headers: ['Mcp-Session-Id', 'Last-Event-Id', 'Mcp-Protocol-Version'].reduce((acc, h) => ({ ...acc, [h]: req.header(h) }), {}),
    //   query: req.query,
    //   bodySummary: typeof req.body === 'object' ? Object.keys(req.body).slice(0, 10) : String(req.body).slice(0, 200),
    //   params: (req.body && typeof req.body === 'object' && 'params' in req.body) ? (req.body as any).params : undefined,
    // })

    // If the client is initializing a session but did not provide a session id,
    // generate one and attach it to the request and response so subsequent
    // GET (SSE) and POST calls will be associated with the same session.
    try {
      const rpcMethod = req.body && typeof req.body === 'object' ? (req.body as any).method : undefined
      const params = req.body && typeof req.body === 'object' ? (req.body as any).params : undefined
      const isInitialize = (typeof rpcMethod === 'string' && rpcMethod.toLowerCase().includes('initialize')) || (params && params.protocolVersion && params.clientInfo)

      if (isInitialize && !req.header('Mcp-Session-Id')) {
        const sid = randomUUID()
        try {
          ;(req as any).headers = { ...(req as any).headers, 'mcp-session-id': sid }
        } catch (e) {
          ;(req as any).headers = (req as any).headers || {}
          ;(req as any).headers['mcp-session-id'] = sid
        }
        // Echo session id and protocol back to client so it can use them for GET (SSE)
        try {
          res.setHeader('Mcp-Session-Id', sid)
        } catch (e) {
          // ignore
        }
        try {
          const proto = params && params.protocolVersion
          if (proto) res.setHeader('Mcp-Protocol-Version', proto)
        } catch (e) {}
        console.log('Assigned Mcp-Session-Id for initialize request:', sid, 'rpcMethod=', rpcMethod)
      }
    } catch (e) {
      // ignore failures in session id assignment
    }

    await transportSingleton.handleRequest(req, res, req.body)

    // Log headers that transport may have set on the response (session id, etc.)
    // try {
    //   console.log('MCP POST response headers:', {
    //     statusCode: res.statusCode,
    //     sessionIdResp: res.getHeader && res.getHeader('Mcp-Session-Id'),
    //     lastEventIdResp: res.getHeader && res.getHeader('Last-Event-Id'),
    //     protocolVersionResp: res.getHeader && res.getHeader('Mcp-Protocol-Version'),
    //   })
    // } catch (e) {
    //   // ignore
    // }
  } catch (error) {
    console.error('Error handling MCP POST request:', error)
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null })
    }
  }
}

app.post('/mcp', mcpPostHandler)

// Forward GET (SSE) requests to the singleton transport
const mcpGetHandler = async (req: Request, res: Response) => {
  try {
    // console.log('MCP GET received:', {
    //   path: req.path,
    //   method: req.method,
    //   sessionId: req.header('Mcp-Session-Id'),
    //   headers: ['Mcp-Session-Id', 'Last-Event-Id', 'Mcp-Protocol-Version'].reduce((acc, h) => ({ ...acc, [h]: req.header(h) }), {}),
    //   query: req.query,
    // })

    await transportSingleton.handleRequest(req, res)

    // try {
    //   console.log('MCP GET response headers:', {
    //     statusCode: res.statusCode,
    //     sessionIdResp: res.getHeader && res.getHeader('Mcp-Session-Id'),
    //     lastEventIdResp: res.getHeader && res.getHeader('Last-Event-Id'),
    //     protocolVersionResp: res.getHeader && res.getHeader('Mcp-Protocol-Version'),
    //   })
    // } catch (e) {
    //   // ignore
    // }
  } catch (error) {
    console.error('Error handling MCP GET request:', error)
    if (!res.headersSent) res.status(500).send('Internal server error')
  }
}

app.get('/mcp', mcpGetHandler)

// Keep a simple health endpoint and legacy REST-forwarding endpoints for compatibility
app.get('/health', async (_req: Request, res: Response) => res.json({ status: 'ok' }))

app.post('/submit_flight', async (req: Request, res: Response) => {
  const parsed = submitFlightSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.format() })

  try {
    const result = await callApi('/flights', 'POST', parsed.data)
    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.post('/generate_schedule', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/schedule/generate', 'POST')
    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.get('/get_airport_status', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/airport/status', 'GET')
    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.post('/cancel_flight/:id', async (req: Request, res: Response) => {
  const id = req.params.id
  if (!id || typeof id !== 'string') return res.status(400).json({ success: false, error: 'Missing flight id' })

  try {
    const result = await callApi(`/flights/${encodeURIComponent(id)}/cancel`, 'POST')
    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.post('/reset_airport', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/airport/reset', 'POST')
    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

// Expose resource endpoints under /mcp/resources as a fallback for clients
app.get('/mcp/resources/flights', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/flights', 'GET')

    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.get('/mcp/resources/runways', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/runways', 'GET')

    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.get('/mcp/resources/schedule', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/schedule', 'GET')

    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

app.get('/mcp/resources/bottlenecks', async (_req: Request, res: Response) => {
  try {
    const result = await callApi('/analysis/bottlenecks', 'POST')

    return res.json(result)
  } catch (error) {
    console.error(error)
    return res.status(502).json({ success: false, error: String(error) })
  }
})

const server = app.listen(port, () => {
  console.log(`MCP server listening on ${host}:${port} -> API ${process.env.API_BASE_URL ?? appConfig.apiBaseUrl}`)
})

process.on('SIGINT', async () => {
  console.log('Shutting down MCP server...')
  server.close()
  try {
    if (typeof (transportSingleton as any).close === 'function') {
      await (transportSingleton as any).close()
    }
  } catch (error) {
    console.error('Error closing transport singleton:', error)
  }

  process.exit(0)
})
