/**
 * Speech on a clock. The mouth shape is looked up from the current time of
 * whatever is producing the sound, not advanced by a timer chain, so it cannot
 * drift: a late tick shows the right shape for now rather than the next one.
 *
 * Shared by `ActorRig` and `ActorModel`.
 */
import type { VisemeName } from './types.js'
import { textToVisemes } from './visemes.js'

/** One mouth shape, starting `t` seconds into the audio. */
export interface VisemeCue {
  t: number
  viseme: VisemeName
  /** extra jaw opening, 0..1; default 0 */
  open?: number
}

/** What an `<audio>` or `<video>` element offers; any object shaped like it will do. */
export interface MediaClock {
  readonly currentTime: number
  readonly duration?: number
  readonly paused?: boolean
  readonly ended?: boolean
  addEventListener?(type: string, listener: () => void): void
  removeEventListener?(type: string, listener: () => void): void
}

/** A Web Audio source: pass the context and the `when` given to `source.start(when)`. */
export interface ContextClock {
  context: { readonly currentTime: number; readonly state?: string; readonly outputLatency?: number }
  startTime: number
}

/**
 * How speech ended: `done` it reached the end, `stopped` by `stop()`, `destroy()`
 * or an audio error, `interrupted` by another `speak()` or by `ThreeActor`
 * changing renderer (a WebGL context lost or restored, a second `mount()`).
 */
export type SpeechEnd = 'done' | 'stopped' | 'interrupted'

export interface SpeakOptions {
  /** follow this element or AudioContext instead of the wall clock; you start and stop the sound */
  audio?: MediaClock | ContextClock
  /** ms per letter when `speak` gets text and the audio's duration is unknown; default 85 */
  perViseme?: number
  /**
   * Seconds of speech. Ends the speech when a clock reaches it (a Web Audio
   * buffer's `duration`), and spreads text across it.
   */
  duration?: number
  /** text becomes all eleven shapes; a renderer sets this from the character's `mouths` */
  mouths?: 'full'
  onEnd?: (how: SpeechEnd) => void
}

export interface SpeechHandle {
  stop(): void
  /** resolves once, however the speech ends; never rejects */
  readonly done: Promise<SpeechEnd>
}

/**
 * The arguments of a renderer's `speak()`, made safe: a driver's missing field
 * or a `null` option is something to tolerate there, though {@link SpeechTrack}
 * itself names it as an error.
 *
 * @internal
 */
export function speakArgs(
  input: string | readonly VisemeCue[],
  options: number | SpeakOptions | null,
): [string | readonly VisemeCue[], SpeakOptions] {
  return [
    typeof input === 'string' || Array.isArray(input) ? input : '',
    typeof options === 'number' ? { perViseme: options } : options ?? {},
  ]
}

/**
 * The handle of speech that never started: a destroyed renderer, or none
 * mounted yet. `onEnd` is not called, and `done` waits for a later task, so
 * that a chain which speaks again however the last line ended neither
 * overflows the stack nor starves the page.
 *
 * @internal
 */
export function unspoken(): SpeechHandle {
  let done: Promise<SpeechEnd> | undefined
  return {
    stop() {},
    // Made on first read: speaking to a destroyed rig starts no timer of itself.
    get done() {
      return (done ??= new Promise((resolve) => { setTimeout(resolve, 0, 'stopped') }))
    },
  }
}

/** How long the last shape of a cue list is held when nothing says when it ends. */
const TAIL = 0.12

export class SpeechTrack implements SpeechHandle {
  readonly done: Promise<SpeechEnd>
  private resolve!: (how: SpeechEnd) => void
  private cues: VisemeCue[]
  /** text cues are evenly spaced and may be stretched over the audio */
  private fromText: boolean
  private per: number
  private elapsed = 0
  private shown = -2
  private over = false
  /** how it is ending, while the closing shape is drawn */
  private closing: SpeechEnd | null = null
  private held = false
  /** an end the audio reported while held */
  private pending: SpeechEnd | null = null
  /** set by {@link scheduleSpeech}: account for the time up to now */
  sync: (() => void) | null = null
  private listeners: [string, () => void][] = []
  private cleanups: (() => void)[] = []

  constructor(
    input: string | readonly VisemeCue[],
    private opts: SpeakOptions,
    private show: (viseme: VisemeName, mouthOpen: number) => void,
  ) {
    this.done = new Promise((r) => { this.resolve = r })
    this.per = (opts.perViseme ?? 85) / 1000
    if (typeof input === 'string') {
      this.fromText = true
      this.cues = textToVisemes(input, { full: opts.mouths === 'full' }).map((viseme, i) => ({ t: i, viseme }))
    } else if (Array.isArray(input)) {
      this.fromText = false
      this.cues = (input as VisemeCue[]).filter((c) => Number.isFinite(c?.t)).sort((a, b) => a.t - b.t)
    } else throw new TypeError('speak() takes a string or an array of { t, viseme } cues')

    const media = opts.audio && !('context' in opts.audio) ? opts.audio : null
    if (media?.addEventListener) {
      const heard = (how: SpeechEnd) => () => {
        if (this.held) this.pending = how
        else this.end(how)
      }
      this.listeners = [['ended', heard('done')], ['error', heard('stopped')]]
      for (const [type, fn] of this.listeners) media.addEventListener(type, fn)
    }
  }

