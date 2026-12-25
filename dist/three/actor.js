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
import * as THREE from 'three';
import { ActorRig, watchReducedMotion } from '../rig.js';
import { definedOnly, validSize } from '../validate.js';
import { knownCharacter } from '../registry.js';
import { unspoken } from '../speech.js';
import { ActorModel } from './model.js';
import { skinModel } from './skin.js';
/** The camera frames the 200×200 art box, as the SVG viewBox does. */
const FRAME = 200;
/**
 * The overflow, in art units past each edge of that box: what the widest, the
 * highest and the lowest gesture needs, with a little to spare. Top and bottom
 * together equal both sides, so the canvas stays square and a stylesheet that
 * sizes it with `height: auto` still gets a square box.
 */
const OVER = { side: 35, top: 50, bottom: 20 };
const WIDER = (FRAME + 2 * OVER.side) / FRAME;
function prefersReducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export class ThreeActor {
    constructor(spec, opts = {}) {
        this.model = null;
        this.webgl = null;
        this.scene = new THREE.Scene();
        this.host = null;
        this.source = null;
        this.isPaused = false;
        /** the SVG stand-in, when there is no WebGL to draw with; see {@link ThreeActorOptions.fallback} */
        this.svgRig = null;
        /** what holds the stand-in while the canvas, hidden, waits for its context back */
        this.cover = null;
        this.raf = null;
        this.last = 0;
        /** applied before mount, replayed once the model exists */
        this.early = {};
        /** bumped per build, so a skin still loading for a replaced model is dropped */
        this.generation = 0;
        /** stops following the OS reduced-motion setting */
        this.unwatchReduced = null;
        /** bumped per animation loop, so a stopped one cannot re-arm itself */
        this.loop = 0;
        /** removes the context-loss listener from the live canvas */
        this.unwatchContext = null;
        /** user callbacks waiting for a renderer switch to finish; see {@link during} */
        this.held = null;
        /** set by destroy(), cleared by mount() */
        this.destroyed = false;
        this.spec = spec;
        this.opts = { maxPixelRatio: 2, background: null, ...opts, size: validSize(opts.size, 240) };
        // A long lens and a far camera: close to the SVG's flat projection, so the
        // 2D and 3D renders of a character line up, with enough perspective to
        // read as round.
        const fov = 22;
        this.camera = new THREE.PerspectiveCamera(fov, 1, 10, 4000);
        const dist = FRAME / 2 / Math.tan((fov / 2) * Math.PI / 180);
        // Art y 100 (the middle of the box) is world y 88.
        this.camera.position.set(0, 96, dist);
        this.camera.lookAt(0, 88, 0);
        // More of the same picture, not a wider lens: the box stays where it was.
        if (this.opts.overflow !== false) {
            this.camera.setViewOffset(FRAME, FRAME, -OVER.side, -OVER.top, FRAME * WIDER, FRAME * WIDER);
        }
        this.scene.add(new THREE.HemisphereLight('#fff6ec', '#7a6a8a', 1.6));
        const key = new THREE.DirectionalLight('#ffffff', 2.2);
        key.position.set(-120, 220, 260);
        this.scene.add(key);
        const rim = new THREE.DirectionalLight('#ffe2c4', 0.9);
        rim.position.set(200, 120, -220);
        this.scene.add(rim);
    }
    /**
     * Create the canvas inside `host` and start the loop — or, with no WebGL,
     * mount the SVG rig there instead (see {@link ThreeActorOptions.fallback}).
     */
    mount(host) {
        this.destroyed = false;
        let pending = [];
        let speech = null;
        // A second mount moves the actor: nothing of the first one stays behind.
        if (this.webgl || this.svgRig) {
            const carried = this.carried();
            pending = this.model?.takePending() ?? this.svgRig?.takePending() ?? [];
            speech = this.model?.takeSpeech() ?? this.svgRig?.takeSpeech() ?? null;
            this.release();
            this.early = carried;
        }
        try {
            this.during(() => this.build(host));
        }
        finally {
            this.cutOff(pending, speech);
        }
        return this;
    }
    /**
     * Run a renderer switch with the user's callbacks held until it is over, so
     * that one which destroys the actor, or speaks, finds it whole.
     */
    during(swap) {
        if (this.held)
            return swap();
        const held = (this.held = []);
        try {
            swap();
        }
        finally {
            this.held = null;
            // One of these may destroy the actor; the rest have nothing to report then.
            for (const call of held)
                if (this.host)
                    call();
        }
    }
    /** What a renderer switch cut short, reported once the switch is over. */
    cutOff(gestures, speech) {
        // One of these may destroy the actor. From then on no gesture reports, and
        // the speech ends as destroy() ends it, so its `done` still resolves.
        for (const onEnd of gestures)
            if (!this.destroyed)
                onEnd('interrupted');
        speech?.end(this.destroyed ? 'stopped' : 'interrupted');
    }
    emit(call) {
        if (this.held)
            this.held.push(call);
        else
            call();
    }
    deferred(callback) {
        return callback && ((value) => this.emit(() => callback(value)));
    }
    build(host) {
        // The renderer first: it is the part that can fail, and a failure must
        // leave nothing half-built behind.
        let r;
        try {
            // The stencil is how the face clips each iris to the white of its eye.
            // With overflow the canvas needs alpha even over a background, which only
            // fills the box.
            const alpha = this.opts.background == null || this.opts.overflow !== false;
            r = new THREE.WebGLRenderer({ antialias: true, stencil: true, alpha });
        }
        catch (error) {
            if (this.opts.fallback === false)
                throw error;
            this.host = host;
            return this.mountFallback(host, error);
        }
        this.host = host;
        this.model = this.createModel();
        if ((this.opts.reducedMotion ?? 'auto') === 'auto') {
            this.unwatchReduced = watchReducedMotion((on) => this.model?.setReducedMotion(on));
        }
        this.scene.add(this.model.object);
        if (Object.keys(this.early).length)
            this.model.apply(this.early);
        this.early = {};
        this.takeOver(this.model);
        this.dress();
        r.setPixelRatio(Math.min(this.opts.maxPixelRatio ?? 2, globalThis.devicePixelRatio || 1));
        r.outputColorSpace = THREE.SRGBColorSpace;
        if (this.opts.background != null && this.opts.overflow === false) {
            this.scene.background = new THREE.Color(this.opts.background);
        }
        r.domElement.classList.add('ca-three');
        r.domElement.style.display = 'block';
        host.appendChild(r.domElement);
        this.webgl = r;
        this.fit(this.opts.size ?? 240);
        // Browsers keep only so many contexts alive and take the oldest away, and
        // a GPU reset takes them all. three.js asks for them back and rebuilds its
        // state on the restore; these two decide what shows meanwhile.
        const canvas = r.domElement;
        const lost = () => this.onContextLost();
        const restored = () => this.onContextRestored();
        canvas.addEventListener('webglcontextlost', lost);
        canvas.addEventListener('webglcontextrestored', restored);
        this.unwatchContext = () => {
            canvas.removeEventListener('webglcontextlost', lost);
            canvas.removeEventListener('webglcontextrestored', restored);
        };
        this.startLoop();
    }
    createModel() {
        const rm = this.opts.reducedMotion ?? 'auto';
        const model = new ActorModel(this.spec, {
            ...this.opts,
            reducedMotion: rm === 'auto' ? prefersReducedMotion() : rm,
            onFrame: this.deferred(this.opts.onFrame),
            onSettled: this.deferred(this.opts.onSettled),
        });
        if (this.motionOverrides)
            model.setMotion(this.motionOverrides);
        return model;
    }
    /**
     * Put the performance, then the pause, onto a renderer that has just been
     * given its frame: at mount, and on each side of a lost context. A paused one
     * is landed first, as its clock will not ease it there.
     */
    takeOver(to) {
        if (this.source)
            to.setPoseSource(this.source);
        if (!this.isPaused)
            return;
        to.finish();
        to.pause();
    }
    startLoop() {
        this.last = performance.now();
        const loop = ++this.loop;
        const step = (now) => {
            const dt = Math.min(now - this.last, 100) / 1000;
            this.last = now;
            try {
                this.model?.tick(dt);
                this.draw();
            }
            finally {
                // A callback that throws must not stop the clock.
                if (loop === this.loop && this.raf !== null)
                    this.raf = requestAnimationFrame(step);
            }
        };
        this.raf = requestAnimationFrame(step);
    }
    /**
     * Size the canvas for a box of `size` CSS pixels. With overflow it is drawn
     * bigger and shifted by a transform, which takes no layout space: to the page
     * it is still a `size` square, however a stylesheet then scales it. The canvas
     * takes no pointer events there: its empty margin would cover the neighbours'
     * clicks. They go to the host underneath, which is the box.
     */
    fit(size) {
        const r = this.webgl;
        if (this.opts.overflow === false)
            return r.setSize(size, size);
        r.setSize(size * WIDER, size * WIDER, false);
        const s = r.domElement.style;
        s.width = s.height = `${size}px`;
        s.pointerEvents = 'none';
        s.transformOrigin = '0 0';
        s.transform = `translate(${(-100 * OVER.side) / FRAME}%, ${(-100 * OVER.top) / FRAME}%) scale(${WIDER})`;
    }
    draw() {
        const r = this.webgl;
        // Lost, and the event not delivered yet: three throws drawing into it.
        if (!r || r.getContext().isContextLost())
            return;
        const bg = this.opts.background;
        if (bg != null && this.opts.overflow !== false) {
            // The background is the box's, not the overflow's: clear everything to
            // nothing, then paint just the box. GL counts y from the bottom.
            const size = this.opts.size ?? 240;
            r.autoClear = false;
            r.setClearColor(0x000000, 0);
            r.clear();
            r.setScissorTest(true);
            r.setScissor((size * OVER.side) / FRAME, (size * OVER.bottom) / FRAME, size, size);
            r.setClearColor(new THREE.Color(bg), 1);
            r.clear();
            r.setScissorTest(false);
        }
        r.render(this.scene, this.camera);
    }
    /** The frame a renderer built after this one should start on. */
    carried() {
        const goal = this.svgRig?.goal ?? this.model?.goal;
        if (!goal)
            return {};
        // A gesture is one-shot and was cut off; speech stops with its mouth shut.
        return { ...goal, gesture: null, viseme: 'rest', mouthOpen: 0 };
    }
    /**
     * The context is gone, for now or for good. With `fallback` on, the SVG rig
     * covers for the hidden canvas; the canvas and its renderer stay, so a
     * restore can bring 3D back. Nothing here makes a new context, so actors
     * evicted by the page's limit cannot take each other's in turn.
     */
    onContextLost() {
        const { host, webgl } = this;
        if (!host || !webgl)
            return;
        const error = new Error('WebGL context lost');
        if (this.opts.fallback === false)
            return this.opts.onFallback?.(error);
        // A model still being dressed for a restore is no longer wanted.
        this.generation++;
        if (this.svgRig)
            return;
        const carried = this.carried();
        const model = this.model;
        const pending = model?.takePending() ?? [];
        const speech = model?.takeSpeech() ?? null;
        this.model = null;
        this.loop++;
        if (this.raf !== null)
            cancelAnimationFrame(this.raf);
        this.raf = null;
        model?.dispose();
        this.during(() => {
            const cover = document.createElement('div');
            cover.style.display = 'contents';
            host.insertBefore(cover, webgl.domElement);
            webgl.domElement.style.display = 'none';
            this.cover = cover;
            this.early = carried;
            this.mountFallback(cover, error);
        });
        this.cutOff(pending, speech);
    }
    /**
     * The browser gave the context back: build a model again and, once it is
     * dressed, take the stand-in down. With `fallback: false` there is nothing to
     * do — the model never left, and three.js has restored its renderer.
     */
    onContextRestored() {
        if (!this.cover)
            return;
        const model = this.createModel();
        const gen = ++this.generation;
        const show = () => {
            if (gen === this.generation)
                this.uncover(model);
            else
                model.dispose();
        };
        const skin = this.skinFor(model, gen);
        if (skin)
            void skin.then(show);
        else
            show();
    }
    /** Swap the SVG stand-in for `model`, on the frame the stand-in has reached. */
    uncover(model) {
        const { svgRig, cover, webgl } = this;
        if (!svgRig || !cover || !webgl)
            return model.dispose();
        const carried = this.carried();
        const pending = svgRig.takePending();
        const speech = svgRig.takeSpeech();
        this.during(() => {
            this.svgRig = this.cover = null;
            svgRig.destroy();
            cover.remove();
            this.model = model;
            this.scene.add(model.object);
            model.apply(carried);
            model.finish();
            this.takeOver(model);
            webgl.domElement.style.display = 'block';
            this.fit(this.opts.size ?? 240);
            this.draw();
            this.startLoop();
        });
        this.cutOff(pending, speech);
    }
    /** No WebGL: the SVG rig takes `target`, with the options they share and the frame so far. */
    mountFallback(target, error) {
        const { skin: _skin, background: _bg, maxPixelRatio: _dpr, random: _random, fallback: _fallback, overflow: _overflow, onFallback, ...shared } = this.opts;
        this.svgRig = new ActorRig(this.spec, {
            ...shared,
            onFrame: this.deferred(shared.onFrame),
            onSettled: this.deferred(shared.onSettled),
        }).mount(target);
        if (this.motionOverrides)
            this.svgRig.setMotion(this.motionOverrides);
        if (Object.keys(this.early).length)
            this.svgRig.apply(this.early);
        this.early = {};
        this.takeOver(this.svgRig);
        if (onFallback)
            this.emit(() => onFallback(error));
    }
    /** What is drawing: `'webgl'`, `'svg'` (the no-WebGL fallback), or `null` before mount. */
    get backend() {
        return this.svgRig ? 'svg' : this.webgl ? 'webgl' : null;
    }
    /** The model, once mounted: joints, face and the current frame. `null` under the SVG fallback. */
    get actor() {
        return this.model;
    }
    get goal() {
        return this.svgRig?.goal ?? this.model?.goal ?? null;
    }
    get settling() {
        return this.svgRig?.settling ?? this.model?.settling ?? false;
    }
    get motion() {
        return this.svgRig?.motion ?? this.model?.motion ?? null;
    }
    get paused() {
        return this.isPaused;
    }
    /** As {@link ActorRig.effectAnchors}. */
    effectAnchors() {
        const { host, webgl, model, svgRig } = this;
        // The stand-in draws inside a `display: contents` cover; the layer belongs on the host.
        if (svgRig) {
            const a = svgRig.effectAnchors();
            // the model is told too, so a restored context does not come back posed
            return a && host ? { ...a, host, act: (pose) => { a.act?.(pose); model?.act(pose); } } : null;
        }
        const points = model?.facePoints();
        if (!host || !webgl || !model || !points)
            return null;
        const over = this.opts.overflow !== false;
        const rect = webgl.domElement.getBoundingClientRect();
        const size = over ? rect.width / WIDER : rect.width;
        const span = over ? FRAME * WIDER : FRAME;
        const side = over ? OVER.side : 0;
        const top = over ? OVER.top : 0;
        this.camera.updateMatrixWorld();
        // World to the 200×200 art box, through the same camera that draws it.
        const project = (v) => {
            const p = v.clone().project(this.camera);
            return { x: ((p.x + 1) / 2) * span - side, y: ((1 - p.y) / 2) * span - top };
        };
        const [mouth, left, right, crown, ahead, fire] = points;
        const m = project(mouth);
        const lean = project(ahead).x - m.x;
        const facing = model.goal.facing === 'left' ? -1 : 1;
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
        };
    }
    /** As {@link ActorRig.pause}. */
    pause() {
        this.isPaused = true;
        this.model?.pause();
        this.svgRig?.pause();
    }
    resume() {
        this.isPaused = false;
        this.model?.resume();
        this.svgRig?.resume();
    }
    /** As {@link ActorRig.setPoseSource}. */
    setPoseSource(source) {
        this.source = source;
        this.svgRig?.setPoseSource(source);
        this.model?.setPoseSource(source);
    }
    refreshPose() {
        this.svgRig?.refreshPose();
        this.model?.refreshPose();
    }
    apply(frame) {
        frame = definedOnly(frame);
        // A switch goes through `setCharacter` here, not only in the renderer
        // below, so the 3D model is re-skinned and `spec` stays the one a later
        // fallback mounts. An unknown name passes through and is reported there.
        const spec = frame.character !== this.spec.slug ? knownCharacter(frame.character) : null;
        if (spec)
            this.setCharacter(spec);
        if (this.svgRig)
            this.svgRig.apply(frame);
        else if (this.model)
            this.model.apply(frame);
        else
            Object.assign(this.early, frame);
    }
    finish() {
        this.svgRig?.finish();
        this.model?.finish();
    }
    playGesture(g, opts = {}) {
        if (this.svgRig)
            this.svgRig.playGesture(g, opts);
        else if (this.model)
            this.model.playGesture(g, opts);
        else if (!this.destroyed)
            opts?.onEnd?.('skipped');
    }
    /** As `ActorRig.stopGesture`. */
    stopGesture() {
        if (this.svgRig)
            this.svgRig.stopGesture();
        else
            this.model?.stopGesture();
    }
    /**
     * As `ActorRig.speak`. Before mount and after `destroy()` there is nothing to
     * speak with: `done` resolves `stopped` and `onEnd` is not called.
     */
    speak(input, options = {}) {
        if (this.svgRig)
            return this.svgRig.speak(input, options);
        if (this.model)
            return this.model.speak(input, options);
        return unspoken();
    }
    blink() {
        this.svgRig?.blink();
        this.model?.blink();
    }
    setMotion(overrides) {
        this.motionOverrides = overrides;
        this.svgRig?.setMotion(overrides);
        this.model?.setMotion(overrides);
    }
    setCharacter(spec) {
        this.spec = spec;
        this.svgRig?.setCharacter(spec);
        this.model?.setCharacter(spec);
        // A model being dressed for a restore was built from the old spec.
        if (this.cover && !this.webgl.getContext().isContextLost())
            this.onContextRestored();
        else
            this.dress();
    }
    /** Skin the current model with its 2D art, unless that is switched off. */
    dress() {
        const model = this.model;
        if (!model)
            return;
        const gen = ++this.generation;
        // Hidden until dressed: the bare primitives are a stand-in, not a first frame.
        const object = model.object;
        const skin = this.skinFor(model, gen);
        if (!skin)
            return;
        object.visible = false;
        void skin.then(() => {
            if (gen !== this.generation || this.model !== model)
                return;
            object.visible = true;
            // A paused model gets no tick to pose what the skin has just added.
            model.refreshPose();
        });
    }
    /** Start skinning `model`, or `null` when skins are off. Stale once `gen` is. */
    skinFor(model, gen) {
        const skin = this.opts.skin ?? true;
        if (skin === false)
            return null;
        // A skin that fails to load leaves the primitives showing: degraded, not broken.
        return skinModel(model.parts, this.spec, skin === true ? {} : skin, () => gen === this.generation)
            .catch(() => { });
    }
    /** Resize the canvas, in CSS pixels. The SVG fallback keeps its mount size. */
    resize(size) {
        this.opts.size = size;
        if (this.webgl)
            this.fit(size);
    }
    /** Stop the loop, free GPU resources and remove the canvas. */
    destroy() {
        this.destroyed = true;
        this.early = {};
        this.isPaused = false;
        this.release();
    }
    /**
     * Take down whichever renderer is up. State is cleared before anything that
     * can call back (`onEnd`), so a callback finds the actor already empty.
     */
    release() {
        this.unwatchReduced?.();
        this.unwatchReduced = null;
        this.unwatchContext?.();
        this.unwatchContext = null;
        if (this.raf !== null)
            cancelAnimationFrame(this.raf);
        this.raf = null;
        this.generation++;
        const { model, webgl, svgRig, cover } = this;
        this.model = this.webgl = this.svgRig = this.cover = this.host = null;
        if (webgl) {
            const canvas = webgl.domElement;
            const gl = webgl.getContext();
            const lost = gl.isContextLost();
            // A context lost now can still come back, to a canvas nobody has; give
            // it up again then, so it does not count against the page's limit.
            if (lost) {
                canvas.addEventListener('webglcontextrestored', () => gl.getExtension('WEBGL_lose_context')?.loseContext(), { once: true });
            }
            webgl.dispose();
            // dispose() keeps the context, which counts against the page's limit
            // until the canvas is collected.
            if (!lost)
                webgl.forceContextLoss();
            canvas.remove();
        }
        model?.dispose();
        svgRig?.destroy();
        cover?.remove();
    }
}
//# sourceMappingURL=actor.js.map