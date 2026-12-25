/**
 * The browser half of the three.js renderer: a canvas, a camera, lights and an
 * animation loop around one {@link ActorModel}. Everything a character does is
 * in the model; this only shows it.
 *
 * The API mirrors `ActorRig` — `mount`, `apply`, `finish`, `playGesture`,
 * `speak`, `blink`, `setMotion`, `setCharacter`, `destroy` — so a driver can
 * switch renderers without learning a second vocabulary. That is also what
 * makes the no-WebGL fallback possible: when no context can be created, the
 * same calls go to an `ActorRig` in the same host.
 */

import * as THREE from 'three'
import { HEADINGS, type ActorFrame, type CharacterSpec, type Gesture, type GestureEnd, type Heading, type PlayGestureOptions } from '../types.js'
import type { MotionOverrides, MotionSettings } from '../motion.js'
import { ActorRig, watchReducedMotion } from '../rig.js'
import { definedOnly, validSize } from '../validate.js'
import { knownCharacter } from '../registry.js'
import { unspoken, type SpeechTrack, type VisemeCue, type SpeakOptions, type SpeechHandle } from '../speech.js'
import { ActorModel, type ActorModelOptions } from './model.js'
import type { PoseSource } from '../perform.js'
import type { EffectAnchors, Point } from '../effects.js'
import { skinModel, type SkinOptions } from './skin.js'

export interface ThreeActorOptions extends Omit<ActorModelOptions, 'reducedMotion'> {
  /** the box the actor takes in the page, in CSS pixels, square; default 240 */
  size?: number
  /**
   * Room to draw past that box, so a jump or a raised wing is not cut off at
   * its edge. The character keeps its size and place, and the box its layout;
   * only the canvas reaches further. Default on. `false` keeps the canvas
   * inside the box, for a host that captures or crops it exactly.
   */
  overflow?: boolean
  /** `'auto'` (default) follows `prefers-reduced-motion`, including changes after mount */
  reducedMotion?: boolean | 'auto'
  /** scene background; default transparent */
  background?: string | null
  /** device-pixel-ratio cap; default 2 */
  maxPixelRatio?: number
  /**
   * Dress the model in the character's own 2D art, inflated (see `skinModel`).
   * Default on; `false` shows the bare `body3d` primitives.
   */
  skin?: boolean | SkinOptions
  /**
   * When no WebGL context can be created (old devices, a blocked GPU, headless
   * browsers), mount the SVG `ActorRig` in the same host instead, and send
   * every call to it. Default on. `false` makes `mount` throw the context
   * error, with nothing left in the host, for an app with its own fallback.
   *
   * It also decides what a context lost after `mount` does. On: the SVG rig
   * covers for the 3D canvas, and the actor returns to 3D if the browser
   * restores the context. Off: the actor keeps its canvas, blank until the
   * browser restores it.
   */
  fallback?: boolean
  /**
   * Called with the error each time the actor cannot draw in 3D: when `mount`
   * falls back to the SVG rig, and when a live context is lost, with either
   * `fallback` setting. A lost context may be restored later, so this is not
   * necessarily final; `backend` says what is drawing.
   */
  onFallback?: (error: unknown) => void
}

/** The camera frames the 200×200 art box, as the SVG viewBox does. */
const FRAME = 200

/**
 * The overflow, in art units past each edge of that box: what the widest, the
 * highest and the lowest gesture needs, with a little to spare. Top and bottom
 * together equal both sides, so the canvas stays square and a stylesheet that
 * sizes it with `height: auto` still gets a square box.
 */
const OVER = { side: 35, top: 50, bottom: 20 }
const WIDER = (FRAME + 2 * OVER.side) / FRAME

type Pending = ((how: GestureEnd) => void)[]

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