  get ended(): boolean {
    return this.over
  }

  /** Run `fn` when the speech ends; for whoever scheduled the updates. */
  onCleanup(fn: () => void): void {
    if (this.over) fn()
    else this.cleanups.push(fn)
  }

  /**
   * Freeze where it is: no new shapes and no natural end until
   * {@link release}. `stop()` and `end()` still work. With `audio`, the sound is
   * yours to pause; on release the mouth follows wherever it now is.
   */
  hold(): void {
    if (this.held) return
    this.sync?.()
    this.held = true
  }

  /** Carry on from where {@link hold} froze it. */
  release(): void {
    if (!this.held) return
    // Still held, so the time since the last tick is thrown away.
    this.sync?.()
    this.held = false
    if (this.pending) this.end(this.pending)
  }

  /** `dt` seconds have passed (used only without `audio`). */
  update(dt: number): void {
    if (this.over || this.held) return
    const { audio } = this.opts
    let t: number
    let silent = false
    let duration = this.opts.duration
    if (!audio) t = this.elapsed += dt
    else if ('context' in audio) {
      t = audio.context.currentTime - audio.startTime - (audio.context.outputLatency || 0)
      silent = (audio.context.state ?? 'running') !== 'running' || t < 0
    } else {
      t = audio.currentTime
      silent = !!audio.paused
      if (duration === undefined && Number.isFinite(audio.duration)) duration = audio.duration
      if (audio.ended) return this.end('done')
    }

    // Text cues are indices; scale them to seconds here, as the audio's
    // duration may only become known after the first ticks.
    const scale = this.fromText ? (duration !== undefined && duration > 0 ? duration / this.cues.length : this.per) : 1
    const last = this.cues[this.cues.length - 1]
    const end = duration ?? (last ? (this.fromText ? (last.t + 1) * scale : last.t + TAIL) : 0)
    // A media element says itself when it is over; its `duration` can be an estimate.
    const mediaClock = !!audio && !('context' in audio)
    if (!mediaClock && t >= end - 1e-9) return this.end('done')

    // The last cue at or before t.
    let lo = 0
    let hi = this.cues.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.cues[mid]!.t * scale <= t + 1e-9) lo = mid + 1
      else hi = mid
    }
    const i = silent ? -1 : lo - 1
    if (i === this.shown) return
    this.shown = i
    const cue = this.cues[i]
    this.show(cue?.viseme ?? 'rest', cue?.open ?? 0)
  }

  stop(): void {
    this.end('stopped')
  }

  /** End now, closing the mouth. */
  end(how: SpeechEnd): void {
    if (this.over) {
      // A callback of the closing shape destroyed or stopped it: a stop.
      if (how === 'stopped' && this.closing) this.closing = 'stopped'
      return
    }
    this.over = true
    const media = this.opts.audio as MediaClock | undefined
    for (const [type, fn] of this.listeners) media?.removeEventListener?.(type, fn)
    for (const fn of this.cleanups.splice(0)) fn()
    // The next speech sets its own shape; do not flash shut between them.
    try {
      if (how !== 'interrupted') {
        this.closing = how
        this.show('rest', 0)
      }
    } finally {
      // Reported even if the app's `onFrame` threw on the closing shape.
      how = this.closing ?? how
      this.closing = null
      this.resolve(how)
      this.opts.onEnd?.(how)
    }
  }
}

/**
 * Tick a track from the browser: every animation frame, plus a slow timer so it
 * still ends in a hidden tab, where frames stop.
 */
export function scheduleSpeech(track: SpeechTrack): void {
  const now = (): number => performance.now()
  let last = now()
  const step = (): void => {
    const t = now()
    track.update((t - last) / 1000)
    last = t
  }
  const raf = typeof requestAnimationFrame === 'function'
  let frame = 0
  const loop = (): void => {
    try {
      step()
    } finally {
      if (!track.ended) frame = requestAnimationFrame(loop)
    }
  }
  track.sync = step
  const timer = setInterval(step, raf ? 250 : 16)
  if (raf) frame = requestAnimationFrame(loop)
  track.onCleanup(() => {
    clearInterval(timer)
    if (raf) cancelAnimationFrame(frame)
  })
  step()
}
