import { actionStops } from './timing.js';
export const EASING_KEYWORDS = {
    linear: [0, 0, 1, 1],
    ease: [0.25, 0.1, 0.25, 1],
    'ease-in': [0.42, 0, 1, 1],
    'ease-out': [0, 0, 0.58, 1],
    'ease-in-out': [0.42, 0, 0.58, 1],
};
export function parseEasing(ease) {
    if (ease === undefined)
        return EASING_KEYWORDS['ease-in-out'];
    const key = ease.trim();
    const kw = EASING_KEYWORDS[key];
    if (kw !== undefined)
        return kw;
    const m = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(key);
    if (m === null)
        return null;
    const n = m.slice(1, 5).map(Number);
    return n.some(Number.isNaN) ? null : [n[0], n[1], n[2], n[3]];
}
const bez = (a, b, t) => {
    const u = 1 - t;
    return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
};
export function easeBezier([x1, y1, x2, y2], t) {
    if (t <= 0)
        return 0;
    if (t >= 1)
        return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 32; i++) {
        const m = (lo + hi) / 2;
        if (bez(x1, x2, m) < t)
            lo = m;
        else
            hi = m;
    }
    return bez(y1, y2, (lo + hi) / 2);
}
const lerp = (a, b, t) => a + (b - a) * t;
function lerpPose(a, b, t) {
    return {
        x: lerp(a.x ?? 0, b.x ?? 0, t),
        y: lerp(a.y ?? 0, b.y ?? 0, t),
        rot: lerp(a.rot ?? 0, b.rot ?? 0, t),
        rotY: lerp(a.rotY ?? 0, b.rotY ?? 0, t),
        sx: lerp(a.sx ?? 1, b.sx ?? 1, t),
        sy: lerp(a.sy ?? 1, b.sy ?? 1, t),
        rotX: lerp(a.rotX ?? 0, b.rotX ?? 0, t),
        z: lerp(a.z ?? 0, b.z ?? 0, t),
    };
}
export function sampleAction(a, t) {
    const stops = actionStops(a);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (first === undefined || last === undefined)
        return lerpPose({}, {}, 0);
    if (t <= first[0])
        return lerpPose(first[1], first[1], 0);
    if (t >= last[0])
        return lerpPose(last[1], last[1], 0);
    let i = 0;
    while (i < stops.length - 1 && stops[i + 1][0] < t)
        i++;
    const [t0, p0] = stops[i];
    const [t1, p1] = stops[i + 1];
    const span = t1 - t0;
    const local = span <= 0 ? 0 : (t - t0) / span;
    const curve = parseEasing(a.ease);
    const eased = curve === null ? local : easeBezier(curve, local);
    return lerpPose(p0, p1, eased);
}
export function sampleActionFrames(a, steps) {
    const n = Math.max(1, Math.floor(steps));
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        out.push([t, sampleAction(a, t)]);
    }
    return out;
}
export function frameCount(a, fps = 60) {
    return Math.max(1, Math.round(a.dur * fps));
}