export class ThreeActor {
  private spec: CharacterSpec
  private opts: ThreeActorOptions
  private model: ActorModel | null = null
  private webgl: THREE.WebGLRenderer | null = null
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private host: HTMLElement | null = null
  private source: PoseSource | null = null
  private isPaused = false
  /** the SVG stand-in, when there is no WebGL to draw with; see {@link ThreeActorOptions.fallback} */
  private svgRig: ActorRig | null = null
  /** what holds the stand-in while the canvas, hidden, waits for its context back */
  private cover: HTMLElement | null = null
  private raf: number | null = null
  private last = 0
  /** applied before mount, replayed once the model exists */
  private early: Partial<ActorFrame> = {}
  /** bumped per build, so a skin still loading for a replaced model is dropped */
  private generation = 0
  /** stops following the OS reduced-motion setting */
  private unwatchReduced: (() => void) | null = null
  /** what turnTo() was last given, for a model built after it */
  private headingGoal: Heading = 'front'
  /** what setMotion() was last given, for a renderer built after it */
  private motionOverrides: MotionOverrides | undefined
  /** bumped per animation loop, so a stopped one cannot re-arm itself */
  private loop = 0
  /** removes the context-loss listener from the live canvas */
  private unwatchContext: (() => void) | null = null
  /** user callbacks waiting for a renderer switch to finish; see {@link during} */
  private held: (() => void)[] | null = null
  /** set by destroy(), cleared by mount() */
  private destroyed = false

  constructor(spec: CharacterSpec, opts: ThreeActorOptions = {}) {
    this.spec = spec
    this.opts = { maxPixelRatio: 2, background: null, ...opts, size: validSize(opts.size, 240) }
    // A long lens and a far camera: close to the SVG's flat projection, so the
    // 2D and 3D renders of a character line up, with enough perspective to
    // read as round.
    const fov = 22
    this.camera = new THREE.PerspectiveCamera(fov, 1, 10, 4000)
    const dist = FRAME / 2 / Math.tan((fov / 2) * Math.PI / 180)
    // Art y 100 (the middle of the box) is world y 88.
    this.camera.position.set(0, 96, dist)
    this.camera.lookAt(0, 88, 0)
    // More of the same picture, not a wider lens: the box stays where it was.
    if (this.opts.overflow !== false) {
      this.camera.setViewOffset(FRAME, FRAME, -OVER.side, -OVER.top, FRAME * WIDER, FRAME * WIDER)
    }

    this.scene.add(new THREE.HemisphereLight('#fff6ec', '#7a6a8a', 1.6))
    const key = new THREE.DirectionalLight('#ffffff', 2.2)
    key.position.set(-120, 220, 260)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight('#ffe2c4', 0.9)
    rim.position.set(200, 120, -220)
    this.scene.add(rim)
  }

  /**
   * Create the canvas inside `host` and start the loop — or, with no WebGL,
   * mount the SVG rig there instead (see {@link ThreeActorOptions.fallback}).
   */
  mount(host: HTMLElement): this {
    this.destroyed = false
    let pending: Pending = []
    let speech: SpeechTrack | null = null
    // A second mount moves the actor: nothing of the first one stays behind.
    if (this.webgl || this.svgRig) {
      const carried = this.carried()
      pending = this.model?.takePending() ?? this.svgRig?.takePending() ?? []
      speech = this.model?.takeSpeech() ?? this.svgRig?.takeSpeech() ?? null
      this.release()
      this.early = carried
    }
    try {
      this.during(() => this.build(host))
    } finally {
      this.cutOff(pending, speech)
    }
    return this
  }

  /**
   * Run a renderer switch with the user's callbacks held until it is over, so
   * that one which destroys the actor, or speaks, finds it whole.
   */
  private during(swap: () => void): void {
    if (this.held) return swap()
    const held: (() => void)[] = (this.held = [])
    try {
      swap()
    } finally {
      this.held = null
      // One of these may destroy the actor; the rest have nothing to report then.
      for (const call of held) if (this.host) call()
    }
  }

  /** What a renderer switch cut short, reported once the switch is over. */
  private cutOff(gestures: Pending, speech: SpeechTrack | null): void {
    // One of these may destroy the actor. From then on no gesture reports, and
    // the speech ends as destroy() ends it, so its `done` still resolves.
    for (const onEnd of gestures) if (!this.destroyed) onEnd('interrupted')
    speech?.end(this.destroyed ? 'stopped' : 'interrupted')
  }

  private emit(call: () => void): void {
    if (this.held) this.held.push(call)
    else call()
  }

  private deferred<T>(callback: ((value: T) => void) | undefined): ((value: T) => void) | undefined {
    return callback && ((value) => this.emit(() => callback(value)))
  }

