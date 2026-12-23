import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { WebSocket, WebSocketServer, type RawData } from 'ws'
import {
  bookLimits,
  frameProtocol,
  parseClientCommand,
  type ServerMessage,
  type SessionMode,
  type Vitals,
} from '../shared/protocol.ts'
import { breatheResult, chooseStyle, createBook, summarizeReading } from './book.ts'
import { PresageSession } from './presage.ts'

const port = Number(process.env.PORT ?? 8787)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)
const maxSamples = 2_000

type ActiveSession = {
  socket: WebSocket
  mode: SessionMode
  shareVitals: boolean
  seen: string[]
  /** Each sample is stamped with ms since the session started. */
  samples: (Vitals & { at: number })[]
  startedAt: number
  presage: PresageSession | null
  pendingFrame: Promise<void | boolean> | null
  listenTimer: NodeJS.Timeout | null
  finished: boolean
  disconnected: boolean
  terminalError: string | null
  cleanup: Promise<void> | null
}

let activeSession: ActiveSession | null = null

const server = createServer((request, response) => {
  void handleHttpRequest(request, response)
})
const webSockets = new WebSocketServer({
  noServer: true,
  maxPayload: frameProtocol.maxBytes,
})

server.on('upgrade', (request, socket, head) => {
  let pathname: string
  try {
    pathname = new URL(
      request.url ?? '/',
      `http://${request.headers.host ?? 'localhost'}`,
    ).pathname
  } catch {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n')
    socket.destroy()
    return
  }
  if (
    pathname !== '/ws/session' ||
    !isAllowedOrigin(request.headers.origin)
  ) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
    socket.destroy()
    return
  }

  webSockets.handleUpgrade(request, socket, head, (webSocket) => {
    webSockets.emit('connection', webSocket, request)
  })
})

webSockets.on('connection', (socket) => {
  let session: ActiveSession | null = null
  let starting = false
  let frameBusy = false
  let invalidFrameCount = 0
  let lastFrameAt = 0

  socket.on('message', (data, isBinary) => {
    if (isBinary) {
      const currentSession = session
      const presage = currentSession?.presage
      if (
        !currentSession ||
        !presage ||
        currentSession.finished ||
        frameBusy ||
        performance.now() - lastFrameAt < 25
      ) {
        return
      }

      frameBusy = true
      lastFrameAt = performance.now()
      const pendingFrame = presage
        .addJpegFrame(toBuffer(data))
        .catch((error: unknown) => {
          invalidFrameCount += 1
          sendError(socket, 'frame_rejected', 'A camera frame could not be processed.')
          console.error('[presage] Frame processing failed:', errorMessage(error))
          if (invalidFrameCount >= 3) {
            socket.close(1008, 'Invalid camera frames')
          }
        })
        .finally(() => {
          frameBusy = false
          currentSession.pendingFrame = null
        })
      currentSession.pendingFrame = pendingFrame
      return
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(data.toString())
    } catch {
      sendError(socket, 'invalid_message', 'The session message was not valid JSON.')
      return
    }
    const command = parseClientCommand(parsed)
    if (!command) {
      sendError(socket, 'invalid_message', 'The session message is not supported.')
      return
    }

    if (command.type === 'stop') {
      if (session) {
        void finishSession(session, true)
        session = null
      }
      return
    }

    if (starting || session) {
      sendError(socket, 'session_already_started', 'This connection already has a session.')
      return
    }
    if (activeSession) {
      sendError(socket, 'session_in_use', 'Another book is being made right now. Try again shortly.')
      return
    }
    const apiKey = process.env.PRESAGE_API_KEY
    if (!apiKey) {
      sendError(socket, 'presage_not_configured', 'The server is not set up yet.')
      return
    }

    starting = true
    const newSession: ActiveSession = {
      socket,
      mode: command.mode,
      shareVitals: command.shareVitals,
      seen: command.seen,
      samples: [],
      startedAt: Date.now(),
      presage: null,
      pendingFrame: null,
      listenTimer: null,
      finished: false,
      disconnected: false,
      terminalError: null,
      cleanup: null,
    }
    activeSession = newSession

    void PresageSession.start(apiKey, {
      onMetrics(vitals) {
        if (newSession.samples.length < maxSamples) {
          newSession.samples.push({ ...vitals, at: Date.now() - newSession.startedAt })
        }
        send(socket, { type: 'metrics', vitals })
      },
      onValidation(hint) {
        send(socket, { type: 'validation', hint })
      },
      onError(code, message, retryable) {
        sendError(
          socket,
          `presage_${code}`,
          retryable ? `${message} You can try again.` : message,
        )
      },
      onFatal(message) {
        newSession.terminalError = message
        sendError(socket, 'presage_terminal', message)
        if (newSession.presage) {
          void finishSession(newSession, true)
        }
      },
    })
      .then(async (presage) => {
        newSession.presage = presage
        if (
          socket.readyState !== WebSocket.OPEN ||
          newSession.disconnected ||
          newSession.finished ||
          newSession.terminalError
        ) {
          await finishSession(newSession, Boolean(newSession.terminalError))
          return
        }
        session = newSession
        newSession.listenTimer = setTimeout(
          () => void (newSession.mode === 'breathe' ? completeBreathe(newSession) : completeBook(newSession)),
          bookLimits.listenSeconds * 1000,
        )
        send(socket, { type: 'session.started', listenSeconds: bookLimits.listenSeconds })
      })
      .catch((error: unknown) => {
        console.error('[presage] Session startup failed:', errorMessage(error))
        sendError(
          socket,
          'presage_start_failed',
          `The camera reading could not start: ${errorMessage(error)}`,
        )
        if (activeSession === newSession) {
          activeSession = null
        }
      })
      .finally(() => {
        starting = false
      })
  })

  socket.on('close', () => {
    if (session) {
      void finishSession(session, false)
      session = null
    } else if (starting && activeSession?.socket === socket) {
      activeSession.disconnected = true
    }
  })
})

