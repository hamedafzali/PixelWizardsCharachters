export const POSTURES = {
    neutral: {},
    happy: { spine: -2, headDrop: -1, ears: -8, tail: -14, arms: -4 },
    excited: { spine: -5, sink: -2, headDrop: -2, ears: -18, tail: -26, arms: -14 },
    thinking: { spine: 3, headTilt: 14, ears: 4, tail: -2, arms: 4 },
    encouraging: { spine: -3, headDrop: -2, ears: -10, tail: -18, arms: -8 },
    sad: { spine: 9, sink: 3, headDrop: 4, ears: 26, tail: 30, arms: 12 },
    surprised: { spine: -7, sink: -3, headDrop: -4, ears: -22, tail: -20, arms: -18 },
    sleepy: { spine: 4, sink: 6, headDrop: 3, headTilt: 12, ears: 14, tail: 14, arms: 6 },
    love: { spine: -1, headTilt: 9, ears: -6, tail: -18, arms: -2 },
    confused: { spine: 1, headTilt: -11, ears: 6, tail: 4, arms: 2 },
    proud: { spine: -8, sink: -4, headDrop: -5, ears: -12, tail: -22, arms: -6 },
    shy: { spine: 3, sink: 2, headTilt: 14, headDrop: 4, ears: 10, tail: 6, arms: 20 },
};
const ZERO = {
    spine: 0, sink: 0, headTilt: 0, headDrop: 0, ears: 0, tail: 0, arms: 0,
};
export function resolvePosture(name, intensity, overrides) {
    const merged = { ...ZERO, ...POSTURES[name], ...overrides?.[name] };
    const k = Math.max(0, Math.min(1, intensity));
    const out = { ...ZERO };
    for (const key of Object.keys(ZERO))
        out[key] = merged[key] * k;
    return out;
}
export function posturePoses(p) {
    return {
        torso: { y: p.sink, rot: p.spine },
        head: { y: p.headDrop, rot: p.headTilt },
        earL: { rot: -p.ears },
        earR: { rot: p.ears },
        tail: { rot: p.tail },
        farArm: { rot: p.arms },
        nearArm: { rot: -p.arms },
    };
}
const EASE = 0.09;
export function easePosture(from, to, dt) {
    const k = 1 - Math.exp(-dt / EASE);
    const out = { ...to };
    for (const key of Object.keys(ZERO)) {
        const gap = to[key] - from[key];
        if (Math.abs(gap) > 0.05)
            out[key] = from[key] + gap * k;
    }
    return out;
}
