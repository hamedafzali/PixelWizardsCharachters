import * as THREE from 'three';
import { HEADINGS } from '../types.js';
import { ActorRig, watchReducedMotion } from '../rig.js';
import { definedOnly, validSize } from '../validate.js';
import { knownCharacter } from '../registry.js';
import { unspoken } from '../speech.js';
import { ActorModel } from './model.js';
import { skinModel } from './skin.js';
const FRAME = 200;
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
        this.svgRig = null;
        this.cover = null;
        this.raf = null;
        this.last = 0;
        this.early = {};
        this.generation = 0;
        this.unwatchReduced = null;
        this.headingGoal = 'front';
        this.loop = 0;
        this.unwatchContext = null;
        this.held = null;
        this.destroyed = false;
        this.spec = spec;
        this.opts = { maxPixelRatio: 2, background: null, ...opts, size: validSize(opts.size, 240) };
        const fov = 22;
        this.camera = new THREE.PerspectiveCamera(fov, 1, 10, 4000);
        const dist = FRAME / 2 / Math.tan((fov / 2) * Math.PI / 180);
        this.camera.position.set(0, 96, dist);
        this.camera.lookAt(0, 88, 0);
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
    mount(host) {
        this.destroyed = false;
        let pending = [];
        let speech = null;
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
    during(swap) {
        if (this.held)
            return swap();
        const held = (this.held = []);
        try {
            swap();
        }
        finally {
            this.held = null;
            for (const call of held)
                if (this.host)
                    call();
        }
    }
    cutOff(gestures, speech) {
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
        let r;
        try {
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
        model.turnTo(this.headingGoal);
        model.finish();
        return model;
    }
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
                if (loop === this.loop && this.raf !== null)
                    this.raf = requestAnimationFrame(step);
            }
        };
        this.raf = requestAnimationFrame(step);
    }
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
        if (!r || r.getContext().isContextLost())
            return;
        const bg = this.opts.background;
        if (bg != null && this.opts.overflow !== false) {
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
    carried() {
        const goal = this.svgRig?.goal ?? this.model?.goal;
        if (!goal)
            return {};
        return { ...goal, gesture: null, viseme: 'rest', mouthOpen: 0 };
    }
    onContextLost() {
        const { host, webgl } = this;
        if (!host || !webgl)
            return;
        const error = new Error('WebGL context lost');
        if (this.opts.fallback === false)
            return this.opts.onFallback?.(error);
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
    uncover(model) {
        const { svgRig, cover, webgl } = this;
        if (!svgRig || !cover || !webgl || webgl.getContext().isContextLost())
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
    get backend() {
        return this.svgRig ? 'svg' : this.webgl ? 'webgl' : null;
    }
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
    effectAnchors() {
        const { host, webgl, model, svgRig } = this;
        if (svgRig) {
            const a = svgRig.effectAnchors();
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
            side: Math.abs(lean) > 6 ? (lean < 0 ? -1 : 1) : facing,
            away: ahead.z < mouth.z - 8,
            hidden: webgl.getContext().isContextLost(),
            reducedMotion: model.reduced,
            muteMark: (mark, on) => model.muteMark(mark, on),
            act: (pose) => model.act(pose),
        };
    }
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
    stopGesture() {
        if (this.svgRig)
            this.svgRig.stopGesture();
        else
            this.model?.stopGesture();
    }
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
    get heading() {
        return this.headingGoal;
    }
    turnTo(heading) {
        if (!HEADINGS.includes(heading)) {
            this.opts.onInvalidFrame?.({ channel: 'heading', value: heading, kept: this.headingGoal });
            return;
        }
        this.headingGoal = heading;
        this.model?.turnTo(heading);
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
        if (this.cover && !this.webgl.getContext().isContextLost())
            this.onContextRestored();
        else
            this.dress();
    }
    dress() {
        const model = this.model;
        if (!model)
            return;
        const gen = ++this.generation;
        const object = model.object;
        const skin = this.skinFor(model, gen);
        if (!skin)
            return;
        object.visible = false;
        void skin.then(() => {
            if (gen !== this.generation || this.model !== model)
                return;
            object.visible = true;
            model.refreshPose();
        });
    }
    skinFor(model, gen) {
        const skin = this.opts.skin ?? true;
        if (skin === false)
            return null;
        return skinModel(model.parts, this.spec, skin === true ? {} : skin, () => gen === this.generation)
            .catch(() => { });
    }
    resize(size) {
        this.opts.size = size;
        if (this.webgl)
            this.fit(size);
    }
    destroy() {
        this.destroyed = true;
        this.early = {};
        this.isPaused = false;
        this.release();
    }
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
            if (lost) {
                canvas.addEventListener('webglcontextrestored', () => gl.getExtension('WEBGL_lose_context')?.loseContext(), { once: true });
            }
            webgl.dispose();
            if (!lost)
                webgl.forceContextLoss();
            canvas.remove();
        }
        model?.dispose();
        svgRig?.destroy();
        cover?.remove();
    }
}
