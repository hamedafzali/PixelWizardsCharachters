import { resolveEmotion } from './emotions.js';
import { resolvePosture, posturePoses } from './posture.js';
import { composePoses } from './timing.js';
import { MotionEngine } from './motion.js';
const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);
export function lookTarget(frame, emotions, extra = { x: 0, y: 0 }) {
    const bias = resolveEmotion(frame.emotion, emotions).gaze;
    const k = frame.intensity;
    return {
        x: clamp1(frame.gaze.x + (bias?.x ?? 0) * k + extra.x),
        y: clamp1(frame.gaze.y + (bias?.y ?? 0) * k + extra.y),
    };
}
export function transformKey(t, has) {
    return t === 'torso' && !has('torso') ? 'body' : t;
}
export function restState(frame, opts) {
    const { has } = opts;
    const base = new Map();
    const put = (t, p) => {
        const key = transformKey(t, has);
        const list = base.get(key);
        if (list)
            list.push(p);
        else
            base.set(key, [p]);
    };
    const posture = posturePoses(resolvePosture(frame.emotion, frame.intensity, opts.posture));
    for (const l of Object.keys(posture))
        put(l, posture[l]);
    const gaze = lookTarget(frame, opts.emotions);
    const out = new MotionEngine(opts.motion).tick(0, {
        frame,
        gaze,
        has,
        pose: (t) => composePoses(base.get(transformKey(t, has)) ?? []),
    }, true);
    const motion = new Map();
    for (const t of Object.keys(out.poses))
        motion.set(transformKey(t, has), out.poses[t]);
    const poses = {};
    for (const t of new Set([...base.keys(), ...motion.keys()])) {
        const m = motion.get(t);
        poses[t] = composePoses(m ? [...(base.get(t) ?? []), m] : base.get(t));
    }
    const r = opts.eyeRadius;
    return {
        poses,
        faceX: out.faceX,
        shade: out.shade,
        iris: { x: gaze.x * r * 0.5, y: gaze.y * r * 0.5 },
        browY: -frame.browRaise * 5,
    };
}
