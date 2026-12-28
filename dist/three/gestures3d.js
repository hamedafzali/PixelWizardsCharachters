import { armPose, armRig, boundArm, boundKey } from './arms.js';
export const QUIET = 0.001;
const quiet = { anticipation: QUIET, settle: QUIET };
const flipUp = { out: 135, lift: 16, slide: 32, stretch: 1.5 };
const flipMid = { out: 90, lift: 7, slide: 30, stretch: 1.5 };
const flipIn = { out: 5, fwd: 60, across: 55, slide: 34 };
const clapOpen = { low: true, reach: [21, -5, 11], stubby: flipMid, broad: { out: 30, fwd: 30, slide: 18 } };
const clapShut = { meet: true, low: true, reach: [4.5, -7, 11], stubby: flipIn, broad: { out: -62, fwd: 34, slide: 22 } };
const waveOut = { out: 142, fwd: -12, lift: 2, slide: 6, stretch: 1.25, stubby: flipMid };
const waveIn = { out: 164, fwd: -12, lift: 2, slide: 6, stretch: 1.25, stubby: flipUp };
const shrugArms = { out: 40, fwd: 45, across: -40, lift: 12, slide: 4, stubby: { out: 95, lift: 14, slide: 30, stretch: 1.5 } };
const pointArm = { out: 90, lift: 3, across: 38, slide: 5, stretch: 1.3, stubby: { out: 92, across: 25, lift: 9, slide: 34, stretch: 1.5 } };
const fiveUp = { out: 152, fwd: -18, lift: 10, slide: 2, stretch: 1.5 };
const fivePush = { out: 150, fwd: -36, lift: 11, slide: 3, stretch: 1.5 };
const hugOpen = { out: 96, fwd: 25, across: -15, stretch: 1.15, stubby: flipMid };
const hugFar = { meet: true, reach: [-15, 0, 7], stubby: flipIn, broad: { out: -76, fwd: 30, slide: 30, lift: -5, stretch: 1.15 } };
const hugNear = { meet: true, reach: [-15, -17, 11], stubby: flipIn, broad: { out: -72, fwd: 36, slide: 26, lift: -14, stretch: 1.15 } };
const cheerUp = { out: 156, fwd: -14, lift: 12, slide: 4, stretch: 1.5 };
const cheerPump = { out: 140, fwd: -18, lift: 8, slide: 4, stretch: 1.45 };
const armsUp = { out: 130, fwd: -28, lift: 5, slide: 8, stretch: 1.35 };
const armsHigh = { out: 134, fwd: -20, lift: 7, slide: 6, stretch: 1.4 };
const armsPump = { out: 108, fwd: -30, slide: 6, stretch: 1.2 };
const armsFling = { out: 102, fwd: -12, lift: 3, slide: 4, stretch: 1.2 };
const armsLoose = { out: 55, fwd: 30 };
const danceHigh = { out: 130, fwd: -30, slide: 6, stretch: 1.25, stubby: flipUp };
const danceLow = { out: 45, fwd: 55, across: 15, stubby: { out: 20, slide: 20 } };
const giggleA = { reach: [11, -9, 12], broad: { out: -53, fwd: 30, slide: 20 } };
const giggleB = { reach: [13, -17, 12], broad: { out: -38, fwd: 34, slide: 22 } };
const peekHide = { reach: [20, -4, 13] };
const pitch = (...deg) => deg.map((rotX) => ({ rotX }));
const add = (on, poses) => ({ on, poses, ...quiet });
const addArms = (on, keys) => ({ on, keys, ...quiet });
const lean = (...deg) => [
    add('torso', pitch(...deg)),
    add('nearLeg', pitch(...deg.map((d) => -d))),
    add('farLeg', pitch(...deg.map((d) => -d))),
];
const twist = (...deg) => [
    add('torso', deg.map((rotY) => ({ rotY }))),
    add('nearLeg', deg.map((rotY) => ({ rotY: -rotY }))),
    add('farLeg', deg.map((rotY) => ({ rotY: -rotY }))),
];
const tailAside = add('tail', [{ rot: 18 }, { rot: 20 }, { rot: 18 }, {}]);
const flick = (deg) => {
    const swing = [0, 0, 1, -0.7, 0.45, -0.2, 0];
    return [
        add('earL', swing.map((k) => ({ rot: -deg * k }))),
        add('earR', swing.map((k) => ({ rot: deg * k }))),
    ];
};
const wag = (beats) => add('tail', [...Array.from({ length: beats }, (_, i) => {
        const s = i % 2 ? -1 : 1;
        return { rot: 13 * s, rotY: 30 * s };
    }), {}]);
