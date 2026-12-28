import { HEADINGS } from './types.js';
import { defaultFrame } from './types.js';
import { renderArtSVG, drawMouth, mouthSize, namespaceIds, CARRIER_ORIGIN } from './render.js';
import { writeMarkup } from './csp.js';
import { resolveEmotion } from './emotions.js';
import { eyeWidenScale, eyeWidenTransform, eyeLidRy } from './draw.js';
import { easePosture, resolvePosture, posturePoses } from './posture.js';
import { lookTarget } from './rest.js';
import { ensureAction, appendStyle, styleLive, styleRootOf, composePoses, poseToTransform, fadePose, reportAll, STOP_EASE } from './timing.js';
import { sampleAction } from './sample.js';
import { IdleMicroMotion, blinkStyle } from './micro.js';
import { FrameInterpolator } from './interpolate.js';
import { LocomotionDriver, LOCO_TARGETS, FOLLOW_TARGETS, WEIGHTED_WALK, LOCO_FALLBACK_POSES, drivesGait, wrapPhase, samplePhase, } from './locomotion.js';
import { GESTURES, planGesture } from './gestures.js';
import { VISEMES } from './visemes.js';
import { SpeechTrack, scheduleSpeech, speakArgs, unspoken } from './speech.js';
import { sanitizeFrame, validSize, isKnownGesture } from './validate.js';
import { knownCharacter } from './registry.js';
import { MotionEngine, resolveMotion } from './motion.js';
export const RIG_CSS = `
.ca-svg{display:block;overflow:visible}
.ca-svg .rig-root{transform-origin:${CARRIER_ORIGIN.root};will-change:transform}
.ca-svg .rig-body{transform-origin:${CARRIER_ORIGIN.body};will-change:transform}
.ca-svg .rig-mood{transform-origin:100px 150px;will-change:transform}
.ca-svg .iris{transition:transform .18s cubic-bezier(.3,.7,.3,1)}
.ca-svg .browsG{transition:transform .16s ease}
.ca-svg .blinkLid{transition:transform .09s ease;transform:scaleY(0)}
.ca-svg .blinkLid.shut{transform:scaleY(1)}
.ca-svg .blinkLine{opacity:0;transition:opacity .09s}
.ca-svg .blinkLine.shut{opacity:1}
/* torso + head are rewritten every frame by the micro-motion loop, so a
   transition on them would smear rather than ease. The remaining posture-only
   layers still ease here. */
/* .ca-spring marks a layer the motion engine's secondary springs own: it is
   rewritten every tick, so it is excluded for the same reason. */
.ca-svg .lyr-earL:not(.ca-spring),.ca-svg .lyr-earR:not(.ca-spring),.ca-svg .lyr-tail:not(.ca-spring){transition:transform .35s cubic-bezier(.3,.7,.3,1)}
/* The arm layers are NOT in that transition list: phase-driven locomotion
   rewrites them every frame, and a 0.35s transition would smear the swing into
   mush — the same reason torso and head are excluded above. */
/* Only unlayered fliers animate wings in CSS — none currently in the roster
   (Simorgh converted in v1.3.0), but the rules stay for whichever character is
   next added unlayered. Converted characters (boomi, simorgh) are driven by
   the phase table in locomotion.ts, get no limb rules here, and must never
   carry .wingL/.wingR — nested under a driven layer, the CSS animation would
   outrank the inline transform and win outright. The two conventions are kept
   apart by canDrive(), and by a test in rig-cache. */
.ca-svg.loco-fly .wingL{transform-origin:50px 110px;animation:caWingL .4s ease-in-out infinite}
.ca-svg.loco-fly .wingR{transform-origin:150px 110px;animation:caWingR .4s ease-in-out infinite}
@keyframes caBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
@keyframes caFloaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes caWiggle{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes caSway{0%,100%{transform:rotate(-2deg) translateY(0)}50%{transform:rotate(2deg) translateY(-2px)}}
@keyframes caNod{0%,100%{transform:translateY(0)}40%{transform:translateY(-4px)}70%{transform:translateY(1px)}}
@keyframes caDroop{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(3px) rotate(-1deg)}}
@keyframes caPop{0%{transform:scale(1)}30%{transform:scale(1.12)}60%{transform:scale(.97)}100%{transform:scale(1)}}
@keyframes caWalk{0%,100%{transform:translateY(0) rotate(-2deg)}25%{transform:translateY(-4px)}50%{transform:translateY(0) rotate(2deg)}75%{transform:translateY(-4px)}}
@keyframes caFly{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}
@keyframes caWingL{0%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}
@keyframes caWingR{0%,100%{transform:rotate(0)}50%{transform:rotate(24deg)}}
/* .ca-reduced is the manual twin of the media query below: render() sets it
   whenever this.reduced is true, whether that came from the OS or from
   RigOptions.reducedMotion. Same rule body as the media query on purpose —
   one policy, two triggers, so a forced override behaves exactly like the OS
   setting for every CSS-driven animation and transition, not just the ones a
   JS check happens to gate. */
.ca-svg.ca-reduced,.ca-svg.ca-reduced *{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:reduce){.ca-svg,.ca-svg *{animation:none!important;transition:none!important}}
`;
const MOOD_ANIM = {
    neutral: { name: 'caBreathe', dur: 4 },
    happy: { name: 'caFloaty', dur: 3 },
    excited: { name: 'caWiggle', dur: 0.5 },
    thinking: { name: 'caSway', dur: 4 },
    encouraging: { name: 'caNod', dur: 1.6 },
    sad: { name: 'caDroop', dur: 4.5 },
    surprised: { name: 'caPop', dur: 0.4, once: true },
    sleepy: { name: 'caDroop', dur: 6 },
    love: { name: 'caFloaty', dur: 2.4 },
    confused: { name: 'caSway', dur: 2.2 },
    proud: { name: 'caBreathe', dur: 5 },
    shy: { name: 'caDroop', dur: 5.2 },
};
const LOCO_ANIM = {
    idle: null,
    walk: { name: 'caWalk', dur: 0.5 },
    fly: { name: 'caFly', dur: 1.6 },
    roll: null,
};
export function artKeyOf(f) {
    return `${f.character}|${f.emotion}|${f.facing}`;
}
const rigCSS = new WeakMap();
function ensureCSS(root) {
    const had = rigCSS.get(root);
    if (had && styleLive(root, had))
        return;
    rigCSS.set(root, appendStyle(root, RIG_CSS, 'data-pixel-wizards-charachters'));
}
let rigSeq = 0;
function gestureTarget(cls) {
    if (cls === 'rig-body')
        return 'body';
    if (cls === 'rig-root')
        return 'root';
    return cls.startsWith('lyr-') ? cls.slice(4) : null;
}
function prefersReducedMotion() {
    return typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia(REDUCED_QUERY).matches;
}
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
export function watchReducedMotion(onChange) {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
        return null;
    const mq = window.matchMedia(REDUCED_QUERY);
    const listener = (e) => onChange(e.matches);
    if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', listener);
        return () => mq.removeEventListener('change', listener);
    }
    mq.addListener(listener);
    return () => mq.removeListener(listener);
}
function fireAnchor(el, at) {
    return el ? at(Number(el.getAttribute('data-x')), Number(el.getAttribute('data-y'))) : undefined;
}
export class ActorRig {
    get speaking() {
        return this.speech !== null && !this.speech.ended;
    }
    constructor(spec, opts = {}) {
        this.headingGoal = 'front';
        this.host = null;
        this.svg = null;
        this.mouthG = null;
        this.mouth = null;
        this.mouthMarkup = null;
        this.acting = null;
        this.irises = [];
        this.browsG = null;
        this.lids = [];
        this.lidsLo = [];
        this.eyeGs = [];
        this.root = null;
        this.mood = null;
        this.layers = {};
        this.blinkTimer = null;
        this.speech = null;
        this.timers = new Map();
        this.heldAt = null;
        this.heldTimers = [];
        this.heldAnimations = [];
        this.lines = [];
        this.sourceShut = false;
        this.lastArtKey = '';
        this.contrib = new Map();
        this.saccade = { x: 0, y: 0 };
        this.loco = new LocomotionDriver();
        this.settledFired = true;
        this.lastGesture = null;
        this.sentGesture = null;
        this.playing = new Map();
        this.owners = new WeakMap();
        this.lifted = new WeakMap();
        this.destroyed = false;
        this.loop = 0;
        this.raf = null;
        this.postureNow = null;
        this.lastTick = 0;
        this.reduced = false;
        this.unwatchReduced = null;
        this.pinnedPhase = null;
        this.source = null;
        this.cssGestures = [];
        this.easing = new Map();
        this.rootLoco = null;
        this.rootAnim = '';
        this.scrubbing = new Set();
        this.faceX = 0;
        this.grads = [];
        this.lastShade = 0;
        this.uid = `r${++rigSeq}`;
        this.spec = spec;
        this.opts = { blink: true, ...opts, size: validSize(opts.size, 160) };
        this.frame = defaultFrame(spec.slug);
        this.micro = new IdleMicroMotion(opts.micro);
        this.interp = new FrameInterpolator(this.frame, opts.interpolation);
        this.engine = new MotionEngine(resolveMotion(spec.motion, opts.motion));
    }
    get motion() {
        return this.engine.settings;
    }
    setMotion(overrides) {
        this.motionOverrides = overrides;
        this.engine.settings = resolveMotion(this.spec.motion, this.opts.motion, overrides);
        this.markSpringLayers();
        this.settleMotionIfStill();
    }
    setPoseSource(source) {
        this.source = source;
        if (this.mood)
            this.updateMotion();
        if (!source) {
            this.showShut(false);
            this.showFront(undefined);
        }
        for (const bucket of this.contrib.values())
            if (bucket.has('perform'))
                bucket.set('perform', {});
        if (source)
            this.refreshPose();
        else {
            if (this.postureNow)
                this.writePosture(this.targetPosture());
            this.flushTransforms();
        }
    }
    refreshPose() {
        this.tickSource(0);
        this.flushTransforms();
    }
    tickSource(dt) {
        if (!this.source || !this.svg)
            return;
        if (dt > 0 && this.postureNow)
            this.writePosture(easePosture(this.postureNow, this.targetPosture(), dt));
        const source = this.source;
        const poses = source.tick(dt, {
            busy: this.speaking || this.playing.size > 0,
            spec: this.spec,
            has: (l) => !!this.layers[l],
            reduced: this.reduced,
            frame: this.frame,
            blink: this.opts.blink === true && !this.reduced,
        });
        if (this.source !== source)
            return;
        this.showShut(!!source.eyesShut);
        this.showFront(source.front);
        for (const bucket of this.contrib.values())
            if (bucket.has('perform'))
                bucket.set('perform', {});
        for (const t of Object.keys(poses))
            this.setContribution(t, 'perform', poses[t]);
    }
    showShut(shut) {
        const open = this.lids[0] && !this.lids[0].classList.contains('shut');
        if (shut !== this.sourceShut || (shut && open)) {
            this.sourceShut = shut;
            this.setLids(shut);
        }
    }
    showFront(front) {
        for (const name of ['nearArm', 'farArm']) {
            const el = this.layers[name];
            const parent = el?.parentNode;
            if (!el || !parent)
                continue;
            const marker = Array.from(parent.childNodes).find((n) => n.nodeType === 8 && n.nodeValue === name);
            if (front?.has(name)) {
                if (!marker) {
                    parent.insertBefore(el.ownerDocument.createComment(name), el);
                    parent.appendChild(el);
                }
            }
            else if (marker) {
                parent.insertBefore(el, marker);
                marker.remove();
            }
        }
    }
    get goal() {
        return this.interp.goal;
    }
    get settling() {
        return this.interp.settling;
    }
    finish() {
        this.interp.finish();
        this.frame = this.interp.current;
        this.syncFrame();
        if (this.source && this.svg)
            this.writePosture(this.targetPosture());
        this.tickSource(0);
        if (this.drivenGait() === null)
            this.tickLocomotion(1);
        this.tickMotion(0, true);
        this.flushTransforms();
    }
    mount(host) {
        const ended = this.host ? this.detach() : [];
        this.destroyed = false;
        this.host = host;
        const rm = this.opts.reducedMotion ?? 'auto';
        this.reduced = rm === 'auto' ? prefersReducedMotion() : rm;
        this.contrib.clear();
        this.postureNow = null;
        this.render();
        this.tickSource(0);
        this.paint();
        if (this.destroyed)
            return this;
        if (this.opts.blink && !this.reduced)
            this.scheduleBlink();
        if (!this.reduced)
            this.startLoop();
        if (rm === 'auto')
            this.unwatchReduced = watchReducedMotion((on) => this.setReduced(on));
        for (const run of ended)
            if (!this.destroyed)
                run.onEnd?.('interrupted');
        return this;
    }
    setReduced(on) {
        if (on === this.reduced || !this.host)
            return;
        this.reduced = on;
        this.svg?.classList.toggle('ca-reduced', on);
        if (on) {
            if (this.blinkTimer)
                clearTimeout(this.blinkTimer);
            this.blinkTimer = null;
            if (this.raf !== null)
                cancelAnimationFrame(this.raf);
            this.raf = null;
            for (const bucket of this.contrib.values()) {
                bucket.delete('micro');
                bucket.delete('loco');
            }
            this.saccade = { x: 0, y: 0 };
            this.finish();
        }
        else {
            if (this.opts.blink)
                this.scheduleBlink();
            this.startLoop();
        }
    }
    startLoop() {
        if (this.raf !== null || typeof requestAnimationFrame !== 'function')
            return;
        this.lastTick = performance.now();
        const loop = ++this.loop;
        const step = (now) => {
            if (this.heldAt !== null) {
                this.lastTick = now;
                if (loop === this.loop && this.raf !== null)
                    this.raf = requestAnimationFrame(step);
                return;
            }
            const dtMs = Math.min(now - this.lastTick, 100);
            this.lastTick = now;
            try {
                if (this.interp.settling) {
                    this.frame = this.interp.tick(dtMs);
                    this.syncFrame();
                    if (this.destroyed)
                        return;
                }
                this.tickLocomotion(dtMs / 1000);
                const m = this.micro.tick(dtMs / 1000, this.frame);
                this.setContribution('torso', 'micro', m.torso);
                this.setContribution('head', 'micro', m.head);
                this.saccade = m.gaze;
                this.tickSource(dtMs / 1000);
                this.tickEase(dtMs);
                this.tickMotion(dtMs / 1000);
                this.updateGaze();
                this.flushTransforms();
            }
            finally {
                if (loop === this.loop && this.raf !== null)
                    this.raf = requestAnimationFrame(step);
            }
        };
        this.raf = requestAnimationFrame(step);
    }
    setContribution(target, source, pose) {
        const key = target === 'torso' && !this.layers.torso ? 'body' : target;
        let bucket = this.contrib.get(key);
        if (!bucket) {
            bucket = new Map();
            this.contrib.set(key, bucket);
        }
        bucket.set(source, pose);
    }
    targetEl(t) {
        if (t === 'root')
            return this.root;
        if (t === 'body')
            return this.svg?.querySelector('.rig-body') ?? null;
        return this.layers[t] ?? null;
    }
    flushTransforms() {
        for (const [target, sources] of this.contrib) {
            const el = this.targetEl(target);
            if (el)
                el.style.transform = poseToTransform(composePoses(sources.values()));
        }
    }
    setCharacter(spec) {
        this.spec = spec;
        this.engine.settings = resolveMotion(spec.motion, this.opts.motion, this.motionOverrides);
        this.apply({ character: spec.slug });
    }
    tickMotion(dt, snap = false) {
        if (!this.svg)
            return;
        const still = snap || this.reduced || this.raf === null ||
            this.pinnedPhase !== null || this.scrubbing.size > 0;
        const now = this.lastTick;
        this.cssGestures = this.cssGestures.filter((g) => now - g.start <= g.action.dur * 1000);
        const out = this.engine.tick(dt, {
            frame: this.frame,
            gaze: this.intentGaze(),
            has: (l) => !!this.layers[l],
            pose: (t) => this.basePose(t),
        }, still);
        for (const bucket of this.contrib.values())
            bucket.delete('motion');
        for (const t of Object.keys(out.poses)) {
            this.setContribution(t, 'motion', out.poses[t]);
        }
        if (out.faceX !== this.faceX) {
            this.faceX = out.faceX;
            this.updateEyes();
            this.updateBrow();
            this.updateFace();
        }
        this.updateShade(out.shade);
        if (out.blink && this.opts.blink && !this.reduced)
            this.blink();
    }
    settleMotionIfStill() {
        if (this.reduced || this.raf === null) {
            this.tickMotion(0, true);
            this.flushTransforms();
        }
    }
    basePose(t) {
        const key = t === 'torso' && !this.layers.torso ? 'body' : t;
        const parts = [];
        const bucket = this.contrib.get(key);
        if (bucket)
            for (const [src, p] of bucket)
                if (src !== 'motion')
                    parts.push(p);
        const now = this.lastTick;
        for (const g of this.cssGestures) {
            if (g.target !== t)
                continue;
            const u = (now - g.start) / (g.action.dur * 1000);
            if (u >= 0 && u <= 1)
                parts.push(sampleAction(g.action, u));
        }
        if (t === 'root' && this.rootLoco) {
            const r = this.rootLoco;
            parts.push(samplePhase(LOCO_FALLBACK_POSES[r.loco], wrapPhase((now - r.start) / 1000 / r.dur)));
        }
        return composePoses(parts);
    }
    intentGaze() {
        return lookTarget(this.frame, this.opts.emotions);
    }
    markSpringLayers() {
        const live = !this.reduced && typeof requestAnimationFrame === 'function';
        const soft = new Set(live ? this.engine.softLayers((l) => !!this.layers[l]) : []);
        for (const [n, el] of Object.entries(this.layers)) {
            el.classList.toggle('ca-spring', soft.has(n));
        }
    }
    updateFace() {
        if (this.mouthG)
            this.mouthG.style.transform = this.faceX ? `translate(${this.faceX.toFixed(3)}px,0px)` : '';
        for (const line of this.lines)
            line.style.transform = this.faceX ? `translate(${this.faceX.toFixed(3)}px,0px)` : '';
        for (const lid of this.lids) {
            const cx = Number(lid.getAttribute('data-cx')) + this.faceX;
            const cy = lid.getAttribute('cy');
            lid.setAttribute('cx', cx.toFixed(3));
            lid.style.transformOrigin = `${cx.toFixed(3)}px ${cy}px`;
        }
    }
    updateShade(yaw) {
        const d = this.engine.settings.depth;
        const amt = d ? d.shade : 0;
        const v = Math.round(yaw * amt * 100) / 100;
        if (v === this.lastShade)
            return;
        this.lastShade = v;
        for (const g of this.grads) {
            if (v === 0) {
                if (g.orig === null)
                    g.el.removeAttribute('cx');
                else
                    g.el.setAttribute('cx', g.orig);
            }
            else {
                g.el.setAttribute('cx', `${(g.base - v).toFixed(2)}%`);
            }
        }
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
    }
    setEmotions(emotions) {
        this.opts.emotions = emotions;
        this.lastArtKey = '';
        this.syncFrame();
    }
    render() {
        if (!this.host)
            return;
        this.mouth = this.mouthMarkup = null;
        ensureCSS(styleRootOf(this.host));
        writeMarkup(this.host, namespaceIds(renderArtSVG(this.spec, this.frame, this.opts.size, this.opts.emotions), this.uid));
        this.svg = this.host.querySelector('svg');
        if (!this.svg)
            return;
        ensureCSS(styleRootOf(this.svg));
        this.svg.classList.add('ca-svg');
        this.svg.classList.toggle('ca-reduced', this.reduced);
        this.mouthG = this.svg.querySelector('.mouthG');
        this.irises = Array.from(this.svg.querySelectorAll('.iris'));
        this.lidsLo = Array.from(this.svg.querySelectorAll('.lidLo'));
        this.eyeGs = Array.from(this.svg.querySelectorAll('.eyeG'));
        this.browsG = this.svg.querySelector('.browsG');
        this.root = this.svg.querySelector('.rig-root');
        this.mood = this.svg.querySelector('.rig-mood');
        this.layers = {};
        for (const n of ['shadow', 'accBack', 'tail', 'farArm', 'farLeg', 'torso',
            'nearLeg', 'nearArm', 'earL', 'earR', 'head', 'torsoFront', 'accFront']) {
            const el = this.svg.querySelector(`.lyr-${n}`);
            if (el)
                this.layers[n] = el;
        }
        this.grads = [];
        for (const el of Array.from(this.svg.querySelectorAll('defs radialGradient'))) {
            const orig = el.getAttribute('cx');
            const m = orig === null ? ['', '50'] : /^(-?[\d.]+)%$/.exec(orig);
            if (m)
                this.grads.push({ el, base: Number(m[1]), orig });
        }
        this.lastShade = 0;
        this.faceX = 0;
        this.rootAnim = '';
        this.rootLoco = null;
        this.injectLids();
        this.markSpringLayers();
        this.replayGestures();
        this.lastArtKey = this.artKey(this.frame);
    }
    replayGestures() {
        const svg = this.svg;
        for (const [g, run] of this.playing) {
            if (run.slug === this.spec.slug) {
                const plan = this.planFor(g);
                if (plan && plan.mode !== 'blocked')
                    this.placeArms(g, plan);
            }
            for (const part of run.parts) {
                if (this.owners.get(part.el) !== run)
                    continue;
                this.owners.delete(part.el);
                if (run.slug !== this.spec.slug)
                    continue;
                const el = svg.querySelector(`.${part.layer}`);
                if (!el)
                    continue;
                part.el = el;
                this.owners.set(el, run);
                el.style.animation = ensureAction(styleRootOf(svg), part.name, part.action);
                el.style.animationComposition = part.add ? 'add' : '';
                el.style.animationDelay = `${-((this.heldAt ?? performance.now()) - run.start) / 1000}s`;
            }
        }
    }
    injectLids() {
        if (!this.svg)
            return;
        const eyeParent = this.eyeGs[0]?.parentNode;
        const parent = eyeParent ?? this.layers.head ?? this.svg.querySelector('.rig-flip') ?? this.svg;
        const ns = 'http://www.w3.org/2000/svg';
        const { x, y, r } = this.spec.eyes;
        this.lines = [];
        this.lids = x.map((cx, i) => {
            const el = document.createElementNS(ns, 'ellipse');
            el.setAttribute('class', 'blinkLid');
            el.setAttribute('cx', String(cx));
            el.setAttribute('data-cx', String(cx));
            el.setAttribute('cy', String(y));
            el.setAttribute('rx', String(r * 1.3));
            el.setAttribute('ry', String(r * 1.5));
            el.setAttribute('fill', this.spec.lidColor);
            el.style.transformOrigin = `${cx}px ${y}px`;
            if (this.eyeGs[i]?.hasAttribute('data-shut'))
                el.setAttribute('display', 'none');
            parent.appendChild(el);
            const line = document.createElementNS(ns, 'path');
            line.setAttribute('class', 'blinkLine');
            line.setAttribute('d', `M${cx - r * 1.05} ${y - r * 0.25} Q ${cx} ${y + r * 1.25} ${cx + r * 1.05} ${y - r * 0.25}`);
            line.setAttribute('stroke', '#2a1a12');
            line.setAttribute('stroke-width', String(r * 0.36));
            line.setAttribute('stroke-linecap', 'round');
            line.setAttribute('fill', 'none');
            if (this.eyeGs[i]?.hasAttribute('data-shut'))
                line.setAttribute('display', 'none');
            parent.appendChild(line);
            this.lines.push(line);
            return el;
        });
    }
    artKey(f) {
        return artKeyOf(f);
    }
    updateEyes() {
        const e = resolveEmotion(this.frame.emotion, this.opts.emotions);
        const k = Math.max(0, Math.min(1, this.frame.intensity));
        const squint = e.squint * k;
        const wide = e.wide * k;
        const s = eyeWidenScale(wide);
        for (const g of this.eyeGs) {
            const cx = Number(g.getAttribute('data-cx'));
            const cy = Number(g.getAttribute('data-cy'));
            if (!Number.isFinite(cx) || !Number.isFinite(cy))
                continue;
            const slide = this.faceX ? `translate(${this.faceX.toFixed(3)} 0) ` : '';
            g.setAttribute('transform', slide + eyeWidenTransform(cx, cy, s));
        }
        for (const lid of this.lidsLo) {
            const r = Number(lid.getAttribute('data-lr'));
            if (!Number.isFinite(r) || r <= 0)
                continue;
            lid.setAttribute('ry', eyeLidRy(r, squint, wide).toFixed(3));
        }
    }
    apply(frame) {
        if (this.destroyed)
            return;
        let clean = sanitizeFrame(frame, this.frame, (issue) => {
            if (!this.destroyed)
                this.opts.onInvalidFrame?.(issue);
        });
        if (clean.character !== undefined && clean.character !== this.spec.slug) {
            const spec = knownCharacter(clean.character);
            if (spec)
                this.setCharacter(spec);
            else {
                if (!this.destroyed)
                    this.opts.onInvalidFrame?.({ channel: 'character', value: clean.character, kept: this.spec.slug });
                clean = { ...clean, character: this.spec.slug };
            }
        }
        if (clean.gesture !== undefined) {
            if (clean.gesture === this.sentGesture) {
                const { gesture: _, ...rest } = clean;
                clean = rest;
            }
            else
                this.sentGesture = clean.gesture;
        }
        this.commit(clean);
    }
    commit(clean) {
        this.interp.target(clean);
        if (this.interp.settling)
            this.settledFired = false;
        if (this.reduced || this.raf === null)
            this.interp.finish();
        else if (this.heldAt !== null)
            this.interp.land('mouthOpen');
        this.frame = this.interp.current;
        this.syncFrame();
    }
    syncFrame() {
        if (this.destroyed)
            return;
        this.paint();
        if (this.destroyed)
            return;
        this.opts.onFrame?.(this.frame);
        if (this.destroyed)
            return;
        if (!this.interp.settling && !this.settledFired) {
            this.settledFired = true;
            this.opts.onSettled?.(this.frame);
        }
    }
    paint() {
        const key = this.artKey(this.frame);
        if (key !== this.lastArtKey)
            this.render();
        this.updateMouth();
        this.updateGaze();
        this.updateBrow();
        this.updateEyes();
        this.updatePosture();
        this.updateMotion();
        this.settleMotionIfStill();
        if (this.heldAt !== null)
            this.holdAnimations();
    }
    act(pose) {
        this.acting = pose;
        if (this.destroyed)
            return;
        if (this.mood)
            this.mood.style.scale = pose?.inhale ? `1 ${(1 + 0.035 * pose.inhale).toFixed(4)}` : '';
        this.updateMouth();
    }
    updateMouth() {
        if (!this.mouthG)
            return;
        this.mouth ?? (this.mouth = this.spec.render({
            emotion: resolveEmotion(this.frame.emotion, this.opts.emotions),
            intensity: this.frame.intensity,
        }).mouth);
        const act = this.speaking ? null : this.acting;
        const shape = act ? (act.mouth < 0.45 ? 'u' : 'aa') : this.frame.viseme;
        const markup = drawMouth(this.mouth, VISEMES[shape], act ? act.mouth : this.frame.mouthOpen, {
            mouth: resolveEmotion(this.frame.emotion, this.opts.emotions).mouth,
            intensity: this.frame.intensity,
            speaking: this.speaking || !!act,
            size: mouthSize(this.spec),
            full: this.spec.mouths === 'full',
            lip: this.spec.lipColor,
        });
        if (markup === this.mouthMarkup)
            return;
        this.mouthMarkup = markup;
        this.mouthG.innerHTML = markup;
    }
    updateGaze() {
        const { r } = this.spec.eyes;
        const g = lookTarget(this.frame, this.opts.emotions, this.saccade);
        const dx = g.x * r * 0.5;
        const dy = g.y * r * 0.5;
        for (const iris of this.irises)
            iris.style.transform = `translate(${dx}px,${dy}px)`;
    }
    updateBrow() {
        if (!this.browsG)
            return;
        const y = -this.frame.browRaise * 5;
        const slide = this.faceX ? `translateX(${this.faceX.toFixed(3)}px) ` : '';
        this.browsG.style.transform = `${slide}translateY(${y}px)`;
    }
    targetPosture() {
        return resolvePosture(this.frame.emotion, this.frame.intensity, this.spec.posture);
    }
    writePosture(p) {
        this.postureNow = p;
        const poses = posturePoses(p);
        for (const l of Object.keys(poses))
            this.setContribution(l, 'posture', poses[l]);
    }
    updatePosture() {
        if (this.source && this.raf !== null && !this.reduced && this.postureNow)
            return;
        this.writePosture(this.targetPosture());
        this.flushTransforms();
    }
    updateMotion() {
        if (!this.svg)
            return;
        const speed = Math.max(0.3, this.frame.speed);
        const mood = MOOD_ANIM[this.frame.emotion];
        if (this.mood) {
            this.mood.style.animation = mood && !this.source
                ? `${mood.name} ${(mood.dur / speed).toFixed(2)}s ease-in-out ${mood.once ? '1' : 'infinite'}`
                : '';
        }
        const loco = LOCO_ANIM[this.frame.locomotion];
        if (this.root) {
            const css = loco && this.drivenGait() === null;
            const animation = css ? `${loco.name} ${(loco.dur / speed).toFixed(2)}s linear infinite` : '';
            if (animation !== this.rootAnim) {
                this.rootAnim = animation;
                const l = this.frame.locomotion;
                this.rootLoco = css && (l === 'walk' || l === 'fly')
                    ? { loco: l, dur: loco.dur / speed, start: this.lastTick }
                    : null;
            }
            this.root.style.animation = animation;
        }
        this.svg.classList.toggle('loco-fly', this.frame.locomotion === 'fly');
        this.svg.classList.toggle('loco-walk', this.frame.locomotion === 'walk');
        this.svg.classList.toggle('loco-roll', this.frame.locomotion === 'roll');
        const g = this.frame.gesture;
        if (g && g !== this.lastGesture)
            this.playGesture(g);
        this.lastGesture = g;
    }
    drivenGait() {
        const l = this.frame.locomotion;
        if (l !== 'walk' && l !== 'fly' && l !== 'roll')
            return null;
        const has = (t) => t === 'root' || t === 'torso' || !!this.layers[t];
        return drivesGait(l, has, this.spec.gaits) ? l : null;
    }
    pinGaitPhase(phase) {
        this.pinnedPhase = phase === null ? null : wrapPhase(phase);
        const driven = this.drivenGait();
        if (this.root) {
            if (driven === null && phase !== null && this.frame.locomotion !== 'idle') {
                const loco = this.frame.locomotion;
                if (this.reduced && (loco === 'walk' || loco === 'fly')) {
                    this.root.style.animationDelay = '';
                    this.root.style.animationPlayState = '';
                    this.root.style.transform = poseToTransform(samplePhase(LOCO_FALLBACK_POSES[loco], this.pinnedPhase));
                    return 'css';
                }
                const dur = this.rootAnimationDuration();
                this.root.style.transform = '';
                this.root.style.animationDelay = `${-phase * dur}s`;
                this.root.style.animationPlayState = 'paused';
                return 'css';
            }
            this.root.style.animationDelay = '';
            this.root.style.animationPlayState = '';
            this.root.style.transform = '';
        }
        if (phase !== null && driven !== null) {
            this.loco.pin(this.pinnedPhase);
            this.writeGait();
            this.tickMotion(0, true);
            this.flushTransforms();
            return 'phase';
        }
        return driven === null && this.frame.locomotion === 'idle' ? 'none' : 'phase';
    }
    rootAnimationDuration() {
        const m = /\s([\d.]+)s/.exec(this.root?.style.animation ?? '');
        return m?.[1] ? Number(m[1]) : 1;
    }
    tickLocomotion(dt) {
        const gait = this.drivenGait();
        this.loco.advance(dt, gait, Math.max(0.3, this.frame.speed), this.gaitTable(gait));
        if (this.pinnedPhase !== null && gait !== null)
            this.loco.pin(this.pinnedPhase);
        this.writeGait();
    }
    writeGait() {
        for (const t of LOCO_TARGETS) {
            if (t !== 'root' && t !== 'torso' && !this.layers[t])
                continue;
            this.setContribution(t, 'loco', this.loco.pose(t));
        }
        if (!this.spec.walkStyle)
            return;
        for (const t of FOLLOW_TARGETS)
            if (this.layers[t])
                this.setContribution(t, 'loco', this.loco.pose(t));
    }
    gaitTable(gait) {
        return gait === 'walk' && this.spec.walkStyle === 'weighted' ? WEIGHTED_WALK : undefined;
    }
    playGesture(g, opts = {}) {
        if (this.destroyed)
            return;
        const onEnd = opts?.onEnd;
        if (!this.svg)
            return onEnd?.('skipped');
        const svg = this.svg;
        const plan = this.planFor(g);
        if (this.destroyed)
            return;
        if (plan === null)
            return onEnd?.('skipped');
        if (plan.mode === 'blocked') {
            this.clearGesture(g);
            if (this.destroyed)
                return;
            this.opts.onGestureBlocked?.(g, plan.reason);
            if (this.destroyed)
                return;
            return onEnd?.('blocked');
        }
        if (this.reduced) {
            this.clearGesture(g);
            if (this.destroyed)
                return;
            return onEnd?.('skipped');
        }
        const suffix = plan.mode === 'fallback' ? '_fb' : '';
        const run = { onEnd, slug: this.spec.slug, start: this.heldAt ?? performance.now(), parts: [] };
        let dur = 0;
        this.placeArms(g, plan);
        for (const part of plan.parts) {
            const el = svg.querySelector(`.${part.layer}`);
            if (!el || (part.optional && this.owners.has(el)))
                continue;
            const name = `caG_${g}_${part.layer}${suffix}${this.ownArms(g)}`;
            const animation = ensureAction(styleRootOf(svg), name, part.action);
            el.style.animation = 'none';
            void el.getBoundingClientRect();
            el.style.animation = animation;
            el.style.animationComposition = part.add ? 'add' : '';
            run.parts.push({ layer: part.layer, el, name, action: part.action, add: part.add });
            this.owners.set(el, run);
            dur = Math.max(dur, part.action.dur);
            const target = gestureTarget(part.layer);
            if (target) {
                this.dropEase(target);
                this.cssGestures = this.cssGestures.filter((c) => c.target !== target);
                this.cssGestures.push({ target, action: part.action, start: this.heldAt ?? this.lastTick });
            }
        }
        if (!run.parts.length) {
            this.clearGesture(g);
            if (this.destroyed)
                return;
            return onEnd?.('skipped');
        }
        const prev = this.playing.get(g);
        this.playing.set(g, run);
        this.later(() => {
            if (this.playing.get(g) !== run)
                return;
            this.playing.delete(g);
            let mine = false;
            for (const { el } of run.parts) {
                if (this.owners.get(el) !== run)
                    continue;
                this.owners.delete(el);
                el.style.animation = '';
                mine = true;
                this.lowerArm(el);
            }
            this.clearGesture(g);
            if (this.destroyed)
                return;
            onEnd?.(mine ? 'done' : 'interrupted');
        }, dur * 1000);
        if (this.heldAt !== null)
            this.holdAnimations();
        prev?.onEnd?.('interrupted');
    }
    stopGesture() {
        if (this.destroyed)
            return;
        const runs = [...this.playing.values()];
        const held = this.heldAt !== null;
        const settle = held && this.easing.size > 0;
        if (held)
            this.dropEase();
        if (runs.length) {
            const now = this.heldAt ?? performance.now();
            const poses = new Map();
            const stopped = new Set();
            for (const run of runs) {
                for (const part of run.parts) {
                    if (this.owners.get(part.el) !== run)
                        continue;
                    this.owners.delete(part.el);
                    const shown = part.el.getAnimations?.().find((a) => a.animationName === part.name)?.currentTime;
                    part.el.style.animation = '';
                    part.el.style.animationDelay = '';
                    stopped.add(part.el);
                    const target = gestureTarget(part.layer);
                    if (!target)
                        continue;
                    this.cssGestures = this.cssGestures.filter((c) => c.target !== target);
                    const u = (typeof shown === 'number' ? shown : now - run.start) / (part.action.dur * 1000);
                    const pose = sampleAction(part.action, Math.max(0, Math.min(1, u)));
                    poses.set(target, part.add ? composePoses([pose, ...(this.contrib.get(target)?.values() ?? [])]) : pose);
                }
            }
            this.heldAnimations = this.heldAnimations.filter((a) => !stopped.has(a.effect?.target));
            this.playing.clear();
            if (!held && !this.reduced && this.raf !== null)
                this.easeFrom(poses);
        }
        if ((runs.length || settle) && (held || this.reduced || this.raf === null))
            this.tickMotion(0, true);
        if (runs.length || settle)
            this.flushTransforms();
        try {
            if (this.interp.goal.gesture !== null)
                this.commit({ gesture: null });
        }
        finally {
            reportAll(runs.flatMap((run) => run.onEnd ?? []), 'interrupted', () => this.destroyed);
        }
    }
    easeFrom(poses) {
        for (const [target, pose] of poses) {
            const key = target === 'torso' && !this.layers.torso ? 'body' : target;
            this.dropEase(key);
            const base = composePoses(this.contrib.get(key)?.values() ?? []);
            const from = {
                x: (pose.x ?? 0) - base.x, y: (pose.y ?? 0) - base.y, z: (pose.z ?? 0) - base.z,
                rot: (pose.rot ?? 0) - base.rot, rotX: (pose.rotX ?? 0) - base.rotX, rotY: (pose.rotY ?? 0) - base.rotY,
                sx: (pose.sx ?? 1) / (base.sx || 1), sy: (pose.sy ?? 1) / (base.sy || 1),
            };
            this.easing.set(key, { from, t: 0 });
            this.setContribution(key, 'stop', from);
        }
    }
    tickEase(dtMs) {
        for (const [target, e] of this.easing) {
            e.t += dtMs;
            const k = e.t / STOP_EASE;
            if (k >= 1)
                this.dropEase(target);
            else
                this.setContribution(target, 'stop', fadePose(e.from, 1 - k * k * (3 - 2 * k)));
        }
    }
    dropEase(target) {
        for (const t of target ? [target] : [...this.easing.keys()]) {
            this.easing.delete(t);
            this.contrib.get(t)?.delete('stop');
        }
    }
    placeArms(g, plan) {
        if (plan.mode === 'blocked')
            return;
        for (const part of plan.parts) {
            if (part.layer !== 'lyr-farArm' && part.layer !== 'lyr-nearArm')
                continue;
            const el = this.svg.querySelector(`.${part.layer}`);
            if (!el)
                continue;
            const arm = part.layer === 'lyr-farArm' ? 'farArm' : 'nearArm';
            const lift = plan.mode === 'parts' && !!GESTURES[g].meet && !this.spec.stacking?.front?.includes(arm);
            if (lift)
                this.liftArm(el);
            else
                this.lowerArm(el);
        }
    }
    liftArm(el) {
        const torso = el.closest('.lyr-torso');
        if (!torso || this.lifted.has(el))
            return;
        const mark = el.ownerDocument.createComment('arm');
        el.before(mark);
        torso.append(el);
        this.lifted.set(el, mark);
    }
    lowerArm(el) {
        this.lifted.get(el)?.replaceWith(el);
        this.lifted.delete(el);
    }
    ownArms(g) {
        const own = this.spec.gestureArms?.[g] || this.spec.armReach !== undefined;
        return own ? `_${this.spec.slug}` : '';
    }
    planFor(g) {
        const svg = this.svg;
        if (!svg)
            return null;
        if (!isKnownGesture(g)) {
            this.opts.onInvalidFrame?.({ channel: 'gesture', value: g, kept: null });
            return null;
        }
        return planGesture(g, this.frame.locomotion, this.drivenGait(), (layer) => !!svg.querySelector(`.${layer}`), this.spec.gestureFallback, this.spec);
    }
    scrubGesture(g, t) {
        const svg = this.svg;
        if (!svg)
            return null;
        const plan = this.planFor(g);
        if (plan === null || plan.mode === 'blocked')
            return plan;
        if (t === null)
            this.scrubbing.delete(g);
        else
            this.scrubbing.add(g);
        const suffix = plan.mode === 'fallback' ? '_fb' : '';
        if (t !== null)
            this.placeArms(g, plan);
        for (const part of plan.parts) {
            const el = svg.querySelector(`.${part.layer}`);
            if (!el)
                continue;
            this.owners.delete(el);
            if (t === null) {
                el.style.animation = '';
                el.style.animationDelay = '';
                el.style.animationPlayState = '';
                el.style.transform = '';
                this.lowerArm(el);
                continue;
            }
            const clamped = Math.max(0, Math.min(1, t));
            if (this.reduced) {
                el.style.animation = '';
                el.style.animationDelay = '';
                el.style.animationPlayState = '';
                const pose = sampleAction(part.action, clamped);
                const target = gestureTarget(part.layer);
                const under = part.add && target ? [...(this.contrib.get(target)?.values() ?? [])] : [];
                el.style.transform = poseToTransform(composePoses([pose, ...under]));
                continue;
            }
            const name = `caG_${g}_${part.layer}${suffix}${this.ownArms(g)}`;
            const target = gestureTarget(part.layer);
            el.style.transform = poseToTransform(composePoses([...((target && this.contrib.get(target)?.values()) || [])]));
            el.style.animation = ensureAction(styleRootOf(svg), name, part.action);
            el.style.animationComposition = part.add ? 'add' : '';
            el.style.animationDelay = `${-clamped * part.action.dur}s`;
            el.style.animationPlayState = 'paused';
        }
        this.tickMotion(0, true);
        return plan;
    }
    clearGesture(g) {
        if (this.interp.goal.gesture === g)
            this.commit({ gesture: null });
    }
    speak(input, options = {}) {
        if (this.destroyed)
            return unspoken();
        const [said, opts] = speakArgs(input, options);
        const track = new SpeechTrack(said, { mouths: this.spec.mouths, ...opts }, (viseme, mouthOpen) => this.apply({ viseme, mouthOpen }));
        const previous = this.speech;
        this.speech = track;
        previous?.end('interrupted');
        if (!track.ended) {
            scheduleSpeech(track);
            if (this.heldAt !== null)
                track.hold();
        }
        return track;
    }
    scheduleBlink() {
        if (this.blinkTimer)
            clearTimeout(this.blinkTimer);
        this.blinkTimer = null;
        if (this.heldAt !== null)
            return;
        const s = blinkStyle(this.frame.emotion);
        const delay = (s.minGap + Math.random() * (s.maxGap - s.minGap)) * 1000;
        this.blinkTimer = setTimeout(() => {
            if (!this.source) {
                this.blink();
                if (Math.random() < s.doubleChance) {
                    this.later(() => this.blink(), s.dur * 1000 + 90);
                }
            }
            this.scheduleBlink();
        }, delay);
    }
    blink() {
        if (this.heldAt !== null)
            return;
        const dur = blinkStyle(this.frame.emotion).dur * 1000;
        this.setLids(true);
        this.later(() => this.setLids(this.sourceShut), dur);
    }
    setLids(shut) {
        for (const l of [...this.lids, ...this.lines])
            l.classList.toggle('shut', shut);
    }
    takePending() {
        const pending = [...this.playing.values()].flatMap((run) => run.onEnd ?? []);
        this.playing.clear();
        return pending;
    }
    later(fn, ms) {
        if (this.destroyed)
            return;
        if (this.heldAt !== null) {
            this.heldTimers.push({ fn, left: ms });
            return;
        }
        const id = window.setTimeout(() => {
            this.timers.delete(id);
            fn();
        }, ms);
        this.timers.set(id, { fn, due: performance.now() + ms });
    }
    get paused() {
        return this.heldAt !== null;
    }
    effectAnchors() {
        const { host, svg, mouthG, mouth } = this;
        if (!host || !svg || !mouth)
            return null;
        const rect = svg.getBoundingClientRect();
        const base = svg.getScreenCTM?.();
        const own = base && mouthG?.getScreenCTM?.();
        const m = own ? base.inverse().multiply(own) : null;
        const at = (x, y) => (m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y });
        const { x: [left, right], y: eyeY, r } = this.spec.eyes;
        const facing = this.frame.facing === 'left' ? -1 : 1;
        return {
            host,
            box: { left: rect.left, top: rect.top, size: rect.width },
            mouth: at(mouth.cx, mouth.cy),
            fire: fireAnchor(svg.querySelector('.fxAnchor[data-fx="fire"]'), at),
            eyes: [at(left, eyeY), at(right, eyeY)],
            crown: at(mouth.cx, this.spec.crown ?? eyeY - r * 3.6),
            side: (facing * ((this.frame.yaw ?? 0) < -0.15 ? -1 : 1)),
            away: false,
            hidden: false,
            reducedMotion: this.reduced,
            act: (pose) => this.act(pose),
            muteMark: (mark, on) => {
                const el = svg.querySelector('.faceFx');
                const same = resolveEmotion(this.frame.emotion, this.opts.emotions).mark === mark;
                if (el)
                    el.style.display = on && same ? 'none' : '';
            },
        };
    }
    pause() {
        if (this.heldAt !== null || this.destroyed)
            return;
        const now = performance.now();
        this.heldAt = now;
        if (this.blinkTimer)
            clearTimeout(this.blinkTimer);
        this.blinkTimer = null;
        this.speech?.hold();
        for (const [id, t] of this.timers) {
            window.clearTimeout(id);
            this.heldTimers.push({ fn: t.fn, left: Math.max(0, t.due - now) });
        }
        this.timers.clear();
        this.holdAnimations();
    }
    holdAnimations() {
        for (const a of this.svg?.getAnimations?.({ subtree: true }) ?? []) {
            if (a.playState !== 'running')
                continue;
            a.pause();
            this.heldAnimations.push(a);
        }
    }
    resume() {
        if (this.heldAt === null || this.destroyed)
            return;
        const now = performance.now();
        const gap = now - this.heldAt;
        this.heldAt = null;
        for (const g of this.cssGestures)
            g.start += gap;
        for (const run of this.playing.values())
            run.start += gap;
        if (this.rootLoco)
            this.rootLoco.start += gap;
        this.lastTick = now;
        for (const a of this.heldAnimations)
            a.play();
        this.heldAnimations = [];
        for (const t of this.heldTimers.splice(0))
            this.later(t.fn, t.left);
        this.speech?.release();
        if (this.host && this.opts.blink && !this.reduced)
            this.scheduleBlink();
    }
    takeSpeech() {
        const speech = this.speech;
        this.speech = null;
        return speech;
    }
    destroy() {
        this.destroyed = true;
        const speech = this.speech;
        this.speech = null;
        const speaking = speech && !speech.ended;
        speech?.stop();
        if (speaking)
            this.commit({ viseme: 'rest', mouthOpen: 0 });
        this.heldAt = null;
        this.acting = null;
        this.detach();
        this.lastGesture = this.sentGesture = null;
    }
    detach() {
        this.unwatchReduced?.();
        this.unwatchReduced = null;
        if (this.blinkTimer)
            clearTimeout(this.blinkTimer);
        this.blinkTimer = null;
        for (const id of this.timers.keys())
            window.clearTimeout(id);
        this.timers.clear();
        this.heldTimers = [];
        this.heldAnimations = [];
        if (this.raf !== null)
            cancelAnimationFrame(this.raf);
        this.raf = null;
        this.contrib.clear();
        this.postureNow = null;
        this.cssGestures = [];
        this.easing.clear();
        this.scrubbing.clear();
        this.grads = [];
        const ended = [...this.playing.values()];
        this.playing.clear();
        this.owners = new WeakMap();
        if (this.host)
            this.host.innerHTML = '';
        this.host = this.svg = this.mouthG = this.browsG = null;
        this.root = this.mood = null;
        this.irises = [];
        this.lids = [];
        this.lines = [];
        this.lidsLo = [];
        this.eyeGs = [];
        this.layers = {};
        this.lastArtKey = '';
        this.rootAnim = '';
        return ended;
    }
}