/** Ends the listening window, releases the camera pipeline, and sends the book. */
/** Ends a guided breathing minute: no book, just a before/after comparison. */
async function completeBreathe(session: ActiveSession) {
  if (session.finished) return
  const result = breatheResult(session.samples, bookLimits.listenSeconds)
  await finishSession(session, false)
  send(session.socket, { type: 'breathe.result', result })
  send(session.socket, { type: 'session.stopped' })
}

async function completeBook(session: ActiveSession) {
  if (session.finished) return
  send(session.socket, { type: 'book.writing' })
  const reader = session.presage?.reader
  // The reading summary is only shown back to this reader; it is never sent to OpenAI.
  const reading = session.samples.length > 0 || reader?.blinkCount() != null
    ? summarizeReading(session.samples, bookLimits.listenSeconds, {
        hrv: reader?.hrv ?? [],
        blinks: reader?.blinkCount() ?? null,
        look: reader?.look() ?? null,
      })
    : null
  const tempo = session.shareVitals && reading ? reading.tempo : 'steady'
  await finishSession(session, false)

  try {
    // Only a single mood word derived from the reading reaches the story prompt.
    const style = chooseStyle(tempo, session.shareVitals ? reading?.look ?? null : null)
    const { book, source } = await createBook({ ...style, tempo, seen: session.seen })
    console.info(
      `[book] Served "${book.title}" from ${source} (${style.theme}, ${style.kind}, tempo ${tempo}).`,
    )
    send(session.socket, { type: 'book.ready', book, reading })
  } catch (error) {
    console.error('[book] Book creation failed:', errorMessage(error))
    sendError(session.socket, 'book_failed', 'The book could not be made. Please try again.')
  }
  send(session.socket, { type: 'session.stopped' })
}

async function handleHttpRequest(
  request: IncomingMessage,
  response: ServerResponse,
) {
  const origin = request.headers.origin
  if (origin && !isAllowedOrigin(origin)) {
    response.writeHead(403).end()
    return
  }
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Vary', 'Origin')
  }

  if (request.method === 'OPTIONS') {
    response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.writeHead(204).end()
    return
  }

  let path: string
  try {
    path = new URL(
      request.url ?? '/',
      `http://${request.headers.host ?? 'localhost'}`,
    ).pathname
  } catch {
    writeJson(response, 400, { error: 'Invalid request URL' })
    return
  }
  if (
    request.method === 'GET' &&
    (path === '/api/health' || path === '/healthz')
  ) {
    writeJson(response, 200, {
      status: 'ok',
      services: {
        presageConfigured: Boolean(process.env.PRESAGE_API_KEY),
        openAiConfigured: Boolean(process.env.OPENAI_API_KEY),
      },
    })
    return
  }

  writeJson(response, 404, { error: 'Not found' })
}

async function finishSession(session: ActiveSession, notify: boolean) {
  if (session.cleanup) {
    return session.cleanup
  }
  session.finished = true
  if (session.listenTimer) {
    clearTimeout(session.listenTimer)
    session.listenTimer = null
  }

  session.cleanup = (async () => {
    try {
      await session.pendingFrame
      await session.presage?.close()
    } catch (error) {
      console.error('[presage] Session cleanup failed:', errorMessage(error))
      sendError(
        session.socket,
        'presage_cleanup_failed',
        'The camera reading could not be shut down cleanly.',
      )
    } finally {
      if (activeSession === session) {
        activeSession = null
      }
      if (notify) {
        send(session.socket, { type: 'session.stopped' })
      }
    }
  })()
  return session.cleanup
}

function isAllowedOrigin(origin: string | undefined): origin is string {
  return origin !== undefined && allowedOrigins.has(origin)
}

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message))
  }
}

function sendError(socket: WebSocket, code: string, message: string) {
  send(socket, { type: 'error', code, message })
}

function writeJson(
  response: ServerResponse,
  statusCode: number,
  body: unknown,
) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

function toBuffer(data: RawData) {
  if (Buffer.isBuffer(data)) {
    return data
  }
  if (Array.isArray(data)) {
    return Buffer.concat(data)
  }
  return Buffer.from(data)
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown error'
}

server.listen(port, '0.0.0.0', () => {
  console.info(`Vesper backend listening on port ${port}`)
})

async function shutdown() {
  for (const client of webSockets.clients) {
    client.close(1001, 'Server shutting down')
  }
  if (activeSession) {
    await finishSession(activeSession, false)
  }
  webSockets.close()
  server.close((error) => {
    if (error) {
      console.error('Backend shutdown failed:', error.message)
      process.exitCode = 1
    }
  })
}

process.once('SIGINT', () => void shutdown())
process.once('SIGTERM', () => void shutdown())
