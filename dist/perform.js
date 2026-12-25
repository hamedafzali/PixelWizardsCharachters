import { blinkStyle } from './micro.js';
import { isKnownGesture, sanitizeFrame } from './validate.js';
import { STATES, FIDGETS, PERSONALITIES, DEFAULT_PERSONALITY, reactionClip, stateLoop, } from './clips.js';
const FACE_KEYS = ['emotion', 'intensity', 'gaze', 'browRaise'];
const APP_KEYS = [...FACE_KEYS, 'character', 'facing', 'locomotion', 'speed', 'yaw', 'viseme', 'mouthOpen', 'gesture'];
const owners = new WeakMap();
const STOP_FADE = 0.2;
const CHAIN = 100;
function surface(error) {
    const host = globalThis;
    if (typeof host.reportError === 'function')
        host.reportError(error);
    else
        setTimeout(() => { throw error; }, 0);
}
function safely(call) {
    try {
        call();
    }
    catch (error) {
        surface(error);
    }
}
const ownState = (name) => typeof name === 'string' && Object.prototype.hasOwnProperty.call(STATES, name);
const STATE_FACE = {
    listening: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.6 },
    thinking: { emotion: 'thinking', intensity: 0.8, gaze: { x: 0, y: -0.35 }, browRaise: 0.3 },
    speaking: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.2 },
    waiting: { emotion: 'neutral', browRaise: 0 },
    sleeping: { emotion: 'sleepy', intensity: 1, gaze: { x: 0, y: 0.3 }, browRaise: 0 },
};
function reactionFaces(name, size) {
    const at = { x: 0, y: 0 };
    if (name === 'tryAgain') {
        return [
            [0, { emotion: 'neutral', intensity: 0.7, gaze: at, browRaise: 0.8 }],
            [0.55, { emotion: 'encouraging', intensity: 0.8, gaze: at, browRaise: 0.6 }],
        ];
    }
    if (size === 'small')
        return [[0, { emotion: 'neutral', intensity: 1, gaze: at, browRaise: 0.8 }]];
    if (size === 'medium')
        return [[0, { emotion: 'happy', intensity: 0.9, gaze: at, browRaise: 0.4 }]];
    return [[0, { emotion: 'excited', intensity: 1, gaze: at, browRaise: 0.7 }]];
}
const rankOf = (name, size) => name === 'correct' && size === 'big' ? 2 : 1;
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const envelope = (l) => smooth(Math.min(l.t / 0.4, (l.clip.dur - l.t) / 0.42));
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const CHANNELS = ['x', 'y', 'rot', 'rotY', 'rotX', 'z'];
function mix(a, b, t) {
    const out = {};
    for (const c of CHANNELS)
        out[c] = (a[c] ?? 0) + ((b[c] ?? 0) - (a[c] ?? 0)) * t;
    out.sx = (a.sx ?? 1) + ((b.sx ?? 1) - (a.sx ?? 1)) * t;
    out.sy = (a.sy ?? 1) + ((b.sy ?? 1) - (a.sy ?? 1)) * t;
    return out;
}
export function sampleTrack(keys, u, loop, snap = false) {
    if (!keys.length)
        return {};
    const first = keys[0];
    const last = keys[keys.length - 1];
    let a = last;
    let b = first;
    let from = last.at - 1;
    let to = first.at;
    if (loop) {
        u = ((u % 1) + 1) % 1;
        if (u >= last.at) {
            from = last.at;
            to = first.at + 1;
        }
    }
    else {
        u = Math.max(0, Math.min(1, u));
        if (u <= first.at) {
            a = { at: 0 };
            from = 0;
        }
        if (u >= last.at) {
            a = last;
            b = { at: 1 };
            from = last.at;
            to = 1;
        }
    }
    for (let i = 0; i < keys.length - 1; i++) {
        if (u >= keys[i].at && u < keys[i + 1].at) {
            a = keys[i];
            b = keys[i + 1];
            from = a.at;
            to = b.at;
        }
    }
    return mix(a, b, to - from <= 0 ? 1 : smooth(((u - from) / (to - from)) * (snap ? 1.3 : 1)));
}
const scale = (p, w, energy) => {
    const out = {};
    for (const c of CHANNELS)
        out[c] = (p[c] ?? 0) * w * (c === 'x' || c === 'y' ? energy : 1);
    out.sx = 1 + ((p.sx ?? 1) - 1) * w * energy;
    out.sy = 1 + ((p.sy ?? 1) - 1) * w * energy;
    return out;
};
const add = (out, t, p) => {
    const cur = out[t] ?? {};
    const next = {};
    for (const c of CHANNELS)
        next[c] = (cur[c] ?? 0) + (p[c] ?? 0);
    next.sx = (cur.sx ?? 1) * (p.sx ?? 1);
    next.sy = (cur.sy ?? 1) * (p.sy ?? 1);
    out[t] = next;
};
function perked(droop, ctx) {
    return droop < 0 ? droop * (PERSONALITIES[ctx.spec.slug]?.perk ?? 1) : droop;
}
function compile(channel, keys, ctx) {
    const three = !!ctx.solveArm;
    if (channel === 'nearArm' || channel === 'farArm') {
        if (!ctx.has(channel))
            return [];
        const sign = channel === 'farArm' ? 1 : -1;
        const reach = !three && channel === 'nearArm' ? ctx.spec.armReach : undefined;
        const share = reach === undefined ? 1 : Math.min(1, reach / Math.max(reach, ...keys.map((key) => key.up ?? 0)));
        return [[channel, keys.map((key) => ({
                    at: key.at,
                    ...(three
                        ? ctx.solveArm(channel, key.arm ?? (key.up ? { out: Math.max(0, key.up) } : 'rest'))
                        : reach !== undefined
                            ? { rot: sign * ((key.up ?? 0) > 0 ? key.up * share : (key.up ?? 0)), sx: 1, sy: 1, x: 0, y: key.y ?? 0 }
                            : { rot: sign * (key.up ?? 0), sx: (key.grow ?? 1) * (key.wide ?? 1), sy: key.grow ?? 1, x: sign * (key.tuck ?? 0), y: key.y ?? 0 }),
                }))]];
    }
    if (channel === 'ears') {
        return [['earL', -1], ['earR', 1]]
            .filter(([l]) => ctx.has(l))
            .map(([l, s]) => [l, keys.map((key) => ({ at: key.at, rot: s * perked(key.droop ?? 0, ctx) + (key.twist ?? 0) }))]);
    }
    const strip = (key) => {
        const { up: _u, arm: _a, droop: _d, twist: _t, grow: _g, wide: _w, tuck: _k, ...p } = key;
        if (!three) {
            delete p.rotY;
            delete p.rotX;
            delete p.z;
        }
        return p;
    };
    if (channel === 'head') {
        if (!ctx.has('head')) {
            return [['body', keys.map(strip).map((p) => ({ ...p, rot: (p.rot ?? 0) * 0.5, x: (p.x ?? 0) * 0.5, y: (p.y ?? 0) * 0.6, rotY: (p.rotY ?? 0) * 0.4, rotX: (p.rotX ?? 0) * 0.4 }))]];
        }
        const tight = ctx.spec.gestureFallback?.includes('nod');
        return [['head', keys.map(strip).map((p) => (tight ? { ...p, x: 0, y: Math.min(0, (p.y ?? 0) * 0.3), rot: (p.rot ?? 0) * 0.5, rotX: (p.rotX ?? 0) * 0.4 } : p))]];
    }
    if (channel === 'torso') {
        if (!three)
            return [];
        const poses = keys.map(strip);
        const legs = ['nearLeg', 'farLeg'].filter((l) => ctx.has(l));
        return [
            ['torso', poses],
            ...legs.map((l) => [l, poses.map((p) => ({ at: p.at, rotX: -(p.rotX ?? 0) }))]),
        ];
    }
    if (channel !== 'body' && !ctx.has(channel))
        return [];
    return [[channel, keys.map(strip)]];
}
export class Performer {
    constructor(actor, opts = {}) {
        this.layers = [];
        this.compiled = new WeakMap();
        this.current = 'idle';
        this.queued = null;
        this.gesture = null;
        this.depth = 0;
        this.sending = false;
        this.outbox = [];
        this.faceDue = false;
        this.poseDue = false;
        this.stopDue = false;
        this.faceNow = false;
        this.worn = null;
        this.stillSince = 0;
        this.stillLayer = null;
        this.held = false;
        this.idleFor = 0;
        this.nextFidget = 0;
        this.lastFidget = '';
        this.dozing = false;
        this.reduced = false;
        this.stillTimer = null;
        this.baseFace = null;
        this.slug = '';
        this.dead = false;
        this.shutFor = 0;
        this.secondBlink = 0;
        this.phase = 0;
        this.shut = false;
        this.raised = new Set();
        this.duck = 1;
        this.stretched = new Map();
        this.actor = actor;
        this.opts = opts;
        this.rand = seeded(opts.seed ?? 1);
        this.nextFidget = this.gap();
        this.blinkRand = seeded((opts.seed ?? 1) ^ 0x5bd1e995);
        this.blinkIn = 1 + this.blinkRand() * 3;
        this.slug = actor.goal?.character ?? '';
        owners.set(actor, this);
        actor.setPoseSource(this);
    }
    get state() {
        return this.current;
    }
    get paused() {
        return this.held;
    }
    get playing() {
        return this.layers.find((l) => (l.kind === 'react' || l.kind === 'fidget') && !l.out)?.name ?? null;
    }
    get eyesShut() {
        return this.shut;
    }
    get front() {
        return this.raised;
    }
    get dozingOff() {
        return this.dozing;
    }
    get personality() {
        const slug = this.slug || this.actor.goal?.character || '';
        return { ...(PERSONALITIES[slug] ?? DEFAULT_PERSONALITY), ...this.opts.personality };
    }
    setState(name) {
        this.change(() => {
            if (this.dead)
                return;
            if (name !== 'idle' && !ownState(name)) {
                this.opts.onInvalidFrame?.({ channel: 'state', value: name, kept: this.current });
                return;
            }
            this.wake();
            if (name === this.current)
                return;
            const prev = this.current;
            this.current = name;
            for (const l of this.layers)
                if (l.kind === 'state' || l.kind === 'accent')
                    l.out = true;
            if (this.reduced)
                this.layers = this.layers.filter((l) => !l.out);
            const p = this.personality;
            if (prev !== 'idle' && !this.reduced)
                this.push('accent', `${prev}.exit`, STATES[prev].exit, false, 0.05, 0.2);
            if (name !== 'idle') {
                const s = STATES[name];
                const loop = stateLoop(name, this.slug);
                const fade = loop.fade ?? 1;
                this.push('state', name, loop, true, s.fadeIn * p.tempo * fade, s.fadeOut * fade);
                if (!this.reduced && prev === 'idle')
                    this.push('accent', `${name}.enter`, s.enter, false, 0.05, 0.2);
            }
            this.showFace();
            this.poseDue = true;
        });
    }
    react(name, opts = {}) {
        this.change(() => {
            if (this.dead)
                return;
            const onEnd = opts.onEnd;
            if (name !== 'correct' && name !== 'tryAgain') {
                this.opts.onInvalidFrame?.({ channel: 'reaction', value: name, kept: this.playing });
                this.tell(onEnd, 'dropped');
                return;
            }
            let size = opts.size ?? 'medium';
            if (size !== 'small' && size !== 'medium' && size !== 'big') {
                this.opts.onInvalidFrame?.({ channel: 'size', value: size, kept: 'medium' });
                size = 'medium';
            }
            this.wake();
            const rank = rankOf(name, size);
            const busy = this.layers.find((l) => l.kind === 'react' && !l.out);
            if (busy) {
                const same = busy.name === `${name}.${size}`;
                if (rank < busy.rank)
                    return this.enqueue(name, size, onEnd);
                if (same && busy.t / busy.clip.dur < 0.6)
                    return this.tell(onEnd, 'dropped');
                if (same)
                    return this.enqueue(name, size, onEnd);
                this.end(busy, 'interrupted');
                this.dropQueued();
            }
            this.start(name, size, onEnd);
        });
    }
    playGesture(g, opts = {}) {
        this.change(() => {
            if (this.dead)
                return;
            if (!isKnownGesture(g)) {
                this.post(() => this.actor.playGesture(g, opts));
                return;
            }
            this.wake();
            for (const l of this.layers)
                if (l.kind === 'react' && !l.out)
                    this.end(l, 'interrupted');
            this.dropQueued();
            this.clearStill();
            if (this.gesture)
                this.report(this.gesture, 'interrupted');
            const held = { g, opts, wait: this.reduced ? 0 : 0.14, running: false, told: false };
            this.gesture = held;
            if (this.reduced)
                this.post(() => this.runGesture(held));
            this.showFace();
        });
    }
    stop() {
        this.change(() => {
            if (this.dead)
                return;
            this.idleFor = 0;
            if (this.dozing) {
                this.keepAppFace();
                this.dozing = false;
            }
            for (const l of this.layers) {
                if (l.kind === 'react' && !l.out)
                    this.end(l, 'interrupted');
                l.out = true;
                l.fadeOut = Math.min(l.fadeOut, STOP_FADE);
            }
            if (this.reduced || this.held) {
                this.layers = [];
                this.duck = 1;
            }
            this.current = 'idle';
            this.clearStill();
            this.dropQueued();
            if (this.gesture) {
                this.report(this.gesture, 'interrupted');
                this.gesture = null;
            }
            this.extraFace = undefined;
            this.stopDue = true;
            this.poseDue = true;
            this.faceNow = true;
            this.showFace();
        });
    }
    setFace(face) {
        this.change(() => {
            if (this.dead)
                return;
            this.wake();
            const given = {};
            for (const k of [...FACE_KEYS, 'yaw']) {
                if (face[k] !== undefined && face[k] !== null)
                    Object.assign(given, { [k]: face[k] });
            }
            if (given.gaze)
                given.gaze = { ...given.gaze };
            if (this.baseFace) {
                const { yaw: _, ...saved } = sanitizeFrame(given, { ...this.actor.goal, ...this.baseFace });
                Object.assign(this.baseFace, saved);
            }
            safely(() => this.actor.apply(given));
        });
    }
    get face() {
        const goal = this.actor.goal;
        const base = this.baseFace ?? goal ?? {};
        return {
            emotion: base.emotion ?? 'neutral',
            intensity: base.intensity ?? 1,
            gaze: { ...(base.gaze ?? { x: 0, y: 0 }) },
            browRaise: base.browRaise ?? 0,
            yaw: goal?.yaw ?? 0,
        };
    }
    pause() {
        this.change(() => {
            if (this.held || this.dead)
                return;
            this.held = true;
            this.clearStill();
            safely(() => this.actor.pause?.());
        });
    }
    resume() {
        this.change(() => {
            if (!this.held)
                return;
            this.held = false;
            safely(() => this.actor.resume?.());
            if (this.dead || this.held)
                return;
            if (this.reduced)
                this.holdStill();
            this.showFace();
            this.poseDue = true;
        });
    }
    wake() {
        this.change(() => {
            if (this.dead)
                return;
            this.idleFor = 0;
            this.nextFidget = this.gap();
            for (const l of this.layers)
                if (l.kind === 'fidget')
                    l.out = true;
            if (this.dozing) {
                this.keepAppFace();
                this.dozing = false;
                for (const l of this.layers)
                    if (l.name === 'doze')
                        l.out = true;
                if (!this.reduced)
                    this.push('accent', 'sleeping.exit', STATES.sleeping.exit, false, 0.05, 0.2);
                this.showFace();
            }
        });
    }
    destroy() {
        this.change(() => {
            if (this.dead)
                return;
            for (const l of this.layers)
                if (l.kind === 'react')
                    this.end(l, 'interrupted');
            this.dropQueued();
            if (this.gesture?.running === false) {
                this.report(this.gesture, 'interrupted');
                this.gesture = null;
            }
            this.clearStill();
            const base = this.baseFace;
            const owner = owners.get(this.actor);
            const wasHeld = this.held;
            this.layers = [];
            this.current = 'idle';
            this.dozing = false;
            this.held = false;
            this.baseFace = null;
            this.faceDue = this.poseDue = false;
            this.dead = true;
            if (wasHeld && !(owner !== this && owner?.held))
                safely(() => this.actor.resume?.());
            if (owner !== this && owner) {
                if (base) {
                    if (owner.baseFace)
                        owner.baseFace = base;
                    else
                        safely(() => this.actor.apply(base));
                }
                return;
            }
            owners.delete(this.actor);
            if (base)
                safely(() => this.actor.apply(base));
            safely(() => this.actor.setPoseSource(null));
        });
    }
    tick(dt, ctx) {
        if (this.dead)
            return {};
        this.change(() => this.advance(this.held ? 0 : dt, ctx));
        if (this.dead)
            return {};
        this.tickBlink(this.held ? 0 : dt, ctx);
        return this.reduced ? this.still(ctx) : this.compose(ctx);
    }
    advance(dt, ctx) {
        if (ctx.spec.slug !== this.slug) {
            this.slug = ctx.spec.slug;
            this.compiled = new WeakMap();
            for (const l of this.layers) {
                if (l.kind === 'state' && l.name !== 'doze')
                    l.clip = stateLoop(l.name, this.slug);
            }
        }
        if (ctx.reduced !== this.reduced)
            this.setReduced(ctx.reduced);
        if (this.reduced)
            return;
        this.tickGesture(dt, ctx);
        this.tickIdle(dt, ctx);
        let ended = false;
        for (const l of this.layers) {
            l.t += dt * (l.kind === 'state' || l.kind === 'accent' ? l.rate : 1);
            l.fade = l.out
                ? l.fade - dt / Math.max(0.01, l.fadeOut)
                : Math.min(1, l.fade + dt / Math.max(0.01, l.fadeIn));
            if (!l.loop && l.t >= l.clip.dur && !l.out) {
                this.end(l, 'done');
                l.fade = 0;
                ended = true;
            }
        }
        this.layers = this.layers.filter((l) => !(l.out && l.fade <= 0));
        if (ended)
            this.afterEnd();
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        if (react && this.facePhase(react) !== this.phase)
            this.showFace();
    }
    setReduced(on) {
        this.reduced = on;
        if (on) {
            this.layers = this.layers.filter((l) => !l.out && (l.kind === 'react' || (l.kind === 'state' && l.name !== 'doze')));
            this.dozing = false;
            if (!this.held)
                this.holdStill();
            const waiting = this.gesture;
            if (waiting && !waiting.running)
                this.post(() => this.runGesture(waiting));
        }
        else
            this.clearStill();
        this.showFace();
    }
    change(update) {
        this.depth++;
        try {
            update();
        }
        finally {
            if (--this.depth === 0)
                this.callOut();
        }
    }
    post(call) {
        this.outbox.push(call);
    }
    tell(onEnd, how) {
        if (onEnd)
            this.post(() => onEnd(how));
    }
    report(held, how) {
        if (held.told)
            return;
        held.told = true;
        const onEnd = held.opts.onEnd;
        if (onEnd)
            this.post(() => onEnd(how));
    }
    callOut() {
        if (this.stopDue) {
            this.stopDue = false;
            if (!this.dead)
                safely(() => this.actor.stopGesture?.());
        }
        if (this.faceDue) {
            this.faceDue = false;
            const extra = this.extraFace;
            this.extraFace = undefined;
            safely(() => this.applyFace(extra));
        }
        if (this.poseDue) {
            this.poseDue = false;
            if (!this.dead)
                safely(() => this.actor.refreshPose());
        }
        if (this.sending)
            return;
        this.sending = true;
        for (let sent = 0; this.outbox.length; sent++) {
            if (sent === CHAIN) {
                setTimeout(() => this.change(() => { }), 0);
                break;
            }
            safely(this.outbox.shift());
        }
        this.sending = false;
    }
    facePhase(l) {
        const [name, size] = l.name.split('.');
        const u = this.reduced ? 1 : l.t / l.clip.dur;
        return reactionFaces(name, size).reduce((n, [at], i) => (u >= at ? i : n), 0);
    }
    tickBlink(dt, ctx) {
        const asleep = this.reduced
            ? this.current === 'sleeping' || this.dozing
            : this.layers.some((l) => (l.name === 'sleeping' || l.name === 'doze') && !l.out && l.fade > 0.55);
        const nod = this.layers.find((l) => l.name === 'correct.small' && !l.out);
        const u = nod && !this.reduced ? nod.t / nod.clip.dur : 0;
        let blinking = false;
        if (ctx.blink && !this.reduced) {
            const style = blinkStyle(ctx.frame.emotion);
            this.shutFor = Math.max(0, this.shutFor - dt);
            if (this.secondBlink > 0 && (this.secondBlink -= dt) <= 0)
                this.shutFor = style.dur;
            this.blinkIn -= dt;
            if (this.blinkIn <= 0) {
                this.shutFor = style.dur;
                if (this.blinkRand() < style.doubleChance)
                    this.secondBlink = style.dur * 2 + 0.09;
                this.blinkIn = style.minGap + this.blinkRand() * (style.maxGap - style.minGap);
            }
            blinking = this.shutFor > 0;
        }
        this.shut = asleep || (u > 0.32 && u < 0.62) || blinking;
    }
    compose(ctx) {
        const out = {};
        const { energy, ease } = this.personality;
        const wantFront = new Set();
        const moving = ctx.frame.locomotion !== 'idle';
        const used = new Map();
        let busy = 0;
        const weighed = this.layers.map((l) => {
            let w = smooth(l.fade);
            if (l.kind === 'react')
                busy = Math.max(busy, w * envelope(l));
            return { l, w, tracks: this.tracks(l.clip, ctx) };
        });
        for (const { l, w, tracks } of weighed) {
            if (l.kind !== 'react')
                continue;
            const env = w * envelope(l);
            for (const [target] of tracks)
                used.set(target, Math.max(used.get(target) ?? 0, env));
        }
        const gestureOn = this.gesture !== null || ctx.frame.gesture !== null;
        for (const { l, w, tracks } of weighed) {
            const under = l.kind !== 'react';
            if (w > 0.3)
                for (const arm of l.clip.front ?? [])
                    wantFront.add(arm);
            for (const [target, keys] of tracks) {
                if (moving && /Arm$|Leg$/.test(target))
                    continue;
                let k = w;
                if (under)
                    k *= (used.has(target) ? 1 - used.get(target) : 1 - 0.6 * busy) * (gestureOn ? this.duck : 1);
                if (k <= 0)
                    continue;
                const u = l.t / l.clip.dur;
                const angle = /Arm$|^ear|^tail/.test(target);
                add(out, target, scale(sampleTrack(keys, u, l.loop, ease === 'snap'), k, angle ? 1 : energy));
            }
        }
        this.raise(wantFront, out, gestureOn, ctx);
        return out;
    }
    raise(want, out, gestureOn, ctx) {
        this.raised.clear();
        if (gestureOn || ctx.spec.armReach !== undefined)
            return;
        for (const arm of want) {
            if (Math.abs(out[arm]?.rot ?? 0) > 32)
                this.raised.add(arm);
        }
    }
    tickGesture(dt, ctx) {
        const g = this.gesture;
        if (g) {
            this.duck = Math.max(0, this.duck - dt / 0.12);
            if (!g.running) {
                g.wait -= dt;
                if (g.wait <= 0)
                    this.post(() => this.runGesture(g));
            }
        }
        else if (ctx.frame.gesture === null) {
            this.duck = Math.min(1, this.duck + dt / 0.25);
        }
    }
    runGesture(held) {
        if (this.gesture !== held || held.running)
            return;
        held.running = true;
        this.actor.playGesture(held.g, {
            onEnd: (how) => this.change(() => {
                if (this.gesture === held)
                    this.gesture = null;
                this.report(held, how);
            }),
        });
    }
    tickIdle(dt, ctx) {
        const idle = this.opts.idle;
        if (idle === false || dt <= 0)
            return;
        const app = !!ctx.busy || ctx.frame.gesture !== null || ctx.frame.locomotion !== 'idle' ||
            ctx.frame.viseme !== 'rest' || (this.dozing && this.appChanged());
        if (app && (this.idleFor > 0 || this.dozing))
            this.wake();
        if (app || this.current !== 'idle' || this.gesture || this.layers.some((l) => l.kind === 'react'))
            return;
        this.idleFor += dt;
        if (this.dozing)
            return;
        if (this.idleFor >= (idle?.sleep ?? 45)) {
            this.dozing = true;
            this.worn = null;
            this.push('state', 'doze', STATES.sleeping.loop, true, 2.5, 0.3);
            this.showFace();
            return;
        }
        this.nextFidget -= dt;
        if (this.nextFidget > 0 || this.layers.some((l) => l.kind === 'fidget'))
            return;
        const second = this.idleFor >= (idle?.second ?? 15) && this.rand() < 0.6;
        const pool = FIDGETS[second ? 2 : 1].filter((f) => f.name !== this.lastFidget && this.tracks(f.clip, ctx).length);
        const f = pool[Math.floor(this.rand() * pool.length)];
        this.nextFidget = this.gap();
        if (!f)
            return;
        this.lastFidget = f.name;
        const side = this.rand() < 0.5 ? -1 : 1;
        const clip = side < 0 ? mirror(f.clip) : f.clip;
        this.push('fidget', f.name, clip, false, 0.05, 0.2);
        if (f.gaze)
            this.showFace({ gaze: { x: f.gaze.x * side, y: f.gaze.y } });
    }
    appChanged() {
        const goal = this.actor.goal;
        if (!goal)
            return false;
        if (!this.worn) {
            this.worn = { ...goal, gaze: { ...goal.gaze } };
            return false;
        }
        const worn = this.worn;
        return APP_KEYS.some((k) => JSON.stringify(goal[k]) !== JSON.stringify(worn[k]));
    }
    keepAppFace() {
        const goal = this.actor.goal;
        const worn = this.worn;
        this.worn = null;
        if (!goal || !worn || !this.baseFace)
            return;
        for (const k of FACE_KEYS) {
            if (JSON.stringify(goal[k]) !== JSON.stringify(worn[k]))
                Object.assign(this.baseFace, { [k]: goal[k] });
        }
    }
    gap() {
        return 3 + this.rand() * 4;
    }
    push(kind, name, clip, loop, fadeIn, fadeOut, rank = 0, onEnd) {
        const tempo = this.personality.tempo;
        const stretched = kind === 'state' ? clip : this.stretch(clip, tempo);
        this.layers.push({ kind, name, clip: stretched, loop, t: 0, fade: 0, fadeIn, fadeOut, out: false, rate: kind === 'state' ? 1 / tempo : 1, rank, onEnd });
        if (!loop)
            this.layers[this.layers.length - 1].fade = 1;
    }
    stretch(clip, tempo) {
        let by = this.stretched.get(clip);
        if (!by)
            this.stretched.set(clip, (by = new Map()));
        let c = by.get(tempo);
        if (!c)
            by.set(tempo, (c = { ...clip, dur: clip.dur * tempo }));
        return c;
    }
    tracks(clip, ctx) {
        let by = this.compiled.get(clip);
        if (!by)
            this.compiled.set(clip, (by = new Map()));
        const key = ctx.solveArm ? '3d' : '2d';
        let t = by.get(key);
        if (!t) {
            t = Object.keys(clip.ch).flatMap((c) => compile(c, clip.ch[c], ctx));
            by.set(key, t);
        }
        return t;
    }
    start(name, size, onEnd) {
        const clip = reactionClip(name, size, this.personality, this.slug);
        for (const l of this.layers)
            if (l.kind === 'fidget')
                l.out = true;
        this.push('react', `${name}.${size}`, clip, false, 0.05, 0.18, rankOf(name, size), onEnd);
        this.showFace();
        if (this.held)
            return;
        if (this.reduced)
            this.holdStill();
        this.poseDue = true;
    }
    end(l, how) {
        l.out = true;
        const onEnd = l.onEnd;
        l.onEnd = undefined;
        this.tell(onEnd, how);
        if (this.reduced)
            this.layers = this.layers.filter((x) => x !== l);
    }
    enqueue(name, size, onEnd) {
        this.dropQueued();
        this.queued = { name, size, onEnd };
    }
    dropQueued() {
        const queued = this.queued;
        this.queued = null;
        this.tell(queued?.onEnd, 'dropped');
    }
    afterEnd() {
        if (this.layers.some((l) => l.kind === 'react' && !l.out))
            return;
        const q = this.queued;
        this.queued = null;
        if (q)
            this.start(q.name, q.size, q.onEnd);
        else
            this.showFace();
    }
    showFace(extra) {
        this.faceDue = true;
        if (extra)
            this.extraFace = extra;
    }
    applyFace(extra) {
        const now = this.faceNow;
        this.faceNow = false;
        if (this.opts.face === false || this.dead || (this.held && !now))
            return;
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        let want = null;
        if (react) {
            const [name, size] = react.name.split('.');
            this.phase = this.facePhase(react);
            want = reactionFaces(name, size)[this.phase][1];
        }
        else if (this.current !== 'idle')
            want = STATE_FACE[this.current];
        else if (this.dozing)
            want = STATE_FACE.sleeping;
        else
            want = extra ?? null;
        const goal = this.actor.goal;
        if (want) {
            if (!this.baseFace && goal) {
                this.baseFace = { emotion: goal.emotion, intensity: goal.intensity, gaze: { ...goal.gaze }, browRaise: goal.browRaise };
            }
            this.actor.apply({ ...this.baseFace, ...want });
        }
        else if (this.baseFace) {
            const base = this.baseFace;
            this.baseFace = null;
            this.actor.apply(base);
        }
    }
    still(ctx) {
        const out = {};
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        const top = react ?? this.layers.find((l) => l.kind === 'state' && !l.out);
        if (!top)
            return out;
        const u = top.loop ? 0 : (top.clip.still ?? 0.5);
        const wantFront = new Set(top.clip.front ?? []);
        for (const [target, keys] of this.tracks(top.clip, ctx)) {
            const p = sampleTrack(keys, u, top.loop);
            if (react && target === 'body')
                continue;
            add(out, target, p);
        }
        this.raise(wantFront, out, false, ctx);
        return out;
    }
    holdStill() {
        this.clearStill();
        const l = this.layers.find((x) => x.kind === 'react' && !x.out);
        if (!l)
            return;
        this.stillLayer = l;
        this.stillSince = performance.now();
        this.stillTimer = setTimeout(() => this.change(() => {
            this.stillTimer = null;
            this.end(l, 'done');
            this.afterEnd();
            this.poseDue = true;
        }), Math.max(0, l.clip.dur - l.t) * 1000);
    }
    clearStill() {
        if (!this.stillTimer)
            return;
        clearTimeout(this.stillTimer);
        this.stillTimer = null;
        const l = this.stillLayer;
        l.t = Math.min(l.clip.dur, l.t + (performance.now() - this.stillSince) / 1000);
    }
}
function mirror(clip) {
    const flip = (keys) => keys.map((k) => ({ ...k, ...(k.rot !== undefined && { rot: -k.rot }), ...(k.x !== undefined && { x: -k.x }), ...(k.rotY !== undefined && { rotY: -k.rotY }), ...(k.twist !== undefined && { twist: -k.twist }) }));
    const ch = {};
    for (const c of Object.keys(clip.ch)) {
        const to = c === 'nearArm' ? 'farArm' : c === 'farArm' ? 'nearArm' : c === 'nearLeg' ? 'farLeg' : c === 'farLeg' ? 'nearLeg' : c;
        ch[to] = flip(clip.ch[c]);
    }
    return { ...clip, ch };
}
