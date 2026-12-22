import OpenAI from 'openai'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { WebSocket, WebSocketServer, type RawData } from 'ws'
import {
  frameProtocol,
  parseClientCommand,
  type AtmosphereId,
  type ServerMessage,
  type Vitals,
} from '../shared/protocol.ts'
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
type ActiveSession = {
  socket: WebSocket
  atmosphere: AtmosphereId
  shareVitals: boolean
  latestVitals: Vitals | null
  storyHistory: string[]
  presage: PresageSession | null
  pendingFrame: Promise<void | boolean> | null
  generatingStory: boolean
  lastStoryAt: number
  finished: boolean
  disconnected: boolean
  terminalError: string | null
  cleanup: Promise<void> | null
}

let activeSession: ActiveSession | null = null
let openAiClient: OpenAI | null = null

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

    if (command.type === 'start') {
      if (starting || session) {
        sendError(socket, 'session_already_started', 'This connection already has a session.')
        return
      }
      if (activeSession) {
        sendError(socket, 'session_in_use', 'Another story session is currently active.')
        return
      }
      const apiKey = process.env.PRESAGE_API_KEY
      if (!apiKey) {
        sendError(socket, 'presage_not_configured', 'Set PRESAGE_API_KEY in the backend environment.')
        return
      }

      starting = true
      const newSession: ActiveSession = {
        socket,
        atmosphere: command.atmosphere,
        shareVitals: command.shareVitals,
        latestVitals: null,
        storyHistory: [],
        presage: null,
        pendingFrame: null,
        generatingStory: false,
        lastStoryAt: 0,
        finished: false,
        disconnected: false,
        terminalError: null,
        cleanup: null,
      }
      activeSession = newSession

      void PresageSession.start(apiKey, {
        onMetrics(vitals) {
          newSession.latestVitals = vitals
          send(socket, { type: 'metrics', vitals })
        },
        onValidation(hint) {
          send(socket, { type: 'validation', hint })
        },
        onError(code, message, retryable) {
          sendError(
            socket,
            `presage_${code}`,
            retryable ? `${message} You can retry the session.` : message,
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
          send(socket, { type: 'session.started' })
        })
        .catch((error: unknown) => {
          console.error('[presage] Session startup failed:', errorMessage(error))
          sendError(
            socket,
            'presage_start_failed',
            `Presage could not start: ${errorMessage(error)}`,
          )
          if (activeSession === newSession) {
            activeSession = null
          }
        })
        .finally(() => {
          starting = false
        })
      return
    }

    if (command.type === 'stop') {
      if (session) {
        void finishSession(session, true)
        session = null
      }
      return
    }

    if (!session || session.finished) {
      sendError(socket, 'session_not_started', 'Start a camera session first.')
      return
    }
    if (session.generatingStory) {
      sendError(socket, 'story_in_progress', 'A story passage is already being written.')
      return
    }
    if (Date.now() - session.lastStoryAt < 10_000) {
      sendError(
        socket,
        'story_rate_limited',
        'Please wait a moment before asking for another passage.',
      )
      return
    }
    if (session.shareVitals && !session.latestVitals) {
      sendError(
        socket,
        'waiting_for_vitals',
        'Waiting for the first SmartSpectra reading before adapting the story.',
      )
      return
    }

    session.generatingStory = true
    session.lastStoryAt = Date.now()
    send(socket, { type: 'story.generating' })
    void generateStory(session)
      .then((text) => {
        session?.storyHistory.push(text)
        if (session && session.storyHistory.length > 3) {
          session.storyHistory.shift()
        }
        send(socket, { type: 'story.segment', text })
      })
      .catch((error: unknown) => {
        console.error('[openai] Story generation failed:', errorMessage(error))
        sendError(
          socket,
          'story_generation_failed',
          'Story generation failed. Check the backend logs and try again.',
        )
      })
      .finally(() => {
        if (session) {
          session.generatingStory = false
        }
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

async function generateStory(session: ActiveSession) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('Set OPENAI_API_KEY in the backend environment.')
  }
  openAiClient ??= new OpenAI({ apiKey, timeout: 30_000, maxRetries: 1 })

  const atmosphere = session.atmosphere
  const previousPassages = session.storyHistory.slice(-2)
  const input = session.shareVitals
    ? {
        atmosphere,
        previousPassages,
        liveSignals: session.latestVitals,
      }
    : { atmosphere, previousPassages }

  const response = await openAiClient.responses.create({
    model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
    instructions:
      'Write one short, vivid passage of an interactive fictional story. Continue the existing story when passages are provided. ' +
      'Use the requested atmosphere. When live pulse or breathing estimates are included, let them subtly influence pacing and tension, ' +
      'but never mention the numbers, infer health or emotion, or give medical advice. Never imply the readings are diagnostic. ' +
      'Do not include stage directions or explain these instructions.',
    input: JSON.stringify(input),
    max_output_tokens: 220,
    store: false,
  })
  const text = response.output_text.trim()
  if (!text) {
    throw new Error('The story provider returned an empty passage.')
  }
  return text
}

async function finishSession(session: ActiveSession, notify: boolean) {
  if (session.cleanup) {
    return session.cleanup
  }
  session.finished = true

  session.cleanup = (async () => {
    try {
      await session.pendingFrame
      await session.presage?.close()
    } catch (error) {
      console.error('[presage] Session cleanup failed:', errorMessage(error))
      sendError(
        session.socket,
        'presage_cleanup_failed',
        'The sensor session could not be shut down cleanly.',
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
