import { EMOTIONS } from './emotions.js';
import { VISEMES } from './visemes.js';
import { GESTURES } from './gestures.js';
import { LOCOMOTIONS, FACINGS } from './types.js';
function has(table, name) {
    return typeof name === 'string' && Object.prototype.hasOwnProperty.call(table, name);
}
export function isKnownGesture(g) {
    return has(GESTURES, g);
}
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const NUMBERS = { intensity: 0.7, mouthOpen: 0, browRaise: 0, speed: 1, yaw: 0 };
function validGaze(g) {
    if (typeof g !== 'object' || g === null)
        return false;
    const { x, y } = g;
    return (x === undefined || finite(x)) && (y === undefined || finite(y));
}
function oneOf(values, name) {
    return typeof name === 'string' && values.includes(name);
}
export function definedOnly(frame) {
    if (typeof frame !== 'object' || frame === null)
        return {};
    let out = null;
    for (const k of Object.keys(frame)) {
        if (frame[k] !== undefined)
            continue;
        out ?? (out = { ...frame });
        delete out[k];
    }
    return (out ?? frame);
}
export function validSize(size, fallback) {
    const n = typeof size === 'string' ? Number(size) : size;
    return finite(n) && n > 0 ? n : fallback;
}
export function sanitizeFrame(frame, current, onInvalid) {
    frame = definedOnly(frame);
    let out = null;
    const fix = (channel, value, kept) => {
        out ?? (out = { ...frame });
        out[channel] = kept;
        onInvalid?.({ channel, value, kept });
    };
    if (frame.emotion !== undefined && !has(EMOTIONS, frame.emotion)) {
        fix('emotion', frame.emotion, current?.emotion ?? 'neutral');
    }
    if (frame.viseme !== undefined && !has(VISEMES, frame.viseme)) {
        fix('viseme', frame.viseme, current?.viseme ?? 'rest');
    }
    if (frame.gesture !== undefined && frame.gesture !== null && !has(GESTURES, frame.gesture)) {
        fix('gesture', frame.gesture, null);
    }
    if (frame.locomotion !== undefined && !oneOf(LOCOMOTIONS, frame.locomotion)) {
        fix('locomotion', frame.locomotion, current?.locomotion ?? 'idle');
    }
    if (frame.facing !== undefined && !oneOf(FACINGS, frame.facing)) {
        fix('facing', frame.facing, current?.facing ?? 'right');
    }
    for (const c of Object.keys(NUMBERS)) {
        if (frame[c] !== undefined && !finite(frame[c]))
            fix(c, frame[c], current?.[c] ?? NUMBERS[c]);
    }
    if (frame.gaze !== undefined && frame.gaze !== null && !validGaze(frame.gaze)) {
        fix('gaze', frame.gaze, current?.gaze ?? { x: 0, y: 0 });
    }
    return out ?? frame;
}
