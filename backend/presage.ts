import {
  breathingMetrics,
  decodeMetrics,
  MetricType,
  PixelFormat,
  ProcessingStatus,
  SmartSpectraSDK,
} from '@smartspectra/node-sdk'
import sharp from 'sharp'
import {
  frameProtocol,
  isRecord,
  parseFramePacket,
  type Vitals,
} from '../shared/protocol.ts'

function isAcceptingFrames(status: number) {
  return (
    status === ProcessingStatus.kStarting ||
    status === ProcessingStatus.kRunning
  )
}

type PresageHandlers = {
  onMetrics: (vitals: Vitals) => void
  onValidation: (hint: string) => void
  onError: (code: number, message: string, retryable: boolean) => void
  onFatal: (message: string) => void
}

export class PresageSession {
  private readonly sdk: SmartSpectraSDK
  private readonly handlers: PresageHandlers
  private closed = false
  private ready = false
  private started = false
  private failed = false
  private lastError = ''

  private constructor(sdk: SmartSpectraSDK, handlers: PresageHandlers) {
    this.sdk = sdk
    this.handlers = handlers
  }

  static async start(apiKey: string, handlers: PresageHandlers) {
    const sdk = new SmartSpectraSDK({
      apiKey,
      requestedMetrics: [...breathingMetrics, MetricType.PULSE_RATE],
      enableTelemetry: false,
    })
    const session = new PresageSession(sdk, handlers)

    sdk.on('metrics', (buffer) => {
      try {
        const vitals = readVitals(decodeMetrics(buffer))
        if (Object.keys(vitals).length > 0) {
          handlers.onMetrics(vitals)
        }
      } catch (error) {
        handlers.onError(-1, errorMessage(error), false)
      }
    })
    sdk.on('processingStatus', (status) => {
      if (session.closed) return
      session.ready = isAcceptingFrames(status)
      if (status === ProcessingStatus.kError && session.started) {
        session.fail(
          session.lastError || 'SmartSpectra entered a terminal error state.',
        )
      }
    })
    sdk.on('validationStatus', (_code, _timestamp, hint) => {
      handlers.onValidation(hint)
    })
    sdk.on('error', (code, message, retryable) => {
      session.lastError = message
      handlers.onError(code, message, retryable)
    })

    try {
      sdk.useCustomInput()
      sdk.start()
      // For custom input, start() returns once the graph is armed for
      // sendFrame(). The status stays kStarting until frames arrive, so frames
      // must be accepted from here on rather than waiting for kRunning.
      const status = sdk.processingStatus
      if (!isAcceptingFrames(status)) {
        throw new Error(
          session.lastError || `SmartSpectra failed to start (status ${status}).`,
        )
      }
      session.ready = true
      session.started = true
      return session
    } catch (error) {
      await session.destroyAfterStartFailure()
      throw error
    }
  }

  async addJpegFrame(packet: Uint8Array) {
    if (this.closed) {
      throw new Error('Presage session is closed')
    }
    if (!this.isReady()) {
      return false
    }

    const frame = parseFramePacket(packet)
    if (!frame) {
      throw new Error('Invalid camera frame packet')
    }

    const { data, info } = await sharp(Buffer.from(frame.jpeg), {
      limitInputPixels: frameProtocol.maxWidth * frameProtocol.maxHeight,
    })
      .toColourspace('srgb')
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })

    if (
      info.width !== frame.width ||
      info.height !== frame.height ||
      info.channels !== 3
    ) {
      throw new Error('Camera frame dimensions do not match the frame header')
    }

    const timestampUs = Number(process.hrtime.bigint() / 1000n)
    if (!this.isReady()) {
      return false
    }

    try {
      return this.sdk.sendFrame(
        data,
        info.width,
        info.height,
        info.width * info.channels,
        PixelFormat.kRGB,
        timestampUs,
      )
    } catch (error) {
      this.fail(errorMessage(error))
      return false
    }
  }

  async close() {
    if (this.closed) {
      return
    }
    this.closed = true
    this.ready = false
    try {
      const status = this.sdk.processingStatus
      if (
        status === ProcessingStatus.kRunning ||
        status === ProcessingStatus.kStarting
      ) {
        await this.sdk.stopAsync()
      }
    } finally {
      await this.sdk.destroy()
    }
  }

  private isReady() {
    return (
      !this.closed &&
      !this.failed &&
      this.ready &&
      isAcceptingFrames(this.sdk.processingStatus)
    )
  }

  private fail(message: string) {
    if (this.failed || this.closed) return
    this.failed = true
    this.ready = false
    this.handlers.onFatal(message)
  }

  private async destroyAfterStartFailure() {
    this.closed = true
    this.ready = false
    await this.sdk.destroy()
  }
}

function readVitals(value: unknown): Vitals {
  if (!isRecord(value)) {
    return {}
  }

  const breathing = isRecord(value.breathing) ? value.breathing : undefined
  const cardio = isRecord(value.cardio) ? value.cardio : undefined
  const pulseBpm = latestMeasurement(cardio?.pulseRate)
  const breathingRatePerMin = latestMeasurement(breathing?.rate)

  return {
    ...(pulseBpm !== undefined && pulseBpm >= 35 && pulseBpm <= 220
      ? { pulseBpm: Math.round(pulseBpm) }
      : {}),
    ...(breathingRatePerMin !== undefined &&
    breathingRatePerMin >= 4 &&
    breathingRatePerMin <= 60
      ? { breathingRatePerMin: Math.round(breathingRatePerMin * 10) / 10 }
      : {}),
  }
}

function latestMeasurement(value: unknown): number | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined
  }

  const latest: unknown = value[value.length - 1]
  if (!isRecord(latest) || typeof latest.value !== 'number') {
    return undefined
  }
  return Number.isFinite(latest.value) ? latest.value : undefined
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown SmartSpectra error'
}
