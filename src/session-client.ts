import {
  encodeFramePacket,
  frameProtocol,
  parseServerMessage,
  type ClientCommand,
  type ServerMessage,
} from '../shared/protocol.ts'

export type BookOptions = Omit<Extract<ClientCommand, { type: 'start' }>, 'type'>

const maxFrameSide = 480
const frameIntervalMs = 1000 / 30

export function getBackendHttpUrl(path: string) {
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ?? ''
  return `${baseUrl}${path}`
}

function getWebSocketUrl() {
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '')
  const url = new URL(baseUrl || window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/ws/session'
  url.search = ''
  url.hash = ''
  return url.toString()
}

export class StorySessionClient {
  private socket: WebSocket | null = null
  private stream: MediaStream | null = null
  private video: HTMLVideoElement | null = null
  private canvas = document.createElement('canvas')
  private canvasContext: CanvasRenderingContext2D | null = null
  private frameTimer: number | null = null
  private videoFrameHandle: number | null = null
  private capturingFrame = false
  private wakeLock: WakeLockSentinel | null = null
  private onMessage: ((message: ServerMessage) => void) | null = null

  async start(
    video: HTMLVideoElement,
    options: BookOptions,
    onMessage: (message: ServerMessage) => void,
  ) {
    if (this.socket || this.stream) {
      throw new Error('A camera session is already active.')
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera access requires a supported browser on HTTPS or localhost.')
    }

    this.video = video
    this.onMessage = onMessage
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, min: 20 },
        },
      })
      video.srcObject = this.stream
      await video.play()
      // Keep the screen on while reading; a dimmed phone drops frames.
      this.wakeLock = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
      await this.connect(options, onMessage)
    } catch (error) {
      await this.stop()
      throw error
    }
  }

  /** Turns the camera off but keeps the connection open for the book. */
  stopCamera() {
    if (this.frameTimer !== null) {
      window.clearInterval(this.frameTimer)
      this.frameTimer = null
    }
    if (this.videoFrameHandle !== null && this.video && 'cancelVideoFrameCallback' in this.video) {
      this.video.cancelVideoFrameCallback(this.videoFrameHandle)
      this.videoFrameHandle = null
    }
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = null
    if (this.video) {
      this.video.srcObject = null
      this.video = null
    }
    void this.wakeLock?.release().catch(() => undefined)
    this.wakeLock = null
  }

  async stop() {
    this.stopCamera()
    const socket = this.socket
    this.socket = null
    if (socket) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'stop' }))
      }
      socket.close()
    }
    this.onMessage = null
  }

  private connect(
    options: BookOptions,
    onMessage: (message: ServerMessage) => void,
  ) {
    return new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(getWebSocketUrl())
      this.socket = socket
      socket.binaryType = 'arraybuffer'
      let started = false
      let settled = false
      const timeout = window.setTimeout(() => {
        settle(new Error('The backend did not start the camera session in time.'))
      }, 120_000)

      const settle = (error?: Error) => {
        if (settled) return
        settled = true
        window.clearTimeout(timeout)
        if (error) reject(error)
        else resolve()
      }

      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'start', ...options }))
      }
      socket.onmessage = (event: MessageEvent<unknown>) => {
        if (typeof event.data !== 'string') {
          return
        }
        let rawMessage: unknown
        try {
          rawMessage = JSON.parse(event.data)
        } catch {
          onMessage({
            type: 'error',
            code: 'invalid_server_message',
            message: 'The backend returned an invalid message.',
          })
          return
        }
        const message = parseServerMessage(rawMessage)
        if (!message) {
          onMessage({
            type: 'error',
            code: 'invalid_server_message',
            message: 'The backend returned an unsupported message.',
          })
          return
        }
        onMessage(message)
        if (message.type === 'session.started' && !started) {
          started = true
          this.scheduleFrames()
          settle()
        } else if (message.type === 'error' && !started) {
          settle(new Error(message.message))
        }
      }
      socket.onerror = () => {
        settle(new Error('Could not connect to the Vesper backend.'))
      }
      socket.onclose = () => {
        if (!started) {
          settle(new Error('The backend closed before the session started.'))
        } else if (this.socket === socket) {
          onMessage({
            type: 'error',
            code: 'connection_closed',
            message: 'The connection to the backend was interrupted.',
          })
        }
      }
    })
  }

  private scheduleFrames() {
    const video = this.video
    if (video && 'requestVideoFrameCallback' in video) {
      const onFrame = () => {
        if (!this.video || !this.socket) return
        void this.sendFrame()
        this.videoFrameHandle = this.video.requestVideoFrameCallback(onFrame)
      }
      this.videoFrameHandle = video.requestVideoFrameCallback(onFrame)
      return
    }
    this.frameTimer = window.setInterval(() => void this.sendFrame(), frameIntervalMs)
  }

  private async sendFrame() {
    const socket = this.socket
    const video = this.video
    if (
      this.capturingFrame ||
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      socket.bufferedAmount > frameProtocol.maxBytes ||
      !video ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return
    }

    this.capturingFrame = true
    try {
      const scale = Math.min(
        maxFrameSide / Math.max(video.videoWidth, video.videoHeight),
        1,
      )
      const width = Math.round(video.videoWidth * scale)
      const height = Math.round(video.videoHeight * scale)
      if (this.canvas.width !== width) this.canvas.width = width
      if (this.canvas.height !== height) this.canvas.height = height
      this.canvasContext ??= this.canvas.getContext('2d')
      const context = this.canvasContext
      if (!context) {
        throw new Error('Could not prepare a camera frame.')
      }
      context.drawImage(video, 0, 0, width, height)

      const jpeg = await new Promise<Blob>((resolve, reject) => {
        this.canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob)
            else reject(new Error('Could not encode a camera frame.'))
          },
          'image/jpeg',
          0.6,
        )
      })
      if (
        jpeg.size + frameProtocol.headerBytes > frameProtocol.maxBytes ||
        socket.readyState !== WebSocket.OPEN
      ) {
        return
      }
      const bytes = new Uint8Array(await jpeg.arrayBuffer())
      const packet = encodeFramePacket(width, height, bytes)
      const transferable = new ArrayBuffer(packet.byteLength)
      new Uint8Array(transferable).set(packet)
      socket.send(transferable)
    } catch (error) {
      console.error('Camera frame capture failed:', error)
      if (this.frameTimer !== null) {
        window.clearInterval(this.frameTimer)
        this.frameTimer = null
      }
      this.onMessage?.({
        type: 'error',
        code: 'frame_capture_failed',
        message:
          error instanceof Error ? error.message : 'Camera frame capture failed.',
      })
    } finally {
      this.capturingFrame = false
    }
  }
}
