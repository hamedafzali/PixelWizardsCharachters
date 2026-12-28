import { HEADINGS } from '../types.js';
import { STATES } from '../clips.js';
import { EMOTIONS } from '../emotions.js';
import { GESTURE_NAMES } from '../gestures.js';
const REACTIONS = { correct: true, tryAgain: true };
const SIZES = { small: true, medium: true, big: true };
export const ALL = {
    state: [...Object.keys(STATES), 'idle'],
    reaction: Object.keys(REACTIONS),
    size: Object.keys(SIZES),
    gesture: GESTURE_NAMES,
    emotion: Object.keys(EMOTIONS),
    heading: HEADINGS,
};
const WHO = { name: 'who', type: 'string', from: 'who', optional: true, about: 'Which character. Leave out for the first one.' };
export const COMMANDS = {
    say: {
        about: 'Speak a line aloud with a moving mouth. Use short, simple sentences. The text may hold inline cues such as [[wave]] or [[happy]]; they act at that point and are not spoken. Returns when the line has been spoken.',
        fields: [{ name: 'text', type: 'string', about: 'The words to speak.' }, WHO],
    },
    state: {
        about: 'Set what the character is doing while nothing else happens: listening to the child, thinking, speaking, waiting, sleeping, or idle. It loops until changed.',
        fields: [{ name: 'state', type: 'string', from: 'state', about: 'The state to loop.' }, WHO],
    },
    react: {
        about: 'Answer what the child just did: "correct" celebrates, "tryAgain" gently encourages another go. Never punishing. Returns when the reaction ends.',
        fields: [
            { name: 'reaction', type: 'string', from: 'reaction', about: 'How the child did.' },
            { name: 'size', type: 'string', from: 'size', optional: true, about: 'How big. Keep "big" for real achievements. Default medium.' },
            WHO,
        ],
    },
    gesture: {
        about: 'Make one body movement. Returns when it ends.',
        fields: [{ name: 'gesture', type: 'string', from: 'gesture', about: 'The movement.' }, WHO],
    },
    emote: {
        about: 'Change the face. It stays until changed.',
        fields: [
            { name: 'emotion', type: 'string', from: 'emotion', about: 'The feeling to show.' },
            { name: 'intensity', type: 'number', optional: true, about: 'Strength from 0 to 1. Default 0.8.' },
            WHO,
        ],
    },
    look: {
        about: 'Move the eyes to a named place: the child, a direction, or another character.',
        fields: [{ name: 'at', type: 'string', from: 'at', about: 'What to look at.' }, WHO],
    },
    turnTo: {
        about: "Turn the whole body to face the screen's left or right, or back to the front. It stays until changed. Flat (2D) characters do not visibly turn.",
        fields: [{ name: 'heading', type: 'string', from: 'heading', about: 'Which way to face, as seen on screen.' }, WHO],
    },
    effect: {
        about: 'Play a decorative effect around the character.',
        fields: [{ name: 'effect', type: 'string', from: 'effect', about: 'The effect.' }, WHO],
    },
    wait: {
        about: 'Pause before the next step, for example to give the child time to answer.',
        fields: [{ name: 'seconds', type: 'number', about: 'How long, in seconds. Long waits are shortened.' }],
    },
    scene: {
        about: "Play one of the app's ready-made scenes. Returns when it ends.",
        fields: [{ name: 'name', type: 'string', from: 'scene', about: 'The scene.' }],
    },
    stop: {
        about: 'Stop speaking and moving, cancel everything that is waiting, and return every character to a neutral face.',
        fields: [],
    },
};
export const VERBS = Object.keys(COMMANDS);
const verbs = new Map(Object.entries(COMMANDS));
export function quote(v) {
    if (typeof v !== 'string')
        return typeof v;
    const s = v.slice(0, 40).replace(/[^\x20-\x7e\u00a0-\ud7ff]/g, '?');
    return `"${s}${v.length > 40 ? '...' : ''}"`;
}
export function own(o, key) {
    return Object.prototype.hasOwnProperty.call(o, key) ? o[key] : undefined;
}
export function parseCommand(input, rules) {
    const no = (reason) => ({ ok: false, reason });
    if (typeof input !== 'object' || input === null || Array.isArray(input))
        return no('a command is a JSON object');
    const verb = own(input, 'do');
    const spec = typeof verb === 'string' ? verbs.get(verb) : undefined;
    if (!spec)
        return no(`unknown command ${quote(verb)}`);
    if (!rules.verbs.has(verb))
        return no(`the app does not allow "${verb}"`);
    const command = { do: verb };
    for (const f of spec.fields) {
        const v = own(input, f.name);
        if (v === undefined || v === null) {
            if (f.optional)
                continue;
            return no(`"${f.name}" is missing`);
        }
        if (f.type === 'number') {
            if (typeof v !== 'number' || !Number.isFinite(v))
                return no(`"${f.name}" must be a number`);
            command[f.name] = Math.min(f.name === 'seconds' ? rules.maxWait : 1, Math.max(0, v));
            continue;
        }
        if (typeof v !== 'string')
            return no(`"${f.name}" must be a string`);
        if (f.from) {
            if (!rules.vocabulary[f.from].includes(v)) {
                const all = Object.prototype.hasOwnProperty.call(ALL, f.from)
                    ? ALL[f.from] : undefined;
                return no(all?.includes(v) ? `the app does not allow ${f.name} "${v}"` : `unknown ${f.name} ${quote(v)}`);
            }
        }
        else if (v.length > rules.maxText)
            return no(`text is too long (limit ${rules.maxText} characters)`);
        command[f.name] = v;
    }
    return { ok: true, command: command };
}
export function cueCommand(body, v) {
    const find = (list, s) => list.find((x) => x.toLowerCase() === s.toLowerCase());
    if (body[0] === '@')
        return { speaker: find(v.who, body.slice(1).trim()) ?? body.slice(1).trim() };
    const [head = '', a, b] = body.split(':', 3).map((s) => s.trim());
    const key = head.toLowerCase();
    const value = (list) => find(list, a ?? '') ?? a ?? '';
    switch (key) {
        case 'gesture': return { do: 'gesture', gesture: value(ALL.gesture) };
        case 'emote':
        case 'emotion': return { do: 'emote', emotion: value(ALL.emotion) };
        case 'look': return { do: 'look', at: value(v.at) };
        case 'turn':
        case 'turnto': return { do: 'turnTo', heading: value(ALL.heading) };
        case 'effect': return { do: 'effect', effect: value(v.effect) };
        case 'state': return { do: 'state', state: value(ALL.state) };
        case 'react': return { do: 'react', reaction: value(ALL.reaction), ...(b ? { size: b.toLowerCase() } : {}) };
        case 'wait': return { do: 'wait', seconds: a ? Number(a) : NaN };
    }
    const gesture = find(ALL.gesture, key);
    if (gesture)
        return { do: 'gesture', gesture };
    const emotion = find(ALL.emotion, key);
    if (emotion)
        return { do: 'emote', emotion, ...(a ? { intensity: Number(a) } : {}) };
    const reaction = find(ALL.reaction, key);
    if (reaction)
        return { do: 'react', reaction, ...(a ? { size: a.toLowerCase() } : {}) };
    const effect = find(v.effect, key);
    if (effect)
        return { do: 'effect', effect };
    return null;
}
