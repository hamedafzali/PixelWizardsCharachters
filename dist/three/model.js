import * as THREE from 'three';
import { HEADINGS } from '../types.js';
import { defaultFrame } from '../types.js';
import { resolveEmotion } from '../emotions.js';
import { eyeWidenScale } from '../draw.js';
import { easePosture, resolvePosture, posturePoses } from '../posture.js';
import { composePoses, fadePose, reportAll, STOP_EASE } from '../timing.js';
import { armPose, armRig, boundArm, boundKey } from './arms.js';
import { gestureTarget, resolveGesture3D } from './gestures3d.js';
import { sampleAction } from '../sample.js';
import { IdleMicroMotion, blinkStyle } from '../micro.js';
import { FrameInterpolator } from '../interpolate.js';
import { LocomotionDriver, LOCO_TARGETS, FOLLOW_TARGETS, WALK_3D, WEIGHTED_WALK_3D, LOCO_FALLBACK_POSES, LOCO_FALLBACK_DUR, drivesGait, samplePhase, wrapPhase, } from '../locomotion.js';
import { planGesture, gaitDrivenLayers } from '../gestures.js';
import { VISEMES } from '../visemes.js';
import { SpeechTrack, speakArgs, unspoken } from '../speech.js';
import { sanitizeFrame, isKnownGesture } from '../validate.js';
import { knownCharacter } from '../registry.js';
import { MotionEngine, resolveMotion } from '../motion.js';
import { BROW_LINES, DEFAULT_TURN3D } from '../body3d.js';
import { buildModel } from './build.js';
import { Expression3D } from './face3d.js';
const D2R = Math.PI / 180;
const BREATHE = [{ at: 0, pose: {} }, { at: 0.5, pose: { sx: 1.02, sy: 1.02 } }];
const FLOATY = [{ at: 0, pose: {} }, { at: 0.5, pose: { y: -5 } }];
const WIGGLE = [{ at: 0, pose: { rot: -3 } }, { at: 0.5, pose: { rot: 3 } }];
const SWAY = [{ at: 0, pose: { rot: -2 } }, { at: 0.5, pose: { rot: 2, y: -2 } }];
const NOD = [{ at: 0, pose: {} }, { at: 0.4, pose: { y: -4 } }, { at: 0.7, pose: { y: 1 } }];
const DROOP = [{ at: 0, pose: {} }, { at: 0.5, pose: { y: 3, rot: -1 } }];
const POP = [{ at: 0, pose: {} }, { at: 0.3, pose: { sx: 1.12, sy: 1.12 } }, { at: 0.6, pose: { sx: 0.97, sy: 0.97 } }];
export const MOOD_POSES = {
    neutral: { keys: BREATHE, dur: 4 },
    happy: { keys: FLOATY, dur: 3 },
    excited: { keys: WIGGLE, dur: 0.5 },
    thinking: { keys: SWAY, dur: 4 },
    encouraging: { keys: NOD, dur: 1.6 },
    sad: { keys: DROOP, dur: 4.5 },
    surprised: { keys: POP, dur: 0.4, once: true },
    sleepy: { keys: DROOP, dur: 6 },
    love: { keys: FLOATY, dur: 2.4 },
    confused: { keys: SWAY, dur: 2.2 },
    proud: { keys: BREATHE, dur: 5 },
    shy: { keys: DROOP, dur: 5.2 },
};
export const MOTION_3D = { depth: { travel: 0 }, attention: { turn: 0, pitch: 0 } };
const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);
const SIDE_DEG = 45;
const HEADING_DEG = { left: -SIDE_DEG, right: SIDE_DEG, front: 0 };
const TURN_SECONDS = 0.4;
const WHEEL_TURNS = 1;
const WHEEL_TURNS_MAX = 3;
const WHEEL_EASE = 0.12;
export class ActorModel {
    constructor(spec, opts = {}) {
        this.headingGoal = 'front';
        this.headingFrom = 0;
        this.headingDeg = 0;
        this.headingT = 1;
        this.loco = new LocomotionDriver();
        this.source = null;
        this.contrib = new Map();
        this.easing = new Map();
        this.postureNow = null;
        this.out = null;
        this.saccade = { x: 0, y: 0 };
        this.gestures = [];
        this.lastGesture = null;
        this.sentGesture = null;
        this.disposed = false;
        this.ends = new Map();
        this.settledFired = true;
        this.clock = 0;
        this.moodKey = '';
        this.moodT = 0;
        this.fallbackPhase = 0;
        this.wheelRate = 0;
        this.wheelDir = 1;
        this.shut = 0;
        this.pendingBlink = null;
        this.lid = 0;
        this.held = false;
        this.speech = null;
        this.acting = null;
        this.chest = 1;
        this.fire = null;
        this.has = (l) => this.built.has(l);
        this.spec = spec;
        this.opts = { blink: true, ...opts };
        this.rand = opts.random ?? Math.random;
        this.built = buildModel(spec);
        this.frame = defaultFrame(spec.slug);
        this.interp = new FrameInterpolator(this.frame, opts.interpolation);
        this.micro = new IdleMicroMotion(opts.micro);
        this.engine = new MotionEngine(this.resolve());
        this.blinkIn = this.nextBlinkGap();
        this.sync();
        this.settle();
    }
    setPoseSource(source) {
        this.source = source;
        for (const bucket of this.contrib.values())
            bucket.delete('perform');
        if (source)
            this.contrib.get('mood')?.delete('mood');
        if (!source && this.postureNow)
            this.writePosture(this.targetPosture());
        this.refreshPose();
    }
    refreshPose() {
        this.tickSource(0);
        this.flush();
    }
    tickSource(dt) {
        for (const bucket of this.contrib.values())
            bucket.delete('perform');
        if (!this.source || this.disposed)
            return;
        if (dt > 0 && this.postureNow)
            this.writePosture(easePosture(this.postureNow, this.targetPosture(), dt));
        const source = this.source;
        const poses = source.tick(dt, {
            busy: (this.speech !== null && !this.speech.ended) || this.gestures.length > 0,
            spec: this.spec,
            has: this.has,
            reduced: this.reduced,
            frame: this.frame,
            blink: this.opts.blink === true && !this.reduced,
            solveArm: (arm, key) => {
                const rig = armRig(this.spec, arm);
                return boundArm(rig, armPose(rig, boundKey(rig, key)));
            },
        });
        if (this.source !== source)
            return;
        for (const t of Object.keys(poses))
            this.set(t, 'perform', poses[t]);
        if (source.eyesShut)
            this.lid = 1;
        else if (this.shut <= 0)
            this.lid = 0;
    }
    get object() {
        return this.built.object;
    }
    get parts() {
        return this.built;
    }
    get current() {
        return this.frame;
    }
    get goal() {
        return this.interp.goal;
    }
    get settling() {
        return this.interp.settling;
    }
    muteMark(mark, on) {
        const group = this.object.getObjectByName('fx-mark');
        if (group)
            group.visible = !(on && resolveEmotion(this.frame.emotion, this.opts.emotions).mark === mark);
    }
    act(pose) {
        this.acting = pose;
        this.fillChest();
        this.updateFace();
    }
    fillChest() {
        const k = 1 + 0.035 * (this.acting?.inhale ?? 0);
        this.built.mood.node.scale.y *= k / this.chest;
        this.chest = k;
    }
    facePoints() {
        const face = this.built.face;
        if (!face || face.eyes.length < 2)
            return null;
        this.built.object.updateWorldMatrix(true, true);
        const m = face.mouth.node;
        const [left, right] = face.eyes.map((e) => e.node.getWorldPosition(new THREE.Vector3()));
        const mouth = m.getWorldPosition(new THREE.Vector3());
        const { y: eyeY, r } = this.spec.eyes;
        const rise = left.y - mouth.y + (this.spec.crown === undefined ? r * 3.6 : eyeY - this.spec.crown);
        const points = [mouth, left, right,
            m.localToWorld(new THREE.Vector3(0, rise, 0)), m.localToWorld(new THREE.Vector3(0, 0, 30))];
        const fire = this.fireOffset();
        if (fire)
            points.push(m.localToWorld(fire.clone()));
        return points;
    }
    fireOffset() {
        if (this.fire?.spec !== this.spec) {
            const art = this.spec.render({ emotion: resolveEmotion('neutral'), intensity: 1 });
            const at = /data-fx="fire" data-x="([\d.]+)" data-y="([\d.]+)"/.exec(JSON.stringify(art).replace(/\\"/g, '"'));
            this.fire = {
                spec: this.spec,
                at: at && art.mouth ? new THREE.Vector3(Number(at[1]) - art.mouth.cx, art.mouth.cy - Number(at[2]), 0) : null,
            };
        }
        return this.fire.at;
    }
    get reduced() {
        return !!this.opts.reducedMotion;
    }
    setReducedMotion(on) {
        if (on === this.reduced)
            return;
        this.opts = { ...this.opts, reducedMotion: on };
        if (on)
            this.finish();
    }
    get motion() {
        return this.engine.settings;
    }
    resolve() {
        return resolveMotion(this.spec.motion, this.opts.motion, this.motionOverrides, MOTION_3D);
    }
    setMotion(overrides) {
        this.motionOverrides = overrides;
        this.engine.settings = this.resolve();
        if (this.reduced)
            this.settle();
    }
    get heading() {
        return this.headingGoal;
    }
    turnTo(heading) {
        if (this.disposed)
            return;
        if (!HEADINGS.includes(heading)) {
            this.opts.onInvalidFrame?.({ channel: 'heading', value: heading, kept: this.headingGoal });
            return;
        }
        if (heading !== this.headingGoal) {
            this.headingGoal = heading;
            this.headingFrom = this.headingDeg;
            this.headingT = 0;
        }
        if (this.reduced || this.held) {
            this.landTurn();
            this.flush();
        }
    }
    landTurn() {
        this.headingDeg = HEADING_DEG[this.headingGoal];
        this.headingT = 1;
    }
    tickTurn(dt) {
        if (this.headingT >= 1)
            return;
        this.headingT = Math.min(1, this.headingT + dt / TURN_SECONDS);
        const k = this.headingT * this.headingT * (3 - 2 * this.headingT);
        this.headingDeg = this.headingFrom + (HEADING_DEG[this.headingGoal] - this.headingFrom) * k;
    }
    get turn() {
        return { ...DEFAULT_TURN3D, ...this.spec.body3d?.turn };
    }
    apply(frame) {
        if (this.disposed)
            return;
        let clean = sanitizeFrame(frame, this.frame, (issue) => {
            if (!this.disposed)
                this.opts.onInvalidFrame?.(issue);
        });
        if (clean.character !== undefined && clean.character !== this.spec.slug) {
            const spec = knownCharacter(clean.character);
            if (spec)
                this.setCharacter(spec);
            else {
                if (!this.disposed)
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
        if (this.reduced)
            this.interp.finish();
        else if (this.held)
            this.interp.land('mouthOpen');
        this.frame = this.interp.current;
        this.sync();
        if (this.reduced)
            this.settle();
        else
            this.flush();
    }
    finish() {
        this.landTurn();
        this.interp.finish();
        this.frame = this.interp.current;
        this.sync();
        this.writePosture(this.targetPosture());
        if (!this.drivenGait())
            this.tickLocomotion(1);
        this.wheelRate = 0;
        this.settle();
    }
    setCharacter(spec) {
        if (this.disposed)
            return;
        const parent = this.built.object.parent;
        this.built.dispose();
        this.spec = spec;
        this.built = buildModel(spec);
        parent?.add(this.built.object);
        this.contrib.clear();
        this.easing.clear();
        this.postureNow = null;
        this.gestures = [];
        this.endGone('interrupted');
        this.engine.settings = this.resolve();
        this.apply({ character: spec.slug });
        this.finish();
    }
    tick(dt) {
        if (this.held || !Number.isFinite(dt) || dt < 0)
            return;
        this.speech?.update(dt);
        if (this.disposed)
            return;
        dt = Math.min(dt, 0.1);
        this.clock += dt;
        if (this.interp.settling) {
            this.frame = this.interp.tick(dt * 1000);
            this.sync();
            if (this.disposed)
                return;
        }
        if (this.reduced) {
            this.settle();
            return;
        }
        this.tickTurn(dt);
        this.tickLocomotion(dt);
        this.tickWheels(dt);
        const m = this.micro.tick(dt, this.frame);
        this.set('torso', 'micro', m.torso);
        this.set('head', 'micro', m.head);
        this.saccade = m.gaze;
        this.tickMood(dt);
        this.tickGestures(dt);
        this.tickEase(dt);
        this.tickBlink(dt);
        this.tickSource(dt);
        this.runEngine(dt, false);
        this.flush();
    }
    targetPosture() {
        return resolvePosture(this.frame.emotion, this.frame.intensity, this.spec.posture);
    }
    writePosture(p) {
        this.postureNow = p;
        const posture = posturePoses(p);
        for (const l of Object.keys(posture))
            this.set(l, 'posture', posture[l]);
    }
    sync() {
        if (!this.source || this.reduced || !this.postureNow)
            this.writePosture(this.targetPosture());
        this.built.object.scale.x = this.frame.facing === 'left' ? -1 : 1;
        const g = this.frame.gesture;
        if (g && g !== this.lastGesture)
            this.playGesture(g);
        this.lastGesture = g;
        if (this.disposed)
            return;
        this.opts.onFrame?.(this.frame);
        if (!this.disposed && !this.interp.settling && !this.settledFired) {
            this.settledFired = true;
            this.opts.onSettled?.(this.frame);
        }
    }
    set(t, source, pose) {
        let bucket = this.contrib.get(t);
        if (!bucket) {
            bucket = new Map();
            this.contrib.set(t, bucket);
        }
        bucket.set(source, pose);
    }
    drivenGait() {
        const l = this.frame.locomotion;
        if (l !== 'walk' && l !== 'fly' && l !== 'roll')
            return null;
        const has = (t) => t === 'root' || t === 'torso' || this.has(t);
        return drivesGait(l, has, this.spec.gaits) ? l : null;
    }
    tickLocomotion(dt) {
        const speed = Math.max(0.3, this.frame.speed);
        const gait = this.drivenGait();
        const table = gait !== 'walk' ? undefined : this.spec.walkStyle === 'weighted' ? WEIGHTED_WALK_3D : WALK_3D;
        this.loco.advance(dt, gait, speed, table);
        for (const t of LOCO_TARGETS) {
            if (t !== 'root' && t !== 'torso' && !this.has(t))
                continue;
            this.set(t, 'loco', this.loco.pose(t));
        }
        if (this.spec.walkStyle)
            for (const t of FOLLOW_TARGETS)
                if (this.has(t))
                    this.set(t, 'loco', this.loco.pose(t));
        const l = this.frame.locomotion;
        if (gait === null && (l === 'walk' || l === 'fly')) {
            this.fallbackPhase = wrapPhase(this.fallbackPhase + dt / (LOCO_FALLBACK_DUR[l] / speed));
            this.set('root', 'locoFallback', samplePhase(LOCO_FALLBACK_POSES[l], this.fallbackPhase));
        }
        else {
            this.fallbackPhase = 0;
            this.set('root', 'locoFallback', {});
        }
    }
    tickWheels(dt) {
        const rolling = this.drivenGait() === 'roll';
        if (!rolling && this.wheelRate === 0)
            return;
        const turns = Math.min(WHEEL_TURNS_MAX, WHEEL_TURNS * Math.max(0.3, this.frame.speed));
        const way = this.headingGoal === 'front' ? this.frame.facing : this.headingGoal;
        const dir = way === 'left' ? -1 : 1;
        const k = 1 - Math.exp(-dt / WHEEL_EASE);
        this.wheelDir = this.wheelRate === 0 ? dir : this.wheelDir + (dir - this.wheelDir) * k;
        this.wheelRate += ((rolling ? turns * Math.PI * 2 : 0) - this.wheelRate) * k;
        if (!rolling && this.wheelRate < 0.1)
            this.wheelRate = 0;
        const step = this.wheelRate * dt;
        const z = -step * this.wheelDir * Math.sign(this.built.object.scale.x);
        for (const { node, along } of this.built.axles) {
            if (along === 'z')
                node.rotation.z += z;
            else
                node.rotation.x += step;
        }
    }
    tickMood(dt) {
        const speed = Math.max(0.3, this.frame.speed);
        const m = MOOD_POSES[this.frame.emotion];
        if (this.source)
            return this.set('mood', 'mood', {});
        const key = `${this.frame.emotion}|${speed}`;
        if (key !== this.moodKey) {
            if (!this.moodKey.startsWith(`${this.frame.emotion}|`))
                this.moodT = 0;
            this.moodKey = key;
        }
        else {
            this.moodT += dt;
        }
        const u = this.moodT / (m.dur / speed);
        this.set('mood', 'mood', m.once && u >= 1 ? {} : samplePhase(m.keys, u));
    }
    playGesture(g, opts = {}) {
        const onEnd = opts?.onEnd;
        if (this.disposed)
            return;
        const plan = this.planFor(g);
        if (this.disposed)
            return;
        if (plan === null)
            return onEnd?.('skipped');
        if (plan.mode === 'blocked') {
            this.clearGesture(g);
            if (this.disposed)
                return;
            this.opts.onGestureBlocked?.(g, plan.reason);
            if (this.disposed)
                return;
            return onEnd?.('blocked');
        }
        if (this.reduced) {
            this.clearGesture(g);
            if (this.disposed)
                return;
            return onEnd?.('skipped');
        }
        const driven = this.drivenGait();
        const parts = resolveGesture3D(g, plan, this.spec, this.has, driven ? gaitDrivenLayers(driven) : undefined, this.forwardArm());
        if (!parts.length) {
            this.clearGesture(g);
            if (this.disposed)
                return;
            return onEnd?.('skipped');
        }
        this.gestures = this.gestures.filter((a) => a.gesture !== g);
        this.endGone('interrupted');
        for (const { target, action, extra } of parts) {
            if (extra && this.gestures.some((a) => a.target === target && !a.extra))
                continue;
            this.gestures = this.gestures.filter((a) => a.target !== target);
            this.gestures.push({ gesture: g, target, action, extra, t: 0 });
            this.dropEase(target);
        }
        this.dropOrphans();
        this.endGone('interrupted');
        if (onEnd)
            this.ends.set(g, onEnd);
    }
    stopGesture() {
        if (this.disposed)
            return;
        const ends = [...this.ends.values()];
        this.ends.clear();
        const running = this.gestures.length > 0;
        this.gestures = [];
        const settle = this.held && this.easing.size > 0;
        if (this.held)
            this.dropEase();
        const snap = this.held || this.reduced;
        for (const [target, bucket] of this.contrib) {
            const pose = bucket.get('gesture');
            if (!pose)
                continue;
            bucket.delete('gesture');
            if (snap)
                continue;
            this.easing.set(target, { from: pose, t: 0 });
            bucket.set('stop', pose);
        }
        if (snap && (running || settle)) {
            this.runEngine(0, true);
            this.flush();
        }
        try {
            if (this.interp.goal.gesture !== null)
                this.commit({ gesture: null });
        }
        finally {
            reportAll(ends, 'interrupted', () => this.disposed);
        }
    }
    tickEase(dt) {
        for (const [target, e] of this.easing) {
            e.t += dt;
            const k = (e.t * 1000) / STOP_EASE;
            if (k >= 1)
                this.dropEase(target);
            else
                this.set(target, 'stop', fadePose(e.from, 1 - k * k * (3 - 2 * k)));
        }
    }
    dropEase(target) {
        for (const t of target ? [target] : [...this.easing.keys()]) {
            this.easing.delete(t);
            this.contrib.get(t)?.delete('stop');
        }
    }
    dropOrphans() {
        const alive = new Set(this.gestures.filter((a) => !a.extra).map((a) => a.gesture));
        this.gestures = this.gestures.filter((a) => alive.has(a.gesture));
    }
    endGone(how) {
        for (const [g, onEnd] of this.ends) {
            if (this.gestures.some((a) => a.gesture === g))
                continue;
            this.ends.delete(g);
            onEnd(how);
        }
    }
    forwardArm() {
        const way = HEADING_DEG[this.heading] * Math.sign(this.object.scale.x);
        return way < 0 ? 'nearArm' : way > 0 ? 'farArm' : undefined;
    }
    planFor(g) {
        if (!isKnownGesture(g)) {
            this.opts.onInvalidFrame?.({ channel: 'gesture', value: g, kept: null });
            return null;
        }
        const hasLayer = (cls) => {
            const t = gestureTarget(cls);
            return t === 'root' || t === 'body' || (t !== null && this.has(t));
        };
        return planGesture(g, this.frame.locomotion, this.drivenGait(), hasLayer, this.spec.gestureFallback, this.spec);
    }
    tickGestures(dt) {
        const done = new Set();
        for (const bucket of this.contrib.values())
            bucket.delete('gesture');
        this.gestures = this.gestures.filter((a) => {
            a.t += dt;
            if (a.t >= a.action.dur) {
                done.add(a.gesture);
                return false;
            }
            this.set(a.target, 'gesture', sampleAction(a.action, a.t / a.action.dur));
            return true;
        });
        this.dropOrphans();
        for (const g of done)
            if (!this.gestures.some((a) => a.gesture === g))
                this.clearGesture(g);
        this.endGone('done');
    }
    clearGesture(g) {
        if (this.interp.goal.gesture === g)
            this.commit({ gesture: null });
    }
    nextBlinkGap() {
        const s = blinkStyle(this.frame.emotion);
        return s.minGap + this.rand() * (s.maxGap - s.minGap);
    }
    get paused() {
        return this.held;
    }
    pause() {
        if (this.held || this.disposed)
            return;
        this.held = true;
        this.speech?.hold();
    }
    resume() {
        if (!this.held)
            return;
        this.held = false;
        this.speech?.release();
    }
    blink() {
        if (this.reduced || this.held)
            return;
        this.shut = blinkStyle(this.frame.emotion).dur;
    }
    tickBlink(dt) {
        if (this.shut > 0)
            this.shut = Math.max(0, this.shut - dt);
        if (this.pendingBlink !== null) {
            this.pendingBlink -= dt;
            if (this.pendingBlink <= 0) {
                this.pendingBlink = null;
                this.blink();
            }
        }
        if (this.opts.blink && !this.source) {
            this.blinkIn -= dt;
            if (this.blinkIn <= 0) {
                const s = blinkStyle(this.frame.emotion);
                this.blink();
                if (this.rand() < s.doubleChance)
                    this.pendingBlink = s.dur + 0.09;
                this.blinkIn = this.nextBlinkGap();
            }
        }
        const target = this.shut > 0 ? 1 : 0;
        this.lid += (target - this.lid) * (1 - Math.exp(-dt / 0.03));
        if (Math.abs(target - this.lid) < 1e-3)
            this.lid = target;
    }
    speak(input, options = {}) {
        if (this.disposed)
            return unspoken();
        const [said, opts] = speakArgs(input, options);
        const track = new SpeechTrack(said, { mouths: this.spec.mouths, ...opts }, (viseme, mouthOpen) => this.apply({ viseme, mouthOpen }));
        const previous = this.speech;
        this.speech = track;
        previous?.end('interrupted');
        track.update(0);
        if (this.held)
            track.hold();
        return track;
    }
    intentGaze() {
        const bias = resolveEmotion(this.frame.emotion, this.opts.emotions).gaze;
        const k = this.frame.intensity;
        return {
            x: clamp1(this.frame.gaze.x + (bias?.x ?? 0) * k),
            y: clamp1(this.frame.gaze.y + (bias?.y ?? 0) * k),
        };
    }
    basePose(t) {
        const parts = [];
        const bucket = this.contrib.get(t);
        if (bucket)
            for (const [src, p] of bucket)
                if (src !== 'motion')
                    parts.push(p);
        return composePoses(parts);
    }
    runEngine(dt, snap) {
        const out = this.engine.tick(dt, {
            frame: this.frame,
            gaze: this.intentGaze(),
            has: this.has,
            pose: (t) => this.basePose(t),
        }, snap);
        for (const bucket of this.contrib.values())
            bucket.delete('motion');
        for (const t of Object.keys(out.poses))
            this.set(t, 'motion', out.poses[t]);
        this.out = out;
        if (out.blink && this.opts.blink && !this.reduced)
            this.blink();
    }
    settle() {
        this.easing.clear();
        for (const bucket of this.contrib.values()) {
            bucket.delete('micro');
            bucket.delete('gesture');
            bucket.delete('stop');
            bucket.delete('mood');
            bucket.delete('locoFallback');
        }
        if (this.reduced) {
            this.landTurn();
            this.gestures = [];
            this.endGone('interrupted');
            this.shut = 0;
            this.lid = 0;
            this.saccade = { x: 0, y: 0 };
        }
        this.tickSource(0);
        this.runEngine(0, true);
        this.flush();
    }
    flush() {
        const turn = this.turn;
        const look = this.out?.look ?? { x: 0, y: 0 };
        const yaw = this.out?.yaw ?? { body: 0, head: 0 };
        const writePose = (node, base, p, rx = 0, ry = 0) => {
            node.position.set(base.x + (p.x ?? 0), base.y - (p.y ?? 0), base.z + (p.z ?? 0));
            node.rotation.set(rx + (p.rotX ?? 0) * D2R, ry + (p.rotY ?? 0) * D2R, -(p.rot ?? 0) * D2R, 'YXZ');
            const sx = p.sx ?? 1;
            node.scale.set(sx, p.sy ?? 1, sx);
        };
        for (const [t, joint] of this.built.joints) {
            const p = composePoses(this.contrib.get(t)?.values() ?? []);
            let rx = 0;
            let ry = 0;
            if (t === 'root')
                ry = (yaw.body * turn.body + this.headingDeg * Math.sign(this.built.object.scale.x)) * D2R;
            if (t === 'head') {
                ry = ((yaw.head - yaw.body) * turn.body + look.x * turn.head) * D2R;
                rx = look.y * turn.pitch * D2R;
            }
            writePose(joint.node, joint.base, p, rx, ry);
        }
        const mood = this.built.mood;
        writePose(mood.node, mood.base, composePoses(this.contrib.get('mood')?.values() ?? []));
        this.chest = 1;
        this.fillChest();
        const shadow = this.built.shadow;
        if (shadow) {
            const root = this.built.joints.get('root');
            const body = this.built.joints.get('body');
            shadow.position.x = root.node.position.x + body.node.position.x;
            shadow.position.z = root.node.position.z + body.node.position.z;
            const lift = Math.max(0, root.node.position.y - root.base.y + body.node.position.y - body.base.y);
            const k = Math.max(0.6, 1 - lift / 60);
            const r = this.spec.body3d?.shadow ?? 50;
            shadow.scale.set(r * k, r * 0.45 * k, 1);
        }
        this.updateFace();
    }
    updateFace() {
        const face = this.built.face;
        if (!face)
            return;
        this.updateFeatures();
        face.fx ?? (face.fx = new Expression3D(this.built, this.spec));
        face.fx.update(this.mouthFrame(), resolveEmotion(this.frame.emotion, this.opts.emotions), this.acted || (this.speech !== null && !this.speech.ended), this.lid > 0.5, this.source !== null);
    }
    get acted() {
        return this.acting !== null && (this.speech === null || this.speech.ended);
    }
    mouthFrame() {
        if (!this.acted)
            return this.frame;
        const { mouth } = this.acting;
        return { ...this.frame, viseme: mouth < 0.45 ? 'u' : 'aa', mouthOpen: mouth };
    }
    updateFeatures() {
        const face = this.built.face;
        const e = resolveEmotion(this.frame.emotion, this.opts.emotions);
        const k = Math.max(0, Math.min(1, this.frame.intensity));
        const squint = e.squint * k;
        const s = eyeWidenScale(e.wide * k);
        const bias = e.gaze;
        const gx = clamp1(this.frame.gaze.x + (bias?.x ?? 0) * this.frame.intensity + this.saccade.x);
        const gy = clamp1(this.frame.gaze.y + (bias?.y ?? 0) * this.frame.intensity + this.saccade.y);
        for (const eye of face.eyes) {
            eye.node.scale.set(s, s * (1 - 0.5 * squint), s);
            eye.iris.position.x = gx * eye.travel;
            eye.iris.position.y = -gy * eye.travel;
        }
        const lines = BROW_LINES[e.brow];
        const raise = this.frame.browRaise * 5;
        face.brows.forEach((b, i) => {
            const [l, r] = lines[i] ?? [0, 0];
            b.mesh.position.set(0, -(l + r) / 2 + raise, 0);
            b.mesh.rotation.set(0, 0, Math.PI / 2 - Math.atan2(r - l, 2 * b.half));
        });
        const drawn = this.mouthFrame();
        const named = VISEMES[drawn.viseme];
        const v = named.as ? VISEMES[named.as] : named;
        const o = Math.max(v.o, drawn.mouthOpen);
        const w = (v.w ?? 1) / (v.r ?? 1);
        const m = face.mouth;
        if (m.beak) {
            const open = v.closed ? 0 : 1.5 + o * 14;
            m.smile.visible = m.press.visible = m.open.visible = m.tongue.visible = false;
            const b = m.beak;
            b.upper.scale.x = w;
            b.lower.scale.set(w, 1 + open / (4 * b.half), 1);
            b.lower.position.y = b.rest - open / 4;
            b.tongue.visible = !!v.tongue && o > 0.3;
            b.tongue.position.y = -1 - open * 0.45;
            b.tongue.scale.set(4 * w, Math.max(0.01, open * 0.28), 2);
            return;
        }
        const closed = v.closed === true || o < 0.06;
        m.smile.visible = closed && !v.closed;
        m.press.visible = closed && !!v.closed;
        m.smile.scale.x = m.press.scale.x = w;
        m.open.visible = !closed;
        if (!closed) {
            m.open.scale.set(m.half * w, 2 + o * 7, 1.2);
            m.tongue.visible = !!v.tongue && o > 0.3;
            m.tongue.position.set(0, -0.4, 0.35);
            m.tongue.scale.set(0.5, 0.5, 0.6);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.gestures = [];
        this.ends.clear();
        this.speech?.stop();
        this.speech = null;
        this.contrib.clear();
        this.easing.clear();
        this.postureNow = null;
        this.built.dispose();
    }
    takeSpeech() {
        const speech = this.speech;
        this.speech = null;
        return speech;
    }
    takePending() {
        const pending = [...this.ends.values()];
        this.ends.clear();
        return pending;
    }
}
