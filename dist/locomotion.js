export const LOCO_TARGETS = ['root', 'torso', 'farArm', 'nearArm', 'farLeg', 'nearLeg'];
export const FOLLOW_TARGETS = ['head', 'earL', 'earR', 'tail'];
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
        blend: 0.2,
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
const TAU = Math.PI * 2;
const dense = (f) => Array.from({ length: 32 }, (_, i) => ({ at: i / 32, pose: f(i / 32) }));
const sway = (p) => ({
    x: 3.6 * Math.sin(TAU * p),
    y: -0.2 + 2.4 * Math.cos(2 * TAU * (p - 0.09)),
    rot: 1.6 * Math.sin(TAU * p),
});
const twist = (p) => -2.4 * Math.sin(TAU * p);
export const WALK_REACH = 13;
const leg = (side, splay) => (p) => {
    const q = wrapPhase(side === 1 ? p : p + 0.5);
    const u = Math.max(0, q - 0.5) * 2;
    const lift = Math.sin(Math.PI * u);
    const body = sway(p);
    const lean = (body.rot ?? 0) + twist(p);
    return {
        x: -(body.x ?? 0),
        y: -10 * lift - (body.y ?? 0) - side * 18 * Math.sin((lean * Math.PI) / 180),
        rot: side * splay * lift - lean,
        z: WALK_REACH * (q < 0.5 ? 1 - 4 * q : -1 + 2 * u * u * (3 - 2 * u)),
        rotX: 14 * Math.sin(2 * Math.PI * u),
    };
};
const arm = (side, sweep) => (p) => {
    const f = -side * Math.cos(TAU * p);
    const fore = Math.max(0, f);
    return { y: -2.5 * fore, rot: side * (3 + sweep * f), sy: 1 - 0.07 * fore, rotX: -26 * f };
};
export const WEIGHTED_WALK = {
    rate: 1.35,
    blend: 0.24,
    linear: true,
    requires: ['farLeg', 'nearLeg'],
    tracks: {
        root: dense(sway),
        torso: dense((p) => ({ rot: twist(p) })),
        nearLeg: dense(leg(1, 5)),
        farLeg: dense(leg(-1, 5)),
        nearArm: dense(arm(1, 11)),
        farArm: dense(arm(-1, 11)),
    },
    follow: {
        head: dense((p) => ({ y: 1.2 * Math.cos(2 * TAU * (p - 0.18)), rot: 1.8 * Math.sin(TAU * p - 0.6) })),
        earL: dense((p) => ({ rot: -4 * Math.cos(2 * TAU * (p - 0.23)) })),
        earR: dense((p) => ({ rot: 4 * Math.cos(2 * TAU * (p - 0.23)) })),
        tail: dense((p) => ({ rot: 9 * Math.sin(TAU * p - 1.3) })),
    },
};
const STEP_LIFT = 6;
const foreAft = (keys) => keys.map(({ at, pose }) => ({ at, pose: { rotX: -(pose.rot ?? 0) } }));
const step = (keys) => foreAft(keys).map(({ at, pose }, i) => {
    const next = keys[(i + 1) % keys.length].pose.rot ?? 0;
    const prev = keys[(i + keys.length - 1) % keys.length].pose.rot ?? 0;
    const lift = next > prev ? STEP_LIFT * Math.cos(((keys[i].pose.rot ?? 0) / 20) * (Math.PI / 2)) : 0;
    return { at, pose: { ...pose, y: lift > 0.01 ? -lift : 0 } };
});
export const WALK_3D = {
    ...GAITS.walk,
    tracks: {
        ...GAITS.walk.tracks,
        nearLeg: step(GAITS.walk.tracks.nearLeg),
        farLeg: step(GAITS.walk.tracks.farLeg),
        nearArm: foreAft(GAITS.walk.tracks.nearArm),
        farArm: foreAft(GAITS.walk.tracks.farArm),
    },
};
export const WEIGHTED_WALK_3D = {
    ...WEIGHTED_WALK,
    tracks: {
        ...WEIGHTED_WALK.tracks,
        nearLeg: dense(leg(1, 0)),
        farLeg: dense(leg(-1, 0)),
        nearArm: dense(arm(1, 0)),
        farArm: dense(arm(-1, 0)),
    },
};
const MIN_SPEED = 0.3;
export const WALK_GROUND_SPEED = (4 * WALK_REACH * WEIGHTED_WALK.rate) / 200;
export function walkGroundSpeed(size, speed = 1) {
    return WALK_GROUND_SPEED * size * Math.max(MIN_SPEED, speed);
}
function scalePose(pose, k) {
    if (k >= 1)
        return pose;
    return {
        x: (pose.x ?? 0) * k,
        y: (pose.y ?? 0) * k,
        rot: (pose.rot ?? 0) * k,
        sx: 1 + ((pose.sx ?? 1) - 1) * k,
        sy: 1 + ((pose.sy ?? 1) - 1) * k,
        z: (pose.z ?? 0) * k,
        rotX: (pose.rotX ?? 0) * k,
    };
}
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
export function samplePhase(keys, phase, linear = false) {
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
    const u = span <= 0 ? 0 : (p - a.at) / span;
    const t = linear ? u : smooth(u);
    const out = {
        x: lerp(a.pose.x ?? 0, b.pose.x ?? 0, t),
        y: lerp(a.pose.y ?? 0, b.pose.y ?? 0, t),
        rot: lerp(a.pose.rot ?? 0, b.pose.rot ?? 0, t),
        sx: lerp(a.pose.sx ?? 1, b.pose.sx ?? 1, t),
        sy: lerp(a.pose.sy ?? 1, b.pose.sy ?? 1, t),
    };
    if (a.pose.z !== undefined || b.pose.z !== undefined)
        out.z = lerp(a.pose.z ?? 0, b.pose.z ?? 0, t);
    if (a.pose.rotX !== undefined || b.pose.rotX !== undefined)
        out.rotX = lerp(a.pose.rotX ?? 0, b.pose.rotX ?? 0, t);
    return out;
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
        this.table = null;
        this.amount = 1;
    }
    advance(dt, gait, speed, table) {
        const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
        const blend = this.table?.blend;
        if (gait === null && this.gait !== null && blend) {
            this.amount -= step / blend;
            if (this.amount > 0) {
                this.phase = wrapPhase(this.phase + step * this.table.rate * Math.max(0, speed));
                return;
            }
        }
        const next = gait === null ? null : table ?? GAITS[gait];
        if (gait !== this.gait) {
            this.gait = gait;
            this.table = next;
            this.phase = 0;
            this.amount = next?.blend ? 0 : 1;
            return;
        }
        if (gait === null)
            return;
        this.table = next;
        if (next.blend)
            this.amount = Math.min(1, this.amount + step / next.blend);
        this.phase = wrapPhase(this.phase + step * next.rate * Math.max(0, speed));
    }
    pin(phase) {
        this.phase = phase;
        this.amount = 1;
    }
    pose(target) {
        const keys = this.table?.tracks[target] ?? this.table?.follow?.[target];
        if (this.gait === null || !keys)
            return { ...IDENTITY };
        const k = this.amount * this.amount * (3 - 2 * this.amount);
        return scalePose(samplePhase(keys, this.phase, this.table.linear), k);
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