export const GESTURES_3D = {
    wave: {
        parts: [{ on: 'nearArm', keys: [waveOut, waveIn, waveOut, waveIn, waveOut, 'rest'] }],
        extras: [
            ...flick(7),
            add('head', [{ rot: -8 }, { rot: -9 }, { rot: -8 }, { rot: -9 }, { rot: -7 }, {}]),
            tailAside,
        ],
        fallback: [
            { on: 'body', poses: [{ rot: -9, rotY: -20 }, { rot: 9, rotY: 20 }, { rot: -7, rotY: -15 }, {}] },
            wag(3),
        ],
    },
    clap: {
        parts: [{ on: 'arms', settle: QUIET, settleTime: 0.03, keys: [clapOpen, clapShut, clapOpen, clapShut, clapOpen, clapShut, clapShut, 'rest'] }],
        extras: [
            ...flick(10), wag(5),
            add('body', [{ y: -1 }, { y: 2 }, { y: -2 }, { y: 2 }, { y: -2 }, { y: 2 }, { y: 1 }, {}]),
            add('head', pitch(-4, 8, -4, 8, -4, 8, 5, 0)),
        ],
        fallback: [
            {
                on: 'body',
                poses: [{ y: -6, rotX: -5 }, { y: 1, rotX: 7, sx: 1.05, sy: 0.95 }, { y: -6, rotX: -5 }, { y: 1, rotX: 7, sx: 1.05, sy: 0.95 }, {}],
            },
        ],
    },
    shrug: {
        parts: [{ on: 'arms', settle: QUIET, settleTime: 0.1, keys: [shrugArms, shrugArms, shrugArms, shrugArms, shrugArms, 'rest'] }],
        extras: [add('head', [{ rot: 13, y: 3 }, { rot: 14, y: 3 }, { rot: 14, y: 3 }, { rot: 14, y: 3 }, { rot: 13, y: 3 }, {}])],
        fallback: [
            { on: 'body', poses: [{ y: -5, sx: 1.03, sy: 0.97, rot: 7 }, { y: -5, sx: 1.03, sy: 0.97, rot: 8 }, {}] },
        ],
    },
    point: {
        parts: [{ on: 'nearArm', settle: QUIET, settleTime: 0.1, keys: [pointArm, pointArm, pointArm, pointArm, pointArm, 'rest'] }],
        extras: [
            ...twist(2, 3, 3, 3, 2, 0),
            add('head', [{ rot: 7 }, { rot: 8 }, { rot: 8 }, { rot: 8 }, { rot: 7 }, {}]),
            tailAside,
        ],
        fallback: [
            { on: 'body', poses: [{ x: 6, rot: 9 }, { x: 7, rot: 10 }, { x: 6.5, rot: 9 }, {}] },
        ],
    },
    cheer: {
        parts: [{ on: 'arms', settle: QUIET, settleTime: 0.05, keys: [cheerUp, cheerPump, cheerUp, cheerPump, cheerUp, cheerUp, 'rest'] }],
        extras: [
            ...flick(9),
            add('body', [{ y: -11 }, { y: 0 }, { y: -12 }, { y: 0 }, { y: -8 }, {}]),
            add('head', pitch(-14, -8, -15, -8, -13, 0)),
            wag(5),
        ],
        fallback: [
            {
                on: 'body',
                poses: [
                    { y: -9, rotX: -7, sx: 0.96, sy: 1.05, rotY: -16 }, { y: 0, sx: 1.04, sy: 0.95 },
                    { y: -9, rotX: -7, sx: 0.96, sy: 1.05, rotY: 16 }, {},
                ],
            },
            add('head', pitch(-10, 0, -10, 0)),
            wag(3),
        ],
    },
    highfive: {
        parts: [{ on: 'nearArm', settle: QUIET, settleTime: 0.08, keys: [fiveUp, fiveUp, fivePush, fivePush, fivePush, fiveUp, 'rest'] }],
        extras: [
            ...flick(11),
            ...lean(-3, -4, 9, 9, 1, 0),
            add('body', [{}, {}, { z: 7 }, { z: 7 }, {}, {}]),
            tailAside,
            add('head', [{ rot: -5 }, { rot: -5 }, { rot: -3, rotX: -8 }, { rot: -3, rotX: -8 }, {}, {}]),
        ],
        fallback: [
            {
                on: 'body',
                poses: [{ y: -6, rot: 5, rotX: -6 }, { y: -6, rot: 5, rotX: -6 }, { y: -9, z: 12, rotX: 13, rot: 6 }, {}],
            },
        ],
    },
    hug: {
        parts: [
            { on: 'farArm', keys: [hugOpen, hugOpen, hugFar, hugFar, hugFar, hugFar, 'rest'] },
            { on: 'nearArm', keys: [hugOpen, hugOpen, hugNear, hugNear, hugNear, hugNear, 'rest'] },
        ],
        extras: [
            ...lean(-4, -5, 11, 12, 11, 12, 0),
            add('head', [{ rotX: -8 }, { rotX: -8 }, { rot: 13, rotX: 6 }, { rot: 14, rotX: 7 }, { rot: 12, rotX: 6 }, { rot: 14, rotX: 7 }, {}]),
            wag(6),
        ],
        fallback: [
            {
                on: 'body',
                poses: [
                    { sx: 1.07, sy: 0.98, rotX: -5 }, { sx: 0.93, sy: 1.02, rot: -7, rotX: 9 }, { sx: 0.92, sy: 1.02, rot: 7, rotX: 9 },
                    { sx: 0.93, sy: 1.02, rot: -5, rotX: 8 }, {},
                ],
            },
            wag(4),
        ],
    },
    stretch: {
        parts: [
            { on: 'arms', keys: [armsFling, armsUp, armsHigh, armsHigh, armsLoose, 'rest'] },
            {
                on: 'body',
                poses: [{ sx: 0.99, sy: 1.02 }, { sx: 0.96, sy: 1.06 }, { sx: 0.95, sy: 1.07 }, { sx: 0.96, sy: 1.06 }, { sx: 1.02, sy: 0.98 }, {}],
            },
        ],
        extras: [...lean(-4, -10, -13, -12, -2, 0), add('head', pitch(-8, -16, -19, -17, -4, 0))],
        fallback: [
            {
                on: 'body',
                poses: [
                    { sx: 0.97, sy: 1.05, rotX: -5 }, { sx: 0.92, sy: 1.11, rotX: -10 }, { sx: 0.91, sy: 1.12, rotX: -11 },
                    { sx: 0.92, sy: 1.11, rotX: -10 }, { sx: 1.03, sy: 0.97 }, {},
                ],
            },
        ],
    },
    dance: {
        parts: [
            {
                on: 'body',
                poses: [
                    ...[-1, 1, -1, 1, -1, 1].map((s) => ({ x: 9 * s, y: -5, rot: 5 * s, rotY: 26 * s })),
                    {},
                ],
            },
            { on: 'farArm', keys: [danceHigh, danceLow, danceHigh, danceLow, danceHigh, danceLow, 'rest'] },
            { on: 'nearArm', keys: [danceLow, danceHigh, danceLow, danceHigh, danceLow, danceHigh, 'rest'] },
        ],
        extras: [
            add('head', [...[-1, 1, -1, 1, -1, 1].map((s) => ({ rot: -9 * s, rotY: -14 * s })), {}]),
            add('farLeg', [{ y: -6 }, {}, { y: -6 }, {}, { y: -6 }, {}, {}]),
            add('nearLeg', [{}, { y: -6 }, {}, { y: -6 }, {}, { y: -6 }, {}]),
            wag(6),
        ],
        fallback: [
            {
                on: 'body',
                poses: [
                    ...[-1, 1, -1, 1, -1, 1].map((s) => ({ x: 7 * s, y: -7, rot: 8 * s, rotY: 28 * s })),
                    {},
                ],
            },
            wag(6),
        ],
    },
    jump: {
        extras: [addArms('arms', [armsHigh, armsUp, 'rest']), add('head', pitch(-12, -6, 0))],
    },
    bounce: {
        extras: [
            addArms('arms', [armsUp, armsLoose, armsPump, armsLoose, armsPump, 'rest']),
            add('head', pitch(-9, 7, -7, 6, -4, 0)),
        ],
    },
    spin: {
        extras: [addArms('arms', [armsFling, armsFling, armsFling, 'rest'])],
    },
    giggle: {
        extras: [
            addArms('arms', [giggleA, giggleB, giggleA, giggleB, giggleA, giggleB, giggleA, 'rest']),
            add('head', [
                { rotX: 12, rot: 6 }, { rotX: 5, rot: 6 }, { rotX: 13, rot: 3 }, { rotX: 5 },
                { rotX: 12, rot: -4 }, { rotX: 5, rot: -6 }, { rotX: 10, rot: -3 }, {},
            ]),
        ],
    },
    wiggle: {
        parts: [{
                on: 'body',
                poses: [
                    ...[-32, 32, -32, 32, -22, 16].map((rotY) => ({ rotY, rot: rotY / 11 })),
                    {},
                ],
            }],
        extras: [
            addArms('arms', [armsLoose, armsLoose, armsLoose, armsLoose, armsLoose, armsLoose, 'rest']),
            add('head', [...[18, -18, 18, -18, 12, -8].map((rotY) => ({ rotY })), {}]),
            wag(6),
        ],
    },
    peek: {
        parts: [
            {
                on: 'body',
                poses: [
                    { sx: 1.04, sy: 0.88, rot: -4, rotX: 8 }, { sx: 1.05, sy: 0.86, rot: -7, rotX: 9 },
                    { sx: 1.05, sy: 0.86, rot: 7, rotX: 9 }, { sx: 1.04, sy: 0.87, rot: 5, rotX: 8 },
                    { y: -10, sx: 0.96, sy: 1.08, rotX: -5, z: 6 }, {},
                ],
            },
            {
                on: 'head',
                poses: [
                    { rot: -6, rotX: -5 }, { rot: -10, rotX: -6 }, { rot: 10, rotX: -6 }, { rot: 7, rotX: -5 }, { rotX: -4 }, {},
                ],
            },
        ],
        extras: [addArms('arms', [peekHide, peekHide, peekHide, peekHide, armsFling, 'rest'])],
        fallback: [
            {
                on: 'body',
                poses: [
                    { sx: 1.04, sy: 0.88, rot: -4, rotX: 8 }, { sx: 1.05, sy: 0.86, rot: -7, rotX: 9 },
                    { sx: 1.05, sy: 0.86, rot: 7, rotX: 9 }, { sx: 1.04, sy: 0.87, rot: 5, rotX: 8 },
                    { y: -10, sx: 0.96, sy: 1.08, rotX: -5, z: 6 }, {},
                ],
            },
            addArms('arms', [peekHide, peekHide, peekHide, peekHide, armsFling, 'rest']),
        ],
    },
    stomp: {
        parts: [
            {
                on: 'nearLeg',
                poses: [{ y: -9, rotX: -55, z: 7 }, {}, { y: -9, rotX: -55, z: 7 }, {}, {}],
            },
            {
                on: 'body',
                poses: [
                    { y: -3, rot: -5, rotX: -7 }, { y: 1, rot: 1, rotX: 9, sx: 1.05, sy: 0.94 },
                    { y: -3, rot: -5, rotX: -7 }, { y: 1, rot: 1, rotX: 9, sx: 1.05, sy: 0.94 }, {},
                ],
            },
        ],
        extras: [
            addArms('arms', [{ out: 85, fwd: 15, lift: 4 }, { out: 30, fwd: 10 }, { out: 85, fwd: 15, lift: 4 }, { out: 30, fwd: 10 }, 'rest']),
            add('head', pitch(-6, 9, -6, 9, 0)),
        ],
        fallback: [
            {
                on: 'body',
                poses: [
                    { y: -8, rot: -6, rotX: -8 }, { y: 1, rotX: 10, sx: 1.06, sy: 0.93 },
                    { y: -8, rot: 6, rotX: -8 }, { y: 1, rotX: 10, sx: 1.06, sy: 0.93 }, {},
                ],
            },
        ],
    },
    nod: {
        parts: [{ on: 'head', poses: [{ rotX: -12 }, { rotX: 34, y: 4 }, { rotX: -8 }, { rotX: 28, y: 3 }, {}] }],
        fallback: [{ on: 'body', poses: pitch(-3, 10, -1, 7, 0) }],
    },
    shake: {
        parts: [{ on: 'head', poses: [-36, 36, -32, 26, 0].map((rotY) => ({ rotY })) }],
        fallback: [{ on: 'body', poses: [-24, 24, -18, 0].map((rotY) => ({ rotY })) }],
    },
    tilt: {
        parts: [{ on: 'head', poses: [{ rot: -16, rotY: 6 }, { rot: -19, rotY: 7 }, { rot: -18, rotY: 6 }, { rot: -19, rotY: 7 }, {}] }],
        fallback: [
            { on: 'body', poses: [{ rot: -9, rotY: 9 }, { rot: -11, rotY: 11 }, { rot: -10, rotY: 10 }, { rot: -11, rotY: 11 }, {}] },
        ],
    },
    nuzzle: {
        parts: [{
                on: 'head',
                poses: [{ rot: -5, rotY: 8 }, { rot: 16, rotY: -16, rotX: 9, y: 3 }, { rot: 13, rotY: -10, rotX: 7, y: 4 }, { rot: 16, rotY: -16, rotX: 9, y: 3 }, {}],
            }],
        extras: [wag(5)],
        fallback: [
            {
                on: 'body',
                poses: [{ rot: -4, rotY: 8 }, { rot: 10, rotY: -18, rotX: 7, y: 2 }, { rot: 8, rotY: -10, rotX: 5, y: 3 }, { rot: 10, rotY: -18, rotX: 7, y: 2 }, {}],
            },
            wag(4),
        ],
    },
    sneeze: {
        parts: [{
                on: 'head',
                poses: [
                    { rotX: -13, y: -1.5 }, { rotX: -7, y: -1 }, { rotX: -22, y: -3 }, { rotX: -26, y: -3 },
                    { rotX: 28, y: 4, z: 5 }, { rotX: 7, y: 1 }, {},
                ],
            }],
        extras: [
            ...lean(-4, -2, -8, -10, 20, 5, 0),
            addArms('arms', ['rest', 'rest', { out: 30, fwd: 30 }, { out: 35, fwd: 40 }, { out: 65, fwd: -20 }, 'rest', 'rest']),
        ],
        fallback: [
            {
                on: 'body',
                poses: [
                    { y: -1, rotX: -6 }, { rotX: -3 }, { y: -3, rotX: -10, sy: 1.05 }, { y: -3, rotX: -12, sy: 1.06 },
                    { y: 2, rotX: 17, sx: 1.07, sy: 0.89 }, {},
                ],
            },
        ],
    },
    bow: {
        parts: [{ on: 'body', poses: [{ y: 1 }, { y: 2 }, { y: 2 }, { y: 1.5 }, {}] }],
        extras: [...lean(22, 30, 30, 27, 0), add('head', pitch(7, 10, 10, 9, 0))],
    },
};
const TURNED_OUT = 34;
const clearOfFace = (k) => {
    if (k === 'rest')
        return k;
    return {
        ...k,
        ...(!('reach' in k) && (k.out ?? 0) > 120 && { out: k.out - TURNED_OUT }),
        ...(k.stubby && { stubby: clearOfFace(k.stubby) }),
        ...(k.broad && { broad: clearOfFace(k.broad) }),
    };
};
function heldBack(part, spec) {
    const rig = armRig(spec, part.target);
    const poses = [cheerUp, cheerPump, cheerUp, cheerPump, cheerUp, cheerUp, 'rest']
        .map((k) => boundArm(rig, armPose(rig, boundKey(rig, k === 'rest' ? k : { ...k, out: k.out - 50, fwd: -48 }))));
    return { ...part, action: { ...part.action, poses } };
}
function otherSide({ target, action, extra }, spec, def) {
    const flip = (p) => ({
        ...p,
        ...(p.x !== undefined && { x: -p.x }),
        ...(p.rot !== undefined && { rot: -p.rot }),
        ...(p.rotY !== undefined && { rotY: -p.rotY }),
    });
    if (target !== 'nearArm')
        return { target, extra, action: { ...action, poses: action.poses.map(flip) } };
    const keyed = def?.parts?.find((m) => m.on === 'nearArm');
    const rig = armRig(spec, 'farArm');
    const poses = keyed && 'keys' in keyed ? keyed.keys.map((k) => boundArm(rig, armPose(rig, clearOfFace(k)))) : action.poses.map(flip);
    return { target: 'farArm', extra, action: { ...action, poses } };
}
export function gestureTarget(cls) {
    if (cls === 'rig-body')
        return 'body';
    if (cls === 'rig-root')
        return 'root';
    return cls.startsWith('lyr-') ? cls.slice(4) : null;
}
export function resolveGesture3D(g, plan, spec, has, gaitLayers, 
forward) {
    if (plan.mode === 'blocked')
        return [];
    const flat = plan.parts.flatMap((p) => {
        const target = p.optional ? null : gestureTarget(p.layer);
        return target ? [{ target, action: p.action }] : [];
    });
    const first = flat[0];
    if (!first)
        return [];
    const def = GESTURES_3D[g];
    const exists = (t) => t === 'root' || t === 'body' || has(t);
    const expand = (motions, extra) => motions.flatMap((m) => {
        const targets = m.on === 'arms' ? ['farArm', 'nearArm'] : [m.on];
        return targets.filter(exists).map((target) => {
            const { dur: _, poses: __, ...timing } = (flat.find((p) => p.target === target) ?? first).action;
            const { anticipation, settle, antTime, settleTime } = m;
            const own = Object.fromEntries(Object.entries({ anticipation, settle, antTime, settleTime }).filter(([, v]) => v !== undefined));
            let poses;
            if ('keys' in m) {
                const rig = armRig(spec, target);
                poses = m.keys.map((k) => boundArm(rig, armPose(rig, boundKey(rig, k))));
            }
            else
                poses = m.poses;
            return { target, extra, action: { ...timing, ...own, dur: first.action.dur, poses } };
        });
    });
    if (forward && plan.mode === 'parts') {
        const out = resolveGesture3D(g, plan, spec, has, gaitLayers);
        const oneArm = spec.armReach === undefined && has('farArm') && !gaitLayers?.has('lyr-farArm') &&
            flat.every((p) => p.target === 'nearArm');
        if (oneArm)
            return forward === 'nearArm' ? out.map((p) => otherSide(p, spec, def)) : out;
        return g === 'cheer' ? out.map((p) => (p.target === forward ? heldBack(p, spec) : p)) : out;
    }
    if (plan.mode === 'fallback') {
        if (spec.gestureArms?.[g]?.['rig-body']) {
            const sculpted = spec.body3d?.gestureArms?.[g] ?? {};
            return flat.map((p) => {
                const poses = sculpted[`lyr-${p.target}`];
                return { ...p, extra: false, action: poses ? { ...p.action, poses: [...poses] } : p.action };
            });
        }
        const [main, ...rest] = def?.fallback ?? [];
        if (!main)
            return flat.map((p) => ({ ...p, extra: false }));
        return [...expand([main], false), ...expand(rest, true)];
    }
    const main = def?.parts
        ? expand(def.parts, false).filter((m) => flat.some((p) => p.target === m.target))
        : flat.map((p) => ({ ...p, extra: false }));
    const extras = expand(def?.extras ?? [], true).filter(({ target }) => {
        if (main.some((p) => p.target === target))
            return false;
        if (gaitLayers?.has(`lyr-${target}`) && /(Arm|Leg)$/.test(target))
            return false;
        if (target === 'head')
            return !spec.gestureFallback?.includes('nod');
        if (target === 'nearArm' || target === 'farArm')
            return !spec.gestureFallback?.includes('cheer');
        return true;
    });
    return [...main, ...extras];
}
