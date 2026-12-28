import { Performer } from '../perform.js';
import { defaultFrame } from '../types.js';
import { effect, EFFECTS, EFFECT_NAMES } from '../effects.js';
import { cuesFromWords } from '../speech-adapters.js';
import { ALL, VERBS, cueCommand, own, parseCommand, quote, } from './commands.js';
import { CueParser } from './cues.js';
import { buildTools, TOOL_PREFIX } from './tools.js';
const LASTING_EFFECT = 5;
function builtIn(actor) {
    if (typeof actor.effectAnchors !== 'function')
        return false;
    return {
        names: EFFECT_NAMES,
        play: (name) => effect(actor, name, Number.isFinite(EFFECTS[name].duration) ? {} : { duration: LASTING_EFFECT }),
    };
}
const RESERVED = ['child', 'left', 'right', 'up', 'down'];
const LOOK = [
    ['child', { x: 0, y: 0 }], ['left', { x: -0.8, y: 0 }], ['right', { x: 0.8, y: 0 }],
    ['up', { x: 0, y: -0.7 }], ['down', { x: 0, y: 0.7 }],
];
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
const ARGS = ['who', 'text', 'state', 'reaction', 'size', 'gesture', 'emotion', 'intensity', 'at', 'heading', 'effect', 'seconds', 'name'];
const MAX_ARGS = 10000;
const MAX_CLEAN = 20000;
const MAX_CUES = 40;
const MAX_SCENE = 100;
const MAX_DEPTH = 6;
const STREAM_IDLE = 60;
const PATIENCE = { react: 15, gesture: 10, effect: 30 };
const clampGaze = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : 0);
const letters = (s) => s.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
const speakable = (s) => /[\p{L}\p{N}]/u.test(s);
function timings(words) {
    if (!Array.isArray(words))
        return [];
    return words.slice(0, 2000).filter((w) => typeof w?.word === 'string' && Number.isFinite(w.start) && Number.isFinite(w.end));
}
function wordTime(words, before, total) {
    const sizes = words.map((w) => letters(w.word));
    const target = (before / Math.max(1, total)) * sizes.reduce((a, b) => a + b, 0);
    let seen = 0;
    let best = 0;
    let nearest = Infinity;
    for (let i = 0; i <= words.length; i++) {
        const off = Math.abs(seen - target);
        if (off < nearest) {
            nearest = off;
            best = i;
        }
        seen += sizes[i] ?? 0;
    }
    return best < words.length ? words[best].start : words[words.length - 1].end;
}
const positive = (n, fallback) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback;
export class Director {
    constructor(opts) {
        this.members = new Map();
        this.targets = new Map(LOOK);
        this.lines = [];
        this.current = null;
        this.tasks = new Set();
        this.running = new Set();
        this.timers = new Set();
        this.resumers = [];
        this.stamps = [];
        this.recent = [];
        this.held = false;
        this.telling = false;
        this.halting = false;
        this.dead = false;
        this.opts = opts;
        const ids = Object.keys(opts.cast);
        if (!ids.length)
            throw new TypeError('a director needs at least one character');
        for (const id of ids) {
            if (!ID.test(id) || RESERVED.includes(id))
                throw new TypeError(`unusable character name ${quote(id)}`);
        }
        ids.forEach((id, i) => {
            const m = opts.cast[id];
            this.members.set(id, {
                ...m, id, at: m.place ?? i,
                effects: m.effects ?? builtIn(m.actor), face: {}, by: {}, turned: false,
                ours: !m.performer, show: m.performer ?? new Performer(m.actor),
            });
        });
        for (const [name, at] of Object.entries(opts.targets ?? {})) {
            if (ID.test(name) && !ids.includes(name))
                this.targets.set(name, { x: clampGaze(at?.x), y: clampGaze(at?.y) });
        }
        this.scenes = new Map(Object.entries(opts.scenes ?? {}).filter(([n]) => ID.test(n)));
        const l = opts.limits ?? {};
        this.max = {
            maxSpeech: positive(l.maxSpeech, 400),
            maxStream: positive(l.maxStream, 2000),
            maxQueue: positive(l.maxQueue, 8),
            maxWait: positive(l.maxWait, 10),
            rate: l.rate ?? { max: 60, seconds: 10 },
        };
        const allow = (all, only) => (only ? all.filter((x) => only.includes(x)) : [...all]);
        const effects = [...new Set([...this.members.values()].flatMap((m) => [...(m.effects ? m.effects.names : [])]))];
        const vocabulary = {
            who: ids,
            state: allow(ALL.state, l.states),
            reaction: allow(ALL.reaction, l.reactions),
            size: ALL.size,
            gesture: allow(ALL.gesture, l.gestures),
            emotion: allow(ALL.emotion, l.emotions),
            at: [...this.targets.keys(), ...(ids.length > 1 ? ids : [])],
            heading: [...this.members.values()].some((m) => m.actor.turnTo) ? ALL.heading : [],
            effect: allow(effects, l.effects),
            scene: [...this.scenes.keys()],
        };
        this.rules = {
            verbs: new Set(allow(VERBS, l.commands)),
            vocabulary,
            maxText: this.max.maxSpeech + MAX_CUES * 16,
            maxWait: this.max.maxWait,
        };
    }
    get paused() {
        return this.held;
    }
    tools(format, opts) {
        return buildTools(this.rules, (format ?? 'json-schema'), opts);
    }
    get vocabulary() {
        return this.rules.vocabulary;
    }
    get verbs() {
        return VERBS.filter((v) => this.rules.verbs.has(v));
    }
    get cast() {
        return [...this.members.values()].map((m) => ({ id: m.id, ...(m.about ? { about: m.about } : {}) }));
    }
    run(command) {
        return this.start(command, true).done;
    }
    callTool(name, args) {
        const refuse = (reason) => Promise.resolve(this.note({ status: 'rejected', reason }));
        if (typeof name !== 'string' || !name.startsWith(TOOL_PREFIX))
            return refuse(`unknown tool ${quote(name)}`);
        let input = args ?? {};
        if (typeof input === 'string') {
            if (input.length > MAX_ARGS)
                return refuse('arguments are too long');
            try {
                input = JSON.parse(input || '{}');
            }
            catch {
                return refuse('arguments are not valid JSON');
            }
        }
        if (typeof input !== 'object' || input === null || Array.isArray(input))
            return refuse('arguments must be an object');
        const command = {};
        for (const key of ARGS)
            command[key] = own(input, key);
        command.do = name.slice(TOOL_PREFIX.length);
        return this.run(command);
    }
    live(options = {}) {
        const who = options.who ?? this.first;
        const refusal = this.dead ? 'the director is gone'
            : !this.rules.verbs.has('say') ? 'the app does not allow "say"'
                : !this.members.has(who) ? `unknown character ${quote(who)}`
                    : !this.spend() ? 'too many commands; slow down' : '';
        const { line, task } = this.newLine(who);
        if (refusal)
            line.settle('rejected', refusal);
        else
            this.enqueue(line);
        const parser = new CueParser();
        const state = { speaker: who, cues: 0 };
        let clean = '';
        let buffer = '';
        let spoken = 0;
        let over = false;
        let quietFor;
        const say = (text) => {
            if (!text.trim() || spoken > this.max.maxStream)
                return;
            spoken += text.trim().length;
            if (spoken > this.max.maxStream) {
                this.note({ status: 'rejected', do: 'say', who, reason: `too much text (limit ${this.max.maxStream} characters)` });
            }
            else
                line.parts.push({ text });
        };
        const flush = (all) => {
            for (;;) {
                const end = /[.!?\u2026\u061f\u3002]+["')\u00bb\u201d\u2019]*\s|\n/.exec(buffer);
                let cut = end ? end.index + end[0].length : -1;
                if (cut < 0 && buffer.length > 200)
                    cut = buffer.lastIndexOf(' ', 200) + 1 || 200;
                if (cut < 0)
                    break;
                say(buffer.slice(0, cut));
                line.parts.push({ brk: true });
                buffer = buffer.slice(cut);
            }
            if (all) {
                say(buffer);
                buffer = '';
            }
        };
        const feed = (tokens) => {
            let out = '';
            for (const t of tokens) {
                if (line.over) {
                    if (t.type === 'text')
                        out += t.text;
                }
                else if (t.type === 'text') {
                    out += t.text;
                    buffer += t.text;
                    flush(false);
                }
                else {
                    flush(true);
                    this.cue(t, line, state);
                }
            }
            clean += out;
            this.pump();
            return out;
        };
        const end = () => {
            if (over)
                return '';
            over = true;
            quietFor?.();
            const out = feed(parser.end());
            flush(true);
            line.closed = true;
            this.pump();
            return out;
        };
        const listen = () => {
            quietFor?.();
            if (!line.over)
                quietFor = this.after(STREAM_IDLE, end);
        };
        listen();
        void task.done.then(() => quietFor?.());
        return {
            push: (chunk) => {
                if (over || typeof chunk !== 'string')
                    return '';
                listen();
                return feed(parser.push(chunk.slice(0, Math.max(0, MAX_CLEAN - clean.length))));
            },
            end,
            get text() {
                return clean;
            },
            stop: () => {
                over = true;
                quietFor?.();
                task.cancel('stopped');
            },
            done: task.done,
        };
    }
    play(scene) {
        let stopped = false;
        let count = 0;
        const tasks = new Set();
        const problems = [];
        const run = { taken: [] };
        const fits = (node, depth) => {
            if (++count > MAX_SCENE || depth > MAX_DEPTH || typeof node !== 'object' || node === null)
                return false;
            const list = own(node, 'seq') ?? own(node, 'all');
            if (list === undefined)
                return true;
            return Array.isArray(list) && list.every((n) => fits(n, depth + 1));
        };
        const stop = () => {
            stopped = true;
            for (const t of [...tasks])
                t.cancel('the scene was stopped');
            this.giveBack(run);
            for (const r of this.resumers.splice(0))
                r();
        };
        const step = async (node) => {
            if (stopped)
                return;
            if ('seq' in node) {
                for (const n of node.seq)
                    await step(n);
            }
            else if ('all' in node) {
                await Promise.all(node.all.map(step));
            }
            else {
                while (this.held && !stopped)
                    await new Promise((r) => this.resumers.push(r));
                if (stopped)
                    return;
                const task = own(node, 'do') === 'scene'
                    ? this.refused('scene', 'a scene cannot start a scene')
                    : this.start(node, false, run, own(node, 'keep') === true);
                tasks.add(task);
                const result = await task.done;
                tasks.delete(task);
                if (result.status !== 'done')
                    problems.push(result);
            }
        };
        const end = (status, reason) => ({ status, do: 'scene', ...(reason ? { reason } : {}), problems });
        if (this.dead || !fits(scene, 0)) {
            const reason = this.dead ? 'the director is gone' : 'not a scene, or too large';
            return { stop() { }, done: Promise.resolve(end('rejected', reason)) };
        }
        this.running.add(stop);
        const done = step(scene).then(() => end(stopped ? 'interrupted' : 'done', stopped ? 'the scene was stopped' : undefined), () => end('rejected', 'the scene could not run')).then((r) => {
            this.giveBack(run);
            this.running.delete(stop);
            return r;
        });
        return { stop, done };
    }
    pause() {
        if (this.held || this.dead)
            return;
        this.held = true;
        for (const m of this.members.values())
            m.show.pause();
        for (const t of this.timers) {
            clearTimeout(t.id);
            t.left = Math.max(0, t.left - (Date.now() - t.since));
        }
    }
    resume() {
        if (!this.held)
            return;
        this.held = false;
        for (const m of this.members.values())
            m.show.resume();
        for (const t of this.timers)
            this.arm(t);
        for (const r of this.resumers.splice(0))
            r();
        this.pump();
    }
    stop() {
        if (this.halting || this.dead)
            return;
        this.halting = true;
        for (const s of [...this.running])
            s();
        for (const t of [...this.tasks].reverse())
            t.cancel('stopped');
        for (const m of this.members.values()) {
            m.before = undefined;
            m.face = {};
            m.by = {};
            m.turned = false;
            m.show.stop();
            const { emotion, intensity, gaze, browRaise, yaw } = defaultFrame(m.id);
            m.show.setFace({ emotion, intensity, gaze, browRaise, yaw });
            if (m.home)
                m.actor.turnTo?.(m.home);
            m.home = undefined;
        }
        this.halting = false;
        this.pump();
    }
    describe() {
        const v = this.rules.vocabulary;
        const speaking = this.current?.speech ? this.current.who : '';
        return {
            characters: [...this.members.values()].map((m) => {
                const cannot = m.actor.planFor ? v.gesture.filter((g) => m.actor.planFor(g) === null) : [];
                return {
                    id: m.id,
                    ...(m.about ? { about: m.about } : {}),
                    state: m.show.state,
                    emotion: m.actor.goal?.emotion ?? 'neutral',
                    ...(m.actor.heading && m.actor.heading !== 'front' ? { heading: m.actor.heading } : {}),
                    speaking: m.id === speaking,
                    ...(cannot.length ? { cannot } : {}),
                };
            }),
            paused: this.held,
            linesWaiting: this.lines.length,
            can: {
                commands: this.verbs,
                states: v.state, reactions: v.reaction, gestures: v.gesture,
                emotions: v.emotion, lookAt: v.at, headings: v.heading, effects: v.effect, scenes: v.scene,
            },
            recent: this.recent.slice(),
        };
    }
    destroy() {
        if (this.dead)
            return;
        this.stop();
        if (this.held)
            this.resume();
        this.dead = true;
        for (const m of this.members.values())
            if (m.ours)
                m.show.destroy();
    }
    get first() {
        return this.members.keys().next().value;
    }
    spend() {
        const now = (this.opts.now ?? Date.now)();
        const { max, seconds } = this.max.rate;
        while (this.stamps.length && now - this.stamps[0] >= seconds * 1000)
            this.stamps.shift();
        if (this.stamps.length >= max)
            return false;
        this.stamps.push(now);
        return true;
    }
    note(result) {
        this.recent.push(result);
        if (this.recent.length > 5)
            this.recent.shift();
        queueMicrotask(() => {
            try {
                this.opts.onResult?.(result);
            }
            catch (e) {
                console.error(e);
            }
        });
        return result;
    }
    task(verb, who, begin) {
        let resolve;
        let undo;
        let over = false;
        const settle = (status, reason) => {
            if (over)
                return;
            over = true;
            this.tasks.delete(task);
            resolve(this.note({ status, do: verb, ...(who ? { who } : {}), ...(reason ? { reason } : {}) }));
        };
        const task = {
            done: new Promise((r) => { resolve = r; }),
            cancel: (reason) => {
                if (over)
                    return;
                settle('interrupted', reason);
                undo?.();
            },
        };
        this.tasks.add(task);
        try {
            undo = begin(settle);
        }
        catch {
            settle('dropped', 'the character could not do it');
        }
        return task;
    }
    refused(verb, reason) {
        const result = this.note({ status: 'rejected', ...(verb ? { do: verb } : {}), reason });
        return { done: Promise.resolve(result), cancel() { } };
    }
    start(input, fromModel, run, keep) {
        const verb = typeof input === 'object' && input !== null ? own(input, 'do') : undefined;
        const known = VERBS.includes(verb) ? verb : undefined;
        if (this.dead)
            return this.refused(known, 'the director is gone');
        if (fromModel && verb !== 'stop' && !this.spend())
            return this.refused(known, 'too many commands; slow down');
        const parsed = parseCommand(input, this.rules);
        if (!parsed.ok)
            return this.refused(known, parsed.reason);
        return this.execute(parsed.command, run, keep);
    }
    execute(c, run, keep) {
        if (c.do === 'stop') {
            this.stop();
            return this.task(c.do, undefined, (settle) => settle('done'));
        }
        if (c.do === 'wait')
            return this.task(c.do, undefined, (settle) => this.after(c.seconds, () => settle('done')));
        if (c.do === 'scene') {
            if (this.telling)
                return this.refused(c.do, 'a scene is already playing');
            return this.task(c.do, undefined, (settle) => {
                this.telling = true;
                const over = () => { this.telling = false; };
                const scene = this.play(this.scenes.get(c.name));
                void scene.done.then((r) => {
                    if (r.status !== 'interrupted')
                        over();
                    settle(r.status, r.reason);
                });
                return () => {
                    over();
                    scene.stop();
                };
            });
        }
        const who = c.who ?? this.first;
        const m = this.members.get(who);
        if (c.do === 'say')
            return this.say(c.text, who, run, keep);
        return this.task(c.do, who, (settle) => {
            switch (c.do) {
                case 'state':
                    m.before = undefined;
                    m.show.setState(c.state);
                    return settle('done');
                case 'emote':
                    this.wear(m, 'emotion', { emotion: c.emotion, intensity: c.intensity ?? 0.8 }, run, keep);
                    return settle('done');
                case 'look':
                    this.look(m, c.at, run, keep);
                    return settle('done');
                case 'turnTo':
                    if (!m.actor.turnTo)
                        return settle('rejected', `${who} cannot turn`);
                    this.turnBody(m, c.heading, run, keep);
                    return settle('done');
                case 'react': {
                    const end = this.watched(m, PATIENCE.react, settle);
                    m.show.react(c.reaction, {
                        size: c.size,
                        onEnd: (how) => queueMicrotask(() => {
                            end.settle(how, how === 'done' ? undefined
                                : how === 'interrupted' ? 'something else took its place' : 'another reaction or movement came first');
                            if (!this.dead && m.show.state === 'speaking')
                                this.reface(m);
                        }),
                    });
                    return end.clear;
                }
                case 'gesture': {
                    if (m.actor.planFor?.(c.gesture) === null)
                        return settle('rejected', `${who} has nothing to move for "${c.gesture}"`);
                    const end = this.watched(m, PATIENCE.gesture, settle);
                    m.show.playGesture(c.gesture, {
                        onEnd: (how) => queueMicrotask(() => {
                            if (how === 'done')
                                end.settle('done');
                            else if (how === 'interrupted')
                                end.settle('interrupted', 'another movement took its place');
                            else if (how === 'blocked')
                                end.settle('dropped', 'not possible while doing that');
                            else
                                end.settle('dropped', 'nothing to show (reduced motion, or not on screen)');
                        }),
                    });
                    return end.clear;
                }
                case 'effect': {
                    if (!m.effects || !m.effects.names.includes(c.effect))
                        return settle('rejected', `${who} has no effect "${c.effect}"`);
                    const playing = m.effects.play(c.effect);
                    const end = this.watched(m, PATIENCE.effect, settle, () => playing.stop());
                    void playing.done.then((how) => (how === 'done' ? end.settle('done')
                        : how === 'skipped' ? end.settle('dropped', 'the effect was not shown')
                            : end.settle('interrupted', 'the effect was cut short')), () => end.settle('dropped', 'the effect failed'));
                    return () => {
                        end.clear();
                        playing.stop();
                    };
                }
            }
        });
    }
    watched(m, seconds, settle, giveUp) {
        let clear;
        const wait = () => {
            clear = this.after(seconds, () => {
                if (m.show.paused)
                    return wait();
                settle('dropped', 'the character did not report back');
                giveUp?.();
            });
        };
        wait();
        return {
            settle: (s, reason) => {
                clear();
                settle(s, reason);
            },
            clear: () => clear(),
        };
    }
    reface(m) {
        if (Object.keys(m.face).length)
            m.actor.apply(m.face);
    }
    wear(m, channel, face, run, keep) {
        if (run && !keep && m.by[channel] !== run) {
            const was = m.show.face;
            run.taken.push({
                m, channel, by: m.by[channel], own: { ...m.face }, turned: m.turned,
                face: channel === 'gaze'
                    ? { gaze: { ...was.gaze }, yaw: was.yaw }
                    : { emotion: was.emotion, intensity: was.intensity },
            });
        }
        m.by[channel] = keep ? undefined : run;
        const { yaw, ...kept } = face;
        Object.assign(m.face, kept);
        m.show.setFace(face);
    }
    turnBody(m, heading, run, keep) {
        const was = m.actor.heading ?? 'front';
        if (run && !keep && m.by.heading !== run) {
            run.taken.push({ m, channel: 'heading', by: m.by.heading, own: {}, turned: m.turned, face: { heading: was } });
        }
        m.by.heading = keep ? undefined : run;
        m.home ?? (m.home = was);
        m.actor.turnTo(heading);
    }
    giveBack(run) {
        for (const t of run.taken.splice(0).reverse()) {
            if (t.m.by[t.channel] !== run)
                continue;
            t.m.by[t.channel] = t.by;
            if (t.channel === 'heading') {
                t.m.actor.turnTo(t.face.heading);
                continue;
            }
            if (t.channel === 'gaze') {
                t.m.turned = t.turned;
                if (t.own.gaze)
                    t.m.face.gaze = t.own.gaze;
                else
                    delete t.m.face.gaze;
            }
            else if (t.own.emotion)
                Object.assign(t.m.face, { emotion: t.own.emotion, intensity: t.own.intensity });
            else {
                delete t.m.face.emotion;
                delete t.m.face.intensity;
            }
            t.m.show.setFace(t.face);
        }
    }
    look(m, at, run, keep) {
        const mirror = m.actor.goal?.facing === 'left' ? -1 : 1;
        const other = at === m.id ? undefined : this.members.get(at);
        let gaze = this.targets.get(at) ?? { x: 0, y: 0 };
        let turn = 0;
        if (other) {
            const side = Math.sign(other.at - m.at);
            gaze = { x: 0.6 * side, y: 0 };
            turn = 0.15 * side;
        }
        const seen = { x: gaze.x * mirror, y: gaze.y };
        this.wear(m, 'gaze', turn || m.turned ? { gaze: seen, yaw: turn * mirror + 0 } : { gaze: seen }, run, keep);
        m.turned = turn !== 0;
    }
    cue(t, line, state) {
        if (t.type === 'text')
            return;
        const refuse = (reason, verb) => {
            this.note({ status: 'rejected', ...(verb ? { do: verb } : {}), who: state.speaker, reason });
        };
        if (++state.cues > MAX_CUES) {
            if (state.cues === MAX_CUES + 1)
                refuse('too many cues in one line');
            return;
        }
        if (t.type === 'broken')
            return refuse(`${t.why}: ${quote(t.body)}`);
        const made = cueCommand(t.body, this.rules.vocabulary);
        if (!made)
            return refuse(`unknown cue ${quote(t.body)}`);
        if ('speaker' in made) {
            const name = made.speaker;
            if (!this.members.has(name))
                return refuse(`unknown character ${quote(name)}`);
            state.speaker = name;
            line.parts.push({ who: name });
            return;
        }
        const verb = made.do;
        const parsed = parseCommand(verb === 'wait' ? made : { ...made, who: state.speaker }, this.rules);
        if (!parsed.ok)
            return refuse(parsed.reason, verb);
        if (!this.spend())
            return refuse('too many commands; slow down', verb);
        line.parts.push({ cue: parsed.command, who: state.speaker });
    }
    say(text, who, run, keep) {
        const parser = new CueParser();
        const tokens = [...parser.push(text), ...parser.end()];
        const words = tokens.reduce((n, t) => n + (t.type === 'text' ? t.text.length : 0), 0);
        if (words > this.max.maxSpeech)
            return this.refused('say', `text is too long (limit ${this.max.maxSpeech} characters)`);
        const { line, task } = this.newLine(who);
        line.run = run;
        line.keep = keep;
        const state = { speaker: who, cues: 0 };
        for (const t of tokens) {
            if (t.type !== 'text')
                this.cue(t, line, state);
            else
                line.parts.push({ text: t.text });
        }
        line.closed = true;
        if (!line.parts.some((p) => 'cue' in p || ('text' in p && speakable(p.text))))
            line.settle('rejected', 'nothing to say');
        else
            this.enqueue(line);
        this.pump();
        return task;
    }
    newLine(who) {
        let line;
        const task = this.task('say', who, (settle) => {
            line = {
                who, parts: [], closed: false, over: false, turn: 0, busy: false,
                settle: (status, reason) => {
                    line.over = true;
                    settle(status, reason);
                },
            };
            return () => this.drop(line);
        });
        return { line, task };
    }
    enqueue(line) {
        const waiting = this.lines.length + (this.current ? 1 : 0);
        if (waiting > this.max.maxQueue)
            return line.settle('dropped', 'too many lines are waiting');
        this.lines.push(line);
    }
    drop(line) {
        line.over = true;
        line.turn++;
        line.parts = [];
        const i = this.lines.indexOf(line);
        if (i >= 0)
            this.lines.splice(i, 1);
        if (this.current !== line)
            return;
        this.current = null;
        line.unwatch?.();
        line.uncue?.();
        line.wait?.cancel('stopped');
        line.speech?.stop();
        this.quiet(line.who);
        this.pump();
    }
    finish(line, status, reason) {
        if (line.over)
            return;
        this.current = null;
        line.parts = [];
        line.unwatch?.();
        line.uncue?.();
        this.quiet(line.who);
        line.settle(status, reason);
        this.pump();
    }
    quiet(who) {
        const m = this.members.get(who);
        if (m.before === undefined || this.lines[0]?.who === who)
            return;
        if (m.show.state === 'speaking') {
            m.show.setState(m.before);
        }
        m.before = undefined;
    }
    pump() {
        if (this.held || this.halting || this.dead)
            return;
        const line = (this.current ?? (this.current = this.lines.shift() ?? null));
        if (!line || line.busy)
            return;
        line.busy = true;
        while (!line.over && !this.held) {
            if (this.members.get(line.who).wholeLine) {
                const whole = this.whole(line);
                if (whole === 'more')
                    break;
                if (whole)
                    return this.utter(line, whole.text, whole.marks);
            }
            const part = line.parts.shift();
            if (!part) {
                line.busy = false;
                if (line.closed)
                    this.finish(line, 'done');
                return;
            }
            if ('text' in part) {
                if (speakable(part.text))
                    return this.utter(line, part.text.trim());
                continue;
            }
            if ('brk' in part)
                continue;
            if (part.who !== line.who) {
                const was = line.who;
                line.who = part.who;
                this.quiet(was);
            }
            if (!('cue' in part))
                continue;
            const task = this.execute(part.cue, line.run, line.keep);
            if (part.cue.do === 'wait') {
                line.wait = task;
                void task.done.then(() => {
                    line.wait = undefined;
                    line.busy = false;
                    if (!line.over)
                        this.pump();
                });
                return;
            }
        }
        line.busy = false;
    }
    whole(line) {
        const stops = (p) => 'brk' in p || (!('text' in p) && (!('cue' in p) || p.cue.do === 'wait'));
        let end = line.parts.findIndex(stops);
        if (end === 0)
            return;
        if (end < 0) {
            if (!line.closed)
                return line.parts.length ? 'more' : undefined;
            end = line.parts.length;
        }
        if (!line.parts.slice(0, end).some((p) => 'text' in p && speakable(p.text)))
            return;
        let text = '';
        const marks = [];
        for (const p of line.parts.splice(0, end)) {
            if ('text' in p)
                text += p.text;
            else if ('cue' in p)
                marks.push({ letters: letters(text), cue: p.cue });
        }
        return { text: text.replace(/\s+/g, ' ').trim(), marks };
    }
    follow(line, text, marks, words, options) {
        if (!marks.length)
            return;
        const total = letters(text);
        const { audio } = options;
        let at = 0;
        const read = !audio ? () => at
            : 'context' in audio
                ? () => audio.context.currentTime - audio.startTime - (audio.context.outputLatency || 0)
                : () => audio.currentTime;
        const due = (before) => {
            if (words.length)
                return wordTime(words, before, total);
            const length = options.duration ?? (audio && !('context' in audio) ? audio.duration : undefined);
            if (length !== undefined && Number.isFinite(length))
                return (before / total) * length;
            return before * (options.perViseme ?? 85) / 1000;
        };
        const turn = line.turn;
        const next = () => {
            while (!line.over && line.turn === turn && marks.length) {
                const time = due(marks[0].letters);
                const wait = time - read();
                if (wait > 0.005) {
                    line.uncue = this.after(audio ? Math.min(0.05, Math.max(0.01, wait)) : wait, () => {
                        if (!audio)
                            at = time;
                        next();
                    });
                    return;
                }
                this.execute(marks.shift().cue, line.run, line.keep);
            }
        };
        next();
    }
    utter(line, text, marks = []) {
        const m = this.members.get(line.who);
        if (m.show.state !== 'speaking') {
            const now = m.show.state;
            m.before = now === 'listening' || now === 'waiting' ? now : 'idle';
            m.show.setState('speaking');
            this.reface(m);
        }
        const turn = ++line.turn;
        const end = this.watched(m, 20 + text.length * 0.3, (_, reason) => {
            line.turn++;
            line.speech?.stop();
            this.finish(line, 'dropped', reason);
        });
        line.unwatch = end.clear;
        const speak = (voiced) => {
            if (line.over || line.turn !== turn)
                return;
            const { words: given, ...options } = voiced ?? {};
            const words = timings(given);
            let speech;
            try {
                speech = m.actor.speak(words.length ? cuesFromWords(words) : text, voiced ? options : undefined);
            }
            catch {
                return this.finish(line, 'dropped', 'speech failed');
            }
            line.speech = speech;
            this.follow(line, text, marks, words, options);
            void speech.done.then((how) => {
                if (line.over || line.turn !== turn)
                    return;
                end.clear();
                line.uncue?.();
                line.speech = undefined;
                if (how === 'done')
                    for (const mark of marks.splice(0))
                        this.execute(mark.cue, line.run, line.keep);
                if (line.over)
                    return;
                line.busy = false;
                if (how === 'done')
                    this.pump();
                else if (how === 'interrupted')
                    this.finish(line, 'interrupted', 'other speech took over');
                else
                    this.finish(line, 'dropped', 'the voice stopped, or the character is not on screen');
            });
        };
        let voice;
        try {
            voice = m.voice?.(text);
        }
        catch {
            voice = undefined;
        }
        if (voice && typeof voice.then === 'function') {
            void voice.then(speak, () => speak());
        }
        else
            speak(voice);
    }
    after(seconds, fire) {
        const timer = {
            left: seconds * 1000,
            since: Date.now(),
            fire: () => {
                this.timers.delete(timer);
                fire();
            },
        };
        this.timers.add(timer);
        if (!this.held)
            this.arm(timer);
        return () => {
            clearTimeout(timer.id);
            this.timers.delete(timer);
        };
    }
    arm(t) {
        t.since = Date.now();
        t.id = setTimeout(t.fire, t.left);
    }
}
