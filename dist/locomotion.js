export const LOCO_TARGETS = ['root', 'torso', 'farArm', 'nearArm', 'farLeg', 'nearLeg'];
const IDENTITY = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
export const WALK_PHASES = {
    contact: 0,
    down: 0.125,
    pass: 0.25,
    up: 0.375,
};
export const FLY_PHASES = {
    top: 0,
    bottom: 0.4,
    fold: 0.7,
};
export const WING_FOLD_SX = 0.82;
export const ROLL_PHASES = {
    compress: 0,
    rebound: 0.5,
};
export const GAITS = {
    walk: {
        rate: 2,
        requires: ['farLeg', 'nearLeg'],
        tracks: {
            nearLeg: [
                { at: 0, pose: { rot: 20 } },
                { at: 0.125, pose: { rot: 12 } },
                { at: 0.25, pose: { rot: 0 } },
                { at: 0.375, pose: { rot: -12 } },
                { at: 0.5, pose: { rot: -20 } },
                { at: 0.625, pose: { rot: -12 } },
                { at: 0.75, pose: { rot: 0 } },
                { at: 0.875, pose: { rot: 12 } },
            ],
            farLeg: [
                { at: 0, pose: { rot: -20 } },
                { at: 0.125, pose: { rot: -12 } },
                { at: 0.25, pose: { rot: 0 } },
                { at: 0.375, pose: { rot: 12 } },
                { at: 0.5, pose: { rot: 20 } },
                { at: 0.625, pose: { rot: 12 } },
                { at: 0.75, pose: { rot: 0 } },
                { at: 0.875, pose: { rot: -12 } },
            ],
            nearArm: [
                { at: 0, pose: { rot: -14 } },
                { at: 0.125, pose: { rot: -8 } },
                { at: 0.25, pose: { rot: 0 } },
                { at: 0.375, pose: { rot: 8 } },
                { at: 0.5, pose: { rot: 14 } },
                { at: 0.625, pose: { rot: 8 } },
                { at: 0.75, pose: { rot: 0 } },
                { at: 0.875, pose: { rot: -8 } },
            ],
            farArm: [
                { at: 0, pose: { rot: 14 } },
                { at: 0.125, pose: { rot: 8 } },
                { at: 0.25, pose: { rot: 0 } },
                { at: 0.375, pose: { rot: -8 } },
                { at: 0.5, pose: { rot: -14 } },
                { at: 0.625, pose: { rot: -8 } },
                { at: 0.75, pose: { rot: 0 } },
                { at: 0.875, pose: { rot: 8 } },
            ],
            root: [
                { at: 0, pose: { y: 0, rot: -2 } },
                { at: 0.125, pose: { y: -2, rot: -1 } },
                { at: 0.25, pose: { y: -4, rot: 0 } },
                { at: 0.375, pose: { y: -2, rot: 1 } },
                { at: 0.5, pose: { y: 0, rot: 2 } },
                { at: 0.625, pose: { y: -2, rot: 1 } },
                { at: 0.75, pose: { y: -4, rot: 0 } },
                { at: 0.875, pose: { y: -2, rot: -1 } },
            ],
        },
    },
    fly: {
        rate: 2.5,
        requires: ['farArm', 'nearArm'],
        tracks: {
            farArm: [
                { at: 0, pose: { rot: -26, sx: 1 } },
                { at: 0.4, pose: { rot: 16, sx: 1 } },
                { at: 0.7, pose: { rot: -6, sx: WING_FOLD_SX } },
            ],
            nearArm: [
                { at: 0, pose: { rot: 26, sx: 1 } },
                { at: 0.4, pose: { rot: -16, sx: 1 } },
                { at: 0.7, pose: { rot: 6, sx: WING_FOLD_SX } },
            ],
            root: [
                { at: 0, pose: { y: 2 } },
                { at: 0.4, pose: { y: -4 } },
                { at: 0.7, pose: { y: -1 } },
            ],
            torso: [
                { at: 0, pose: { rot: 1.5 } },
                { at: 0.4, pose: { rot: -1.5 } },
                { at: 0.7, pose: { rot: 0 } },
            ],
        },
    },
    roll: {
        rate: 3,
        requires: ['root'],
        tracks: {
            root: [
                { at: ROLL_PHASES.compress, pose: { y: 0, rot: -3 } },
                { at: ROLL_PHASES.rebound, pose: { y: -5, rot: 3 } },
            ],
            torso: [
                { at: ROLL_PHASES.compress, pose: { rot: 2 } },
                { at: ROLL_PHASES.rebound, pose: { rot: -2 } },
            ],
        },
    },
};
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
export function samplePhase(keys, phase) {
    const first = keys[0];
    if (!first)
        return { ...IDENTITY };
    if (keys.length === 1)
        return { ...IDENTITY, ...first.pose };
    const p = wrapPhase(phase);
    let i = keys.length - 1;
    for (let k = 0; k < keys.length; k++) {
        const key = keys[k];
        if (key && key.at <= p)
            i = k;
    }
    const next = (i + 1) % keys.length;
    const a = keys[i] ?? first;
    const b = keys[next] ?? first;
    const span = (next === 0 ? b.at + 1 : b.at) - a.at;
    const t = span <= 0 ? 0 : smooth((p - a.at) / span);
    return {
        x: lerp(a.pose.x ?? 0, b.pose.x ?? 0, t),
        y: lerp(a.pose.y ?? 0, b.pose.y ?? 0, t),
        rot: lerp(a.pose.rot ?? 0, b.pose.rot ?? 0, t),
        sx: lerp(a.pose.sx ?? 1, b.pose.sx ?? 1, t),
        sy: lerp(a.pose.sy ?? 1, b.pose.sy ?? 1, t),
    };
}
export function wrapPhase(phase) {
    if (!Number.isFinite(phase))
        return 0;
    const p = phase % 1;
    return p < 0 ? p + 1 : p;
}
export function canDrive(gait, has) {
    return GAITS[gait].requires.every(has);
}
export function drivesGait(gait, has, declared) {
    return !!declared?.includes(gait) && canDrive(gait, has);
}
export class LocomotionDriver {
    constructor() {
        this.phase = 0;
        this.gait = null;
    }
    advance(dt, gait, speed) {
        if (gait !== this.gait) {
            this.gait = gait;
            this.phase = 0;
            return;
        }
        if (gait === null)
            return;
        if (!Number.isFinite(dt) || dt <= 0)
            return;
        const rate = GAITS[gait].rate * Math.max(0, speed);
        this.phase = wrapPhase(this.phase + dt * rate);
    }
    pose(target) {
        if (this.gait === null)
            return { ...IDENTITY };
        const keys = GAITS[this.gait].tracks[target];
        if (!keys)
            return { ...IDENTITY };
        return samplePhase(keys, this.phase);
    }
}
export const LOCO_FALLBACK_POSES = {
    walk: [
        { at: 0, pose: { y: 0, rot: -2 } },
        { at: 0.25, pose: { y: -4, rot: 0 } },
        { at: 0.5, pose: { y: 0, rot: 2 } },
        { at: 0.75, pose: { y: -4, rot: 0 } },
    ],
    fly: [
        { at: 0, pose: { y: -3 } },
        { at: 0.5, pose: { y: 3 } },
    ],
};
export const LOCO_FALLBACK_DUR = { walk: 0.5, fly: 1.6 };