  private build(host: HTMLElement): void {
    // The renderer first: it is the part that can fail, and a failure must
    // leave nothing half-built behind.
    let r: THREE.WebGLRenderer
    try {
      // The stencil is how the face clips each iris to the white of its eye.
      // With overflow the canvas needs alpha even over a background, which only
      // fills the box.
      const alpha = this.opts.background == null || this.opts.overflow !== false
      r = new THREE.WebGLRenderer({ antialias: true, stencil: true, alpha })
    } catch (error) {
      if (this.opts.fallback === false) throw error
      this.host = host
      return this.mountFallback(host, error)
    }

    this.host = host
    this.model = this.createModel()
    if ((this.opts.reducedMotion ?? 'auto') === 'auto') {
      this.unwatchReduced = watchReducedMotion((on) => this.model?.setReducedMotion(on))
    }
    this.scene.add(this.model.object)
    if (Object.keys(this.early).length) this.model.apply(this.early)
    this.early = {}
    this.takeOver(this.model)
    this.dress()

    r.setPixelRatio(Math.min(this.opts.maxPixelRatio ?? 2, globalThis.devicePixelRatio || 1))
    r.outputColorSpace = THREE.SRGBColorSpace
    if (this.opts.background != null && this.opts.overflow === false) {
      this.scene.background = new THREE.Color(this.opts.background)
    }
    r.domElement.classList.add('ca-three')
    r.domElement.style.display = 'block'
    host.appendChild(r.domElement)
    this.webgl = r
    this.fit(this.opts.size ?? 240)
    // Browsers keep only so many contexts alive and take the oldest away, and
    // a GPU reset takes them all. three.js asks for them back and rebuilds its
    // state on the restore; these two decide what shows meanwhile.
    const canvas = r.domElement
    const lost = (): void => this.onContextLost()
    const restored = (): void => this.onContextRestored()
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    this.unwatchContext = () => {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
    }

    this.startLoop()
  }

  private createModel(): ActorModel {
    const rm = this.opts.reducedMotion ?? 'auto'
    const model = new ActorModel(this.spec, {
      ...this.opts,
      reducedMotion: rm === 'auto' ? prefersReducedMotion() : rm,
      onFrame: this.deferred(this.opts.onFrame),
      onSettled: this.deferred(this.opts.onSettled),
    })
    if (this.motionOverrides) model.setMotion(this.motionOverrides)
    // A model built after a turn starts turned, with nothing to ease from.
    model.turnTo(this.headingGoal)
    model.finish()
    return model
  }

  /**
   * Put the performance, then the pause, onto a renderer that has just been
   * given its frame: at mount, and on each side of a lost context. A paused one
   * is landed first, as its clock will not ease it there.
   */
  private takeOver(to: ActorModel | ActorRig): void {
    if (this.source) to.setPoseSource(this.source)
    if (!this.isPaused) return
    to.finish()
    to.pause()
  }

  private startLoop(): void {
    this.last = performance.now()
    const loop = ++this.loop
    const step = (now: number): void => {
      const dt = Math.min(now - this.last, 100) / 1000
      this.last = now
      try {
        this.model?.tick(dt)
        this.draw()
      } finally {
        // A callback that throws must not stop the clock.
        if (loop === this.loop && this.raf !== null) this.raf = requestAnimationFrame(step)
      }
    }
    this.raf = requestAnimationFrame(step)
  }

  /**
   * Size the canvas for a box of `size` CSS pixels. With overflow it is drawn
   * bigger and shifted by a transform, which takes no layout space: to the page
   * it is still a `size` square, however a stylesheet then scales it. The canvas
   * takes no pointer events there: its empty margin would cover the neighbours'
   * clicks. They go to the host underneath, which is the box.
   */
  private fit(size: number): void {
    const r = this.webgl!
    if (this.opts.overflow === false) return r.setSize(size, size)
    r.setSize(size * WIDER, size * WIDER, false)
    const s = r.domElement.style
    s.width = s.height = `${size}px`
    s.pointerEvents = 'none'
    s.transformOrigin = '0 0'
    s.transform = `translate(${(-100 * OVER.side) / FRAME}%, ${(-100 * OVER.top) / FRAME}%) scale(${WIDER})`
  }

