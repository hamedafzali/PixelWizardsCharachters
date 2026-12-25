/**
 * The performance layer: looping states, graded reactions and idle variety,
 * over either renderer.
 *
 * ```ts
 * const show = new Performer(rig, { seed: 7 })   // rig or ThreeActor
 * show.setState('listening')
 * show.react('correct', { size: 'big' })
 * show.pause(); show.resume()
 * ```
 *
 * It owns no animation loop. The renderer's own clock ticks it and composes
 * what it returns with posture, breathing, gait and the motion engine, so soft
 * parts follow through for free and nothing drifts. Every change of clip is a
 * crossfade of weights, which is why nothing can jump: a loop wraps onto its
 * own first key, and a one-shot starts and ends at rest.
 */
import { blinkStyle } from './micro.js';
import { STATES, FIDGETS, PERSONALITIES, DEFAULT_PERSONALITY, reactionClip, stateLoop, } from './clips.js';
const STATE_FACE = {
    listening: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.6 },
    thinking: { emotion: 'thinking', intensity: 0.8, gaze: { x: 0, y: -0.35 }, browRaise: 0.3 },
    speaking: { emotion: 'neutral', gaze: { x: 0, y: 0 }, browRaise: 0.2 },
    waiting: { emotion: 'neutral', browRaise: 0 },
    sleeping: { emotion: 'sleepy', intensity: 1, gaze: { x: 0, y: 0.3 }, browRaise: 0 },
};
/** The faces of a reaction, each from a share of its length onwards. */
function reactionFaces(name, size) {
    const at = { x: 0, y: 0 };
    if (name === 'tryAgain') {
        // Attentive first, then "go on". Never a sad or a startled face.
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
/** Higher wins. Feedback replaces other feedback; a big one is left to finish. */
const rankOf = (name, size) => name === 'correct' && size === 'big' ? 2 : 1;
/** A small, fast, seedable generator (mulberry32). */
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
/** How much of the stage a reaction holds: eased in and out, so a raised arm under it can travel. */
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
/**
 * One track at clip time `u`. A loop wraps from its last key to its first; a
 * one-shot has rest at both ends whether or not it says so.
 */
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
    // Snapping: there in the first three quarters of the segment, then held.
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
/** Upward perk, limited for ears that stand close together. */
function perked(droop, ctx) {
    return droop < 0 ? droop * (PERSONALITIES[ctx.spec.slug]?.perk ?? 1) : droop;
}
/** An authored track as one pose track per rig target, for this body and renderer. */
function compile(channel, keys, ctx) {
    const three = !!ctx.solveArm;
    if (channel === 'nearArm' || channel === 'farArm') {
        if (!ctx.has(channel))
            return [];
        const sign = channel === 'farArm' ? 1 : -1;
        return [[channel, keys.map((key) => ({
                    at: key.at,
                    ...(three
                        ? ctx.solveArm(channel, key.arm ?? (key.up ? { out: Math.max(0, key.up) } : 'rest'))
                        : { rot: sign * (key.up ?? 0), sx: (key.grow ?? 1) * (key.wide ?? 1), sy: key.grow ?? 1, x: sign * (key.tuck ?? 0), y: key.y ?? 0 }),
                }))]];
    }
    if (channel === 'ears') {
        return [['earL', -1], ['earR', 1]]
            .filter(([l]) => ctx.has(l))
            .map(([l, s]) => [l, keys.map((key) => ({ at: key.at, rot: s * perked(key.droop ?? 0, ctx) + (key.twist ?? 0) }))]);
    }
    // The drawing has no depth: rotY would squash it like a card flip and the
    // pitch and z are ignored anyway.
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
        // No neck: the whole body says it, more quietly.
        if (!ctx.has('head')) {
            return [['body', keys.map(strip).map((p) => ({ ...p, rot: (p.rot ?? 0) * 0.5, x: (p.x ?? 0) * 0.5, y: (p.y ?? 0) * 0.6, rotY: (p.rotY ?? 0) * 0.4, rotX: (p.rotX ?? 0) * 0.4 }))]];
        }
        // A character that cannot nod (a head tucked behind a shell) keeps it small.
        const tight = ctx.spec.gestureFallback?.includes('nod');
        return [['head', keys.map(strip).map((p) => (tight ? { ...p, x: 0, y: Math.min(0, (p.y ?? 0) * 0.3), rot: (p.rot ?? 0) * 0.5, rotX: (p.rotX ?? 0) * 0.4 } : p))]];
    }
    if (channel === 'torso') {
        if (!three)
            return [];
        const poses = keys.map(strip);
        const legs = ['nearLeg', 'farLeg'].filter((l) => ctx.has(l));
        // Legs hang from the torso: pitch them back so the feet stay put.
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
        this.face = 0;
        this.shut = false;
        this.raised = new Set();
        this.duck = 1;
        this.stretched = new Map();
        this.actor = actor;
        this.opts = opts;
        this.rand = seeded(opts.seed ?? 1);
        this.nextFidget = this.gap();
        // Its own stream: idle choices differ by body, and blinks must not.
        this.blinkRand = seeded((opts.seed ?? 1) ^ 0x5bd1e995);
        this.blinkIn = 1 + this.blinkRand() * 3;
        this.slug = actor.goal?.character ?? '';
        actor.setPoseSource(this);
    }
    get state() {
        return this.current;
    }
    get paused() {
        return this.held;
    }
    /** The reaction or fidget playing now, if any. */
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
    /** Enter a looping state, or `'idle'` to leave whichever is playing. */
    setState(name) {
        if (this.dead)
            return;
        this.wake();
        if (name === this.current)
            return;
        const prev = this.current;
        this.current = name;
        for (const l of this.layers)
            if (l.kind === 'state' || l.kind === 'accent')
                l.out = true;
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
        this.actor.refreshPose();
    }
    /** A one-shot answer to what just happened. */
    react(name, opts = {}) {
        // As a destroyed renderer: nothing is called, so a chain ends here.
        if (this.dead)
            return;
        this.wake();
        const size = opts.size ?? 'medium';
        const rank = rankOf(name, size);
        const busy = this.layers.find((l) => l.kind === 'react' && !l.out);
        if (busy) {
            const same = busy.name === `${name}.${size}`;
            if (rank < busy.rank)
                return this.enqueue(name, size, opts.onEnd);
            // A child hammering one button: let it finish rather than stutter.
            if (same && busy.t / busy.clip.dur < 0.6)
                return opts.onEnd?.('dropped');
            if (same)
                return this.enqueue(name, size, opts.onEnd);
            this.end(busy, 'interrupted');
            // Its onEnd may have destroyed the performer; so below.
            if (this.dead)
                return;
        }
        this.start(name, size, opts.onEnd);
    }
    /** A library gesture, with the performance stepping out of its way first. */
    playGesture(g, opts = {}) {
        if (this.dead)
            return;
        this.wake();
        for (const l of this.layers)
            if (l.kind === 'react' && !l.out)
                this.end(l, 'interrupted');
        if (this.dead)
            return;
        this.gesture?.opts.onEnd?.('interrupted');
        if (this.dead)
            return;
        this.gesture = { g, opts, wait: this.reduced ? 0 : 0.14, running: false };
        if (this.reduced)
            this.runGesture();
    }
    /**
     * Freeze the whole character where it is: loops and reactions, and through
     * the renderer its blinks, breathing, gestures and speech.
     */
    pause() {
        if (this.held || this.dead)
            return;
        this.held = true;
        this.actor.pause?.();
        if (this.stillTimer) {
            clearTimeout(this.stillTimer);
            this.stillTimer = null;
        }
    }
    resume() {
        if (!this.held)
            return;
        this.held = false;
        this.actor.resume?.();
        if (this.reduced)
            this.holdStill();
        this.showFace();
        this.actor.refreshPose();
    }
    /** The child did something: idle variety starts over from the beginning. */
    wake() {
        this.idleFor = 0;
        this.nextFidget = this.gap();
        for (const l of this.layers)
            if (l.kind === 'fidget')
                l.out = true;
        if (this.dozing) {
            this.dozing = false;
            for (const l of this.layers)
                if (l.name === 'doze')
                    l.out = true;
            if (!this.reduced)
                this.push('accent', 'sleeping.exit', STATES.sleeping.exit, false, 0.05, 0.2);
            this.showFace();
        }
    }
    /** Detach and put the face back. */
    destroy() {
        if (this.dead)
            return;
        // Reported last, once this is taken down: what they ask for is ignored.
        const cut = this.layers.flatMap((l) => (l.kind === 'react' && l.onEnd ? [l.onEnd] : []));
        const queued = this.queued?.onEnd;
        // A gesture still waiting its turn never reached the renderer, which
        // reports the running ones itself.
        const waiting = this.gesture?.running === false ? this.gesture.opts.onEnd : undefined;
        if (waiting)
            this.gesture = null;
        this.queued = null;
        this.layers = [];
        this.current = 'idle';
        this.dozing = false;
        this.clearStill();
        if (this.held)
            this.actor.resume?.();
        this.held = false;
        this.showFace();
        this.dead = true;
        this.actor.setPoseSource(null);
        for (const onEnd of cut)
            onEnd('interrupted');
        queued?.('dropped');
        waiting?.('interrupted');
    }
    // ---------------------------------------------------------------- clock ---
    tick(dt, ctx) {
        if (ctx.spec.slug !== this.slug) {
            this.slug = ctx.spec.slug;
            this.compiled = new WeakMap();
            for (const l of this.layers) {
                if (l.kind === 'state' && l.name !== 'doze')
                    l.clip = stateLoop(l.name, this.slug);
            }
        }
        if (ctx.reduced !== this.reduced) {
            this.reduced = ctx.reduced;
            if (this.reduced)
                this.layers = this.layers.filter((l) => l.kind === 'state');
        }
        if (this.held)
            dt = 0;
        this.tickBlink(dt, ctx);
        if (this.reduced)
            return this.still(ctx);
        this.tickGesture(dt, ctx);
        this.tickIdle(dt, ctx);
        let ended = false;
        for (const l of this.layers) {
            l.t += dt * (l.kind === 'state' || l.kind === 'accent' ? l.rate : 1);
            l.fade = l.out
                ? l.fade - dt / Math.max(0.01, l.fadeOut)
                : Math.min(1, l.fade + dt / Math.max(0.01, l.fadeIn));
            if (!l.loop && l.t >= l.clip.dur && !l.out) {
                l.out = true;
                l.fade = 0;
                ended = true;
                this.report(l, 'done');
            }
        }
        this.layers = this.layers.filter((l) => !(l.out && l.fade <= 0));
        if (ended)
            this.afterEnd();
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        if (react && this.facePhase(react) !== this.face)
            this.showFace();
        return this.compose(ctx);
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
        // The quick acknowledgement closes its eyes at the bottom of the nod.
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
        // A walk owns the limbs; a performance on top would fight it.
        const moving = ctx.frame.locomotion !== 'idle';
        // How much of each target the reactions are using, so loops can make room.
        const used = new Map();
        let busy = 0;
        const weighed = this.layers.map((l) => {
            let w = smooth(l.fade);
            // A one-shot cut off mid-air fades; one playing through needs no ramp.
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
                // A loop hands a shared part over once, not twice, or a raised arm lurches.
                if (under)
                    k *= (used.has(target) ? 1 - used.get(target) : 1 - 0.6 * busy) * (gestureOn ? this.duck : 1);
                if (k <= 0)
                    continue;
                const u = l.t / l.clip.dur;
                const angle = /Arm$|^ear|^tail/.test(target);
                add(out, target, scale(sampleTrack(keys, u, l.loop, ease === 'snap'), k, angle ? 1 : energy));
            }
        }
        this.raise(wantFront, out, gestureOn);
        return out;
    }
    /** In front only once the arm is clear of hanging, so it never pops at rest. */
    raise(want, out, gestureOn) {
        this.raised.clear();
        if (gestureOn)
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
                    this.runGesture();
            }
        }
        else if (ctx.frame.gesture === null) {
            this.duck = Math.min(1, this.duck + dt / 0.25);
        }
    }
    runGesture() {
        const g = this.gesture;
        if (!g || g.running)
            return;
        g.running = true;
        this.actor.playGesture(g.g, {
            onEnd: (how) => {
                if (this.gesture === g)
                    this.gesture = null;
                g.opts.onEnd?.(how);
            },
        });
    }
    tickIdle(dt, ctx) {
        const idle = this.opts.idle;
        if (idle === false || dt <= 0)
            return;
        if (this.current !== 'idle' || this.gesture || ctx.frame.gesture || ctx.frame.locomotion !== 'idle' ||
            ctx.frame.viseme !== 'rest' || this.layers.some((l) => l.kind === 'react'))
            return;
        this.idleFor += dt;
        if (this.dozing)
            return;
        if (this.idleFor >= (idle?.sleep ?? 45)) {
            this.dozing = true;
            this.push('state', 'doze', STATES.sleeping.loop, true, 2.5, 0.3);
            this.showFace();
            return;
        }
        this.nextFidget -= dt;
        if (this.nextFidget > 0 || this.layers.some((l) => l.kind === 'fidget'))
            return;
        const second = this.idleFor >= (idle?.second ?? 15) && this.rand() < 0.6;
        // Only what this body can show, and never the same one twice running.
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
    // ------------------------------------------------------------ internals ---
    gap() {
        return 3 + this.rand() * 4;
    }
    push(kind, name, clip, loop, fadeIn, fadeOut, rank = 0, onEnd) {
        const tempo = this.personality.tempo;
        // Reactions, accents and fidgets take their tempo from their length.
        const stretched = kind === 'state' ? clip : this.stretch(clip, tempo);
        this.layers.push({ kind, name, clip: stretched, loop, t: 0, fade: 0, fadeIn, fadeOut, out: false, rate: kind === 'state' ? 1 / tempo : 1, rank, onEnd });
        // A one-shot starts at rest, so it needs no ramp of its own.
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
        this.actor.refreshPose();
    }
    end(l, how) {
        l.out = true;
        this.report(l, how);
    }
    /** Taken off the layer first: a `destroy()` inside it must not report again. */
    report(l, how) {
        const onEnd = l.onEnd;
        l.onEnd = undefined;
        onEnd?.(how);
    }
    enqueue(name, size, onEnd) {
        const was = this.queued;
        // Replaced first: a `destroy()` inside the callback must not report it again.
        this.queued = { name, size, onEnd };
        was?.onEnd?.('dropped');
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
    /** The face for whatever is on top; the app's own face comes back when nothing is. */
    showFace(extra) {
        // A paused character keeps its face; resume() shows the current one.
        if (this.opts.face === false || this.dead || this.held)
            return;
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        let want = null;
        if (react) {
            const [name, size] = react.name.split('.');
            this.face = this.facePhase(react);
            want = reactionFaces(name, size)[this.face][1];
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
    // --------------------------------------------------------- reduced motion ---
    /**
     * Reduced motion: nothing travels. A state holds the first pose of its loop
     * and a reaction holds one pose for its length, both set at once.
     */
    still(ctx) {
        const out = {};
        const react = this.layers.find((l) => l.kind === 'react' && !l.out);
        const top = react ?? this.layers.find((l) => l.kind === 'state' && !l.out);
        if (!top)
            return out;
        const u = top.loop ? 0 : (top.clip.still ?? 0.5);
        const wantFront = new Set(top.clip.front ?? []);
        for (const [target, keys] of this.tracks(top.clip, ctx)) {
            // No height off the ground: a still hop reads as a floating character.
            const p = sampleTrack(keys, u, top.loop);
            if (react && target === 'body')
                continue;
            add(out, target, p);
        }
        this.raise(wantFront, out, false);
        return out;
    }
    holdStill() {
        this.clearStill();
        const l = this.layers.find((x) => x.kind === 'react' && !x.out);
        if (!l)
            return;
        this.stillTimer = setTimeout(() => {
            this.stillTimer = null;
            this.end(l, 'done');
            this.layers = this.layers.filter((x) => x !== l);
            this.afterEnd();
            this.actor.refreshPose();
        }, l.clip.dur * 1000);
    }
    clearStill() {
        if (this.stillTimer)
            clearTimeout(this.stillTimer);
        this.stillTimer = null;
    }
}
/** Left for right. */
function mirror(clip) {
    const flip = (keys) => keys.map((k) => ({ ...k, ...(k.rot !== undefined && { rot: -k.rot }), ...(k.x !== undefined && { x: -k.x }), ...(k.rotY !== undefined && { rotY: -k.rotY }), ...(k.twist !== undefined && { twist: -k.twist }) }));
    const ch = {};
    for (const c of Object.keys(clip.ch)) {
        const to = c === 'nearArm' ? 'farArm' : c === 'farArm' ? 'nearArm' : c === 'nearLeg' ? 'farLeg' : c === 'farLeg' ? 'nearLeg' : c;
        ch[to] = flip(clip.ch[c]);
    }
    return { ...clip, ch };
}
//# sourceMappingURL=perform.js.map