  private draw(): void {
    const r = this.webgl
    // Lost, and the event not delivered yet: three throws drawing into it.
    if (!r || r.getContext().isContextLost()) return
    const bg = this.opts.background
    if (bg != null && this.opts.overflow !== false) {
      // The background is the box's, not the overflow's: clear everything to
      // nothing, then paint just the box. GL counts y from the bottom.
      const size = this.opts.size ?? 240
      r.autoClear = false
      r.setClearColor(0x000000, 0)
      r.clear()
      r.setScissorTest(true)
      r.setScissor((size * OVER.side) / FRAME, (size * OVER.bottom) / FRAME, size, size)
      r.setClearColor(new THREE.Color(bg), 1)
      r.clear()
      r.setScissorTest(false)
    }
    r.render(this.scene, this.camera)
  }

  /** The frame a renderer built after this one should start on. */
  private carried(): Partial<ActorFrame> {
    const goal = this.svgRig?.goal ?? this.model?.goal
    if (!goal) return {}
    // A gesture is one-shot and was cut off; speech stops with its mouth shut.
    return { ...goal, gesture: null, viseme: 'rest', mouthOpen: 0 }
  }

  /**
   * The context is gone, for now or for good. With `fallback` on, the SVG rig
   * covers for the hidden canvas; the canvas and its renderer stay, so a
   * restore can bring 3D back. Nothing here makes a new context, so actors
   * evicted by the page's limit cannot take each other's in turn.
   */
  private onContextLost(): void {
    const { host, webgl } = this
    if (!host || !webgl) return
    const error = new Error('WebGL context lost')
    if (this.opts.fallback === false) return this.opts.onFallback?.(error)
    // A model still being dressed for a restore is no longer wanted.
    this.generation++
    if (this.svgRig) return
    const carried = this.carried()
    const model = this.model
    const pending = model?.takePending() ?? []
    const speech = model?.takeSpeech() ?? null
    this.model = null
    this.loop++
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    this.raf = null
    model?.dispose()
    this.during(() => {
      const cover = document.createElement('div')
      cover.style.display = 'contents'
      host.insertBefore(cover, webgl.domElement)
      webgl.domElement.style.display = 'none'
      this.cover = cover
      this.early = carried
      this.mountFallback(cover, error)
    })
    this.cutOff(pending, speech)
  }

  /**
   * The browser gave the context back: build a model again and, once it is
   * dressed, take the stand-in down. With `fallback: false` there is nothing to
   * do — the model never left, and three.js has restored its renderer.
   */
  private onContextRestored(): void {
    if (!this.cover) return
    const model = this.createModel()
    const gen = ++this.generation
    const show = (): void => {
      if (gen === this.generation) this.uncover(model)
      else model.dispose()
    }
    const skin = this.skinFor(model, gen)
    if (skin) void skin.then(show)
    else show()
  }

  /** Swap the SVG stand-in for `model`, on the frame the stand-in has reached. */
  private uncover(model: ActorModel): void {
    const { svgRig, cover, webgl } = this
    // The context can be lost again before its event arrives: keep the stand-in.
    if (!svgRig || !cover || !webgl || webgl.getContext().isContextLost()) return model.dispose()
    const carried = this.carried()
    const pending = svgRig.takePending()
    const speech = svgRig.takeSpeech()
    this.during(() => {
      this.svgRig = this.cover = null
      svgRig.destroy()
      cover.remove()
      this.model = model
      this.scene.add(model.object)
      model.apply(carried)
      model.finish()
      this.takeOver(model)
      webgl.domElement.style.display = 'block'
      this.fit(this.opts.size ?? 240)
      this.draw()
      this.startLoop()
    })
    this.cutOff(pending, speech)
  }

  /** No WebGL: the SVG rig takes `target`, with the options they share and the frame so far. */
  private mountFallback(target: HTMLElement, error: unknown): void {
    const { skin: _skin, background: _bg, maxPixelRatio: _dpr, random: _random,
      fallback: _fallback, overflow: _overflow, onFallback, ...shared } = this.opts
    this.svgRig = new ActorRig(this.spec, {
      ...shared,
      onFrame: this.deferred(shared.onFrame),
      onSettled: this.deferred(shared.onSettled),
    }).mount(target)
    if (this.motionOverrides) this.svgRig.setMotion(this.motionOverrides)
    if (Object.keys(this.early).length) this.svgRig.apply(this.early)
    this.early = {}
    this.takeOver(this.svgRig)
    if (onFallback) this.emit(() => onFallback(error))
  }

  /** What is drawing: `'webgl'`, `'svg'` (the no-WebGL fallback), or `null` before mount. */
  get backend(): 'webgl' | 'svg' | null {
    return this.svgRig ? 'svg' : this.webgl ? 'webgl' : null
  }

  /** The model, once mounted: joints, face and the current frame. `null` under the SVG fallback. */
  get actor(): ActorModel | null {
    return this.model
  }

  get goal(): ActorFrame | null {
    return this.svgRig?.goal ?? this.model?.goal ?? null
  }

  get settling(): boolean {
    return this.svgRig?.settling ?? this.model?.settling ?? false
  }

  get motion(): MotionSettings | null {
    return this.svgRig?.motion ?? this.model?.motion ?? null
  }

  get paused(): boolean {
    return this.isPaused
  }

  /** As {@link ActorRig.effectAnchors}. */
  effectAnchors(): EffectAnchors | null {
    const { host, webgl, model, svgRig } = this
    // The stand-in draws inside a `display: contents` cover; the layer belongs on the host.
    if (svgRig) {
      const a = svgRig.effectAnchors()
      // the model is told too, so a restored context does not come back posed
      return a && host ? { ...a, host, act: (pose) => { a.act?.(pose); model?.act(pose) } } : null
    }
    const points = model?.facePoints()
    if (!host || !webgl || !model || !points) return null
    const over = this.opts.overflow !== false
    const rect = webgl.domElement.getBoundingClientRect()
    const size = over ? rect.width / WIDER : rect.width
    const span = over ? FRAME * WIDER : FRAME
    const side = over ? OVER.side : 0
    const top = over ? OVER.top : 0
    this.camera.updateMatrixWorld()
    // World to the 200×200 art box, through the same camera that draws it.
    const project = (v: THREE.Vector3): Point => {
      const p = v.clone().project(this.camera)
      return { x: ((p.x + 1) / 2) * span - side, y: ((1 - p.y) / 2) * span - top }
    }
    const [mouth, left, right, crown, ahead, fire] = points as
      [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3?]
    const m = project(mouth)
    const lean = project(ahead).x - m.x
    const facing = model.goal.facing === 'left' ? -1 : 1
    return {
      host,
      box: { left: rect.left + (size * side) / FRAME, top: rect.top + (size * top) / FRAME, size },
      mouth: m,
      fire: fire && project(fire),
      eyes: [project(left), project(right)],
      crown: project(crown),
      // Looking at the viewer there is no sideways lean to follow: take `facing`.
      side: Math.abs(lean) > 6 ? (lean < 0 ? -1 : 1) : facing,
      away: ahead.z < mouth.z - 8,
      hidden: webgl.getContext().isContextLost(),
      reducedMotion: model.reduced,
      muteMark: (mark, on) => model.muteMark(mark, on),
      act: (pose) => model.act(pose),
    }
  }

  /** As {@link ActorRig.pause}. */
  pause(): void {
    this.isPaused = true
    this.model?.pause()
    this.svgRig?.pause()
  }

  resume(): void {
    this.isPaused = false
    this.model?.resume()
    this.svgRig?.resume()
  }

  /** As {@link ActorRig.setPoseSource}. */
  setPoseSource(source: PoseSource | null): void {
    this.source = source
    this.svgRig?.setPoseSource(source)
    this.model?.setPoseSource(source)
  }

  refreshPose(): void {
    this.svgRig?.refreshPose()
    this.model?.refreshPose()
  }

  apply(frame: Partial<ActorFrame>): void {
    frame = definedOnly(frame)
    // A switch goes through `setCharacter` here, not only in the renderer
    // below, so the 3D model is re-skinned and `spec` stays the one a later
    // fallback mounts. An unknown name passes through and is reported there.
    const spec = frame.character !== this.spec.slug ? knownCharacter(frame.character) : null
    if (spec) this.setCharacter(spec)
    if (this.svgRig) this.svgRig.apply(frame)
    else if (this.model) this.model.apply(frame)
    else Object.assign(this.early, frame)
  }

  finish(): void {
    this.svgRig?.finish()
    this.model?.finish()
  }

  playGesture(g: Gesture, opts: PlayGestureOptions = {}): void {
    if (this.svgRig) this.svgRig.playGesture(g, opts)
    else if (this.model) this.model.playGesture(g, opts)
    else if (!this.destroyed) opts?.onEnd?.('skipped')
  }

  /** As `ActorRig.stopGesture`. */
  stopGesture(): void {
    if (this.svgRig) this.svgRig.stopGesture()
    else this.model?.stopGesture()
  }

  /**
   * As `ActorRig.speak`. Before mount and after `destroy()` there is nothing to
   * speak with: `done` resolves `stopped` and `onEnd` is not called.
   */
  speak(input: string | readonly VisemeCue[], options: number | SpeakOptions = {}): SpeechHandle {
    if (this.svgRig) return this.svgRig.speak(input, options)
    if (this.model) return this.model.speak(input, options)
    return unspoken()
  }

  blink(): void {
    this.svgRig?.blink()
    this.model?.blink()
  }

  /** Which way the character is turned, or turning: see {@link turnTo}. */
  get heading(): Heading {
    return this.headingGoal
  }

  /**
   * As {@link ActorModel.turnTo}. Kept across a change of character or
   * renderer; the SVG fallback has no side drawing and stays front on.
   */
  turnTo(heading: Heading): void {
    if (!HEADINGS.includes(heading)) {
      this.opts.onInvalidFrame?.({ channel: 'heading', value: heading, kept: this.headingGoal })
      return
    }
    this.headingGoal = heading
    this.model?.turnTo(heading)
  }

  setMotion(overrides?: MotionOverrides): void {
    this.motionOverrides = overrides
    this.svgRig?.setMotion(overrides)
    this.model?.setMotion(overrides)
  }

  setCharacter(spec: CharacterSpec): void {
    this.spec = spec
    this.svgRig?.setCharacter(spec)
    this.model?.setCharacter(spec)
    // A model being dressed for a restore was built from the old spec.
    if (this.cover && !this.webgl!.getContext().isContextLost()) this.onContextRestored()
    else this.dress()
  }

  /** Skin the current model with its 2D art, unless that is switched off. */
  private dress(): void {
    const model = this.model
    if (!model) return
    const gen = ++this.generation
    // Hidden until dressed: the bare primitives are a stand-in, not a first frame.
    const object = model.object
    const skin = this.skinFor(model, gen)
    if (!skin) return
    object.visible = false
    void skin.then(() => {
      if (gen !== this.generation || this.model !== model) return
      object.visible = true
      // A paused model gets no tick to pose what the skin has just added.
      model.refreshPose()
    })
  }

  /** Start skinning `model`, or `null` when skins are off. Stale once `gen` is. */
  private skinFor(model: ActorModel, gen: number): Promise<void> | null {
    const skin = this.opts.skin ?? true
    if (skin === false) return null
    // A skin that fails to load leaves the primitives showing: degraded, not broken.
    return skinModel(model.parts, this.spec, skin === true ? {} : skin, () => gen === this.generation)
      .catch(() => {})
  }

  /** Resize the canvas, in CSS pixels. The SVG fallback keeps its mount size. */
  resize(size: number): void {
    this.opts.size = size
    if (this.webgl) this.fit(size)
  }

  /** Stop the loop, free GPU resources and remove the canvas. */
  destroy(): void {
    this.destroyed = true
    this.early = {}
    this.isPaused = false
    this.release()
  }

  /**
   * Take down whichever renderer is up. State is cleared before anything that
   * can call back (`onEnd`), so a callback finds the actor already empty.
   */
  private release(): void {
    this.unwatchReduced?.()
    this.unwatchReduced = null
    this.unwatchContext?.()
    this.unwatchContext = null
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    this.raf = null
    this.generation++
    const { model, webgl, svgRig, cover } = this
    this.model = this.webgl = this.svgRig = this.cover = this.host = null
    if (webgl) {
      const canvas = webgl.domElement
      const gl = webgl.getContext()
      const lost = gl.isContextLost()
      // A context lost now can still come back, to a canvas nobody has; give
      // it up again then, so it does not count against the page's limit.
      if (lost) {
        canvas.addEventListener('webglcontextrestored',
          () => gl.getExtension('WEBGL_lose_context')?.loseContext(), { once: true })
      }
      webgl.dispose()
      // dispose() keeps the context, which counts against the page's limit
      // until the canvas is collected.
      if (!lost) webgl.forceContextLoss()
      canvas.remove()
    }
    model?.dispose()
    svgRig?.destroy()
    cover?.remove()
  }
}
