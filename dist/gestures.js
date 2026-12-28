import { LOCOMOTIONS } from './types.js';
import { GAITS } from './locomotion.js';
const ALL_LOCO = LOCOMOTIONS;
const GROUNDED = ['idle', 'walk'];
const mirrorRot = (a) => ({
    ...a,
    poses: a.poses.map((p) => (p.rot === undefined ? p : { ...p, rot: -p.rot })),
});
const headGroup = (action, flop) => [
    { layer: 'lyr-head', action, needs: 'lyr-head' },
    ...[['lyr-earL', -1], ['lyr-earR', 1]].map(([layer, side]) => ({
        layer, needs: 'lyr-head', add: true,
        action: { ...action, poses: action.poses.map((p, i) => ({ ...p, rot: side * (flop[i] ?? 0) })) },
    })),
];
const followThrough = (dur, ears, tail = 0) => {
    const part = (layer, deg) => ({
        layer, add: true,
        action: { dur, poses: [0, 0, 1, -0.7, 0.45, -0.2, 0].map((k) => ({ rot: deg * k })), anticipation: 0, settle: 0.001 },
    });
    return [part('lyr-earL', -ears), part('lyr-earR', ears), ...(tail ? [part('lyr-tail', tail)] : [])];
};
const armWave = {
    dur: 0.95,
    poses: [{ rot: -122 }, { rot: -92 }, { rot: -126 }, { rot: -94 }, { rot: 0 }],
    anticipation: 0.55, settle: 0.3, antTime: 0.14, settleTime: 0.16,
};
export const clapBeats = (open, shut) => [open, shut, open, shut, open, shut, shut, { rot: 0 }];
const armClap = {
    dur: 0.85,
    poses: clapBeats({ rot: -40 }, { rot: -18 }),
    anticipation: 0.5, settle: 0.2, antTime: 0.11, settleTime: 0.06,
};
const armShrug = {
    dur: 0.9,
    poses: [{ rot: 52, y: -8 }, { rot: 56, y: -9 }, { rot: 55, y: -9 }, { rot: 0 }],
    anticipation: 0.45, settle: 0.4, antTime: 0.16, settleTime: 0.24,
};
const armCheer = {
    dur: 1.2,
    poses: [{ rot: 112 }, { rot: 88 }, { rot: 116 }, { rot: 90 }, { rot: 112 }, { rot: 0 }],
    anticipation: 0.5, settle: 0.35, antTime: 0.12, settleTime: 0.18,
};
const armHug = {
    dur: 1.5,
    poses: [{ rot: 62 }, { rot: 58 }, { rot: -62 }, { rot: -68 }, { rot: -65 }, { rot: -68 }, { rot: 0 }],
    anticipation: 0.3, settle: 0.3, antTime: 0.1, settleTime: 0.18,
};
const armStretch = {
    dur: 2,
    poses: [{ rot: 64 }, { rot: 112 }, { rot: 118 }, { rot: 116 }, { rot: 56 }, { rot: 0 }],
    anticipation: 0.2, settle: 0.25, antTime: 0.08, settleTime: 0.16,
};
const armDance = {
    dur: 1.6,
    poses: [{ rot: 58 }, { rot: -16 }, { rot: 58 }, { rot: -16 }, { rot: 58 }, { rot: -16 }, { rot: 0 }],
    anticipation: 0.3, settle: 0.3, antTime: 0.1, settleTime: 0.14,
};
export const GESTURES = {
    jump: {
        parts: [{
                layer: 'rig-body',
                action: { dur: 0.9, poses: [{ y: -26, sx: 0.95, sy: 1.08 }, { y: -21, sx: 0.98, sy: 1.03 }, { y: 0 }] },
            }],
        during: GROUNDED,
    },
    spin: {
        parts: [{
                layer: 'rig-body',
                action: { dur: 0.95, poses: [{ rotY: 180 }, { rotY: 360 }], settleTime: 0.2 },
            }],
        during: ALL_LOCO,
    },
    wave: {
        parts: [{ layer: 'lyr-nearArm', action: armWave }],
        extras: followThrough(0.95, 7),
        fallback: {
            layer: 'rig-body',
            action: { dur: 0.85, poses: [{ rot: -8 }, { rot: 8 }, { rot: -6 }, { rot: 0 }], settle: 0.5 },
        },
        during: ALL_LOCO,
    },
    nod: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 0.8,
                    poses: [{ y: -4 }, { y: 11 }, { y: -2 }, { y: 9 }, { y: 0 }],
                    anticipation: 0.25, settle: 0.35, antTime: 0.12, settleTime: 0.18,
                },
            }],
        extras: headGroup({
            dur: 0.8,
            poses: [{ y: -4 }, { y: 11 }, { y: -2 }, { y: 9 }, { y: 0 }],
            anticipation: 0.25, settle: 0.35, antTime: 0.12, settleTime: 0.18,
        }, [0, -6, 10, -6, 0]).slice(1),
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 0.8,
                poses: [{ y: -1.5 }, { y: 4 }, { y: -0.6 }, { y: 3 }, { y: 0 }],
                anticipation: 0.25, settle: 0.4, antTime: 0.12, settleTime: 0.2,
            },
        },
        during: ALL_LOCO,
    },
    shake: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 0.75,
                    poses: [{ x: -4, rot: -2.5 }, { x: 4, rot: 2.5 }, { x: -3.4, rot: -2 }, { x: 3, rot: 1.8 }, { x: 0, rot: 0 }],
                    anticipation: 0.3, settle: 0.3, antTime: 0.12, settleTime: 0.18,
                },
            }],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 0.75,
                poses: [{ x: -2.6, rot: -1.6 }, { x: 2.6, rot: 1.6 }, { x: -2, rot: -1.2 }, { x: 0, rot: 0 }],
                anticipation: 0.3, settle: 0.4, antTime: 0.12, settleTime: 0.2,
            },
        },
        during: ALL_LOCO,
    },
    shrug: {
        parts: [
            { layer: 'lyr-farArm', action: armShrug },
            { layer: 'lyr-nearArm', action: mirrorRot(armShrug) },
        ],
        extras: headGroup({ dur: 0.9, poses: [{ y: 4 }, { y: 5 }, { y: 5 }, { y: 0 }], anticipation: 0, settle: 0.001, settleTime: 0.24 }, [0, 6, 9, 0]),
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 0.9,
                poses: [{ y: -4, sy: 0.97, sx: 1.03 }, { y: -4.5, sy: 0.97, sx: 1.03 }, { y: 0 }],
                anticipation: 0.45, settle: 0.5,
            },
        },
        during: ALL_LOCO,
    },
    clap: {
        meet: true,
        parts: [
            { layer: 'lyr-farArm', action: armClap },
            { layer: 'lyr-nearArm', action: mirrorRot(armClap) },
        ],
        extras: followThrough(0.85, 9, 10),
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 0.85,
                poses: [{ sx: 0.94, sy: 1.04 }, { sx: 1.03, sy: 0.98 }, { sx: 0.95, sy: 1.03 }, { sx: 1 }],
                anticipation: 0.4, settle: 0.5,
            },
        },
        during: GROUNDED,
    },
    point: {
        parts: [{
                layer: 'lyr-nearArm',
                action: {
                    dur: 1.05,
                    poses: [{ rot: -84, x: 4, sx: 1.15, sy: 1.15 }, { rot: -88, x: 4, sx: 1.15, sy: 1.15 }, { rot: -86, x: 4, sx: 1.15, sy: 1.15 }, { rot: 0 }],
                    anticipation: 0.5, settle: 0.35, antTime: 0.14, settleTime: 0.22,
                },
            }],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.0,
                poses: [{ x: 5, rot: 4 }, { x: 6, rot: 5 }, { x: 5.5, rot: 4.5 }, { x: 0, rot: 0 }],
                anticipation: 0.5, settle: 0.4,
            },
        },
        during: ALL_LOCO,
    },
    bounce: {
        parts: [{
                layer: 'rig-body',
                action: {
                    dur: 1.0,
                    poses: [{ y: -12, sy: 1.05 }, { y: 0, sy: 0.96 }, { y: -9, sy: 1.04 }, { y: 0, sy: 0.97 }, { y: -6 }, { y: 0 }],
                    anticipation: 0.5, settle: 0.6,
                },
            }],
        during: GROUNDED,
    },
    nuzzle: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 1.15,
                    poses: [{ rot: -4 }, { rot: 13, y: 3 }, { rot: 11, y: 4 }, { rot: 12, y: 3 }, { rot: 0, y: 0 }],
                    anticipation: 0.2, settle: 0.45, antTime: 0.1, settleTime: 0.26,
                },
            }],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.1,
                poses: [{ rot: -3 }, { rot: 9, y: 2 }, { rot: 8, y: 3 }, { rot: 0, y: 0 }],
                anticipation: 0.25, settle: 0.5,
            },
        },
        during: ALL_LOCO,
    },
    cheer: {
        parts: [
            { layer: 'lyr-farArm', action: armCheer },
            { layer: 'lyr-nearArm', action: mirrorRot(armCheer) },
        ],
        extras: followThrough(1.2, 12, 14),
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.2,
                poses: [{ y: -9, sx: 0.95, sy: 1.08 }, { y: -2, sx: 1.02, sy: 0.98 }, { y: -9, sx: 0.95, sy: 1.08 }, { y: 0 }],
                anticipation: 0.6, settle: 0.5,
            },
        },
        during: ALL_LOCO,
    },
    highfive: {
        parts: [{
                layer: 'lyr-nearArm',
                action: {
                    dur: 1.3,
                    poses: [
                        ...[-104, -108, -106].map((rot) => ({ rot, x: 3, sx: 1.1, sy: 1.1 })),
                        { rot: -122, x: 6, y: -3, sx: 1.22, sy: 1.22 }, { rot: -100, x: 3, sx: 1.1, sy: 1.1 }, { rot: 0 },
                    ],
                    anticipation: 0.5, settle: 0.35, antTime: 0.12, settleTime: 0.18,
                },
            }],
        extras: followThrough(1.3, 10, 12),
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.1,
                poses: [{ x: 3, y: -5, rot: 4 }, { x: 3, y: -5, rot: 4 }, { x: 7, y: -8, rot: 8 }, { x: 0, y: 0, rot: 0 }],
                anticipation: 0.5, settle: 0.5,
            },
        },
        during: ALL_LOCO,
    },
    hug: {
        meet: true,
        parts: [
            { layer: 'lyr-farArm', action: armHug },
            { layer: 'lyr-nearArm', action: mirrorRot(armHug) },
        ],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.4,
                poses: [{ sx: 1.06, sy: 0.98 }, { sx: 0.92, sy: 1.02, rot: -3 }, { sx: 0.91, sy: 1.02, rot: 3 }, { sx: 0.92, sy: 1.02, rot: -2 }, { rot: 0 }],
                anticipation: 0.3, settle: 0.4,
            },
        },
        during: ALL_LOCO,
    },
    stretch: {
        parts: [
            { layer: 'lyr-farArm', action: armStretch },
            { layer: 'lyr-nearArm', action: mirrorRot(armStretch) },
            {
                layer: 'rig-body',
                action: {
                    dur: 2,
                    poses: [{ sx: 0.98, sy: 1.03 }, { sx: 0.94, sy: 1.08 }, { sx: 0.93, sy: 1.09 }, { sx: 0.94, sy: 1.08 }, { sx: 1.02, sy: 0.98 }, { sx: 1 }],
                    anticipation: 0.3, settle: 0.25, antTime: 0.08, settleTime: 0.16,
                },
            },
        ],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.9,
                poses: [{ sx: 0.97, sy: 1.05 }, { sx: 0.92, sy: 1.11 }, { sx: 0.91, sy: 1.12 }, { sx: 0.92, sy: 1.11 }, { sx: 1.03, sy: 0.97 }, { sx: 1 }],
                anticipation: 0.4, settle: 0.3, antTime: 0.1, settleTime: 0.18,
            },
        },
        during: ALL_LOCO,
    },
    dance: {
        parts: [
            {
                layer: 'rig-body',
                action: {
                    dur: 1.6,
                    poses: [{ x: -6, y: -4, rot: -7 }, { x: 6, y: -4, rot: 7 }, { x: -6, y: -4, rot: -7 }, { x: 6, y: -4, rot: 7 }, { x: -6, y: -4, rot: -7 }, { x: 6, y: -4, rot: 7 }, { x: 0, y: 0, rot: 0 }],
                    anticipation: 0.3, settle: 0.4, antTime: 0.1, settleTime: 0.14,
                },
            },
            { layer: 'lyr-farArm', action: armDance },
            { layer: 'lyr-nearArm', action: { ...armDance, poses: [{ rot: 16 }, { rot: -58 }, { rot: 16 }, { rot: -58 }, { rot: 16 }, { rot: -58 }, { rot: 0 }] } },
        ],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.6,
                poses: [{ x: -7, y: -4, rot: -9 }, { x: 7, y: -4, rot: 9 }, { x: -7, y: -4, rot: -9 }, { x: 7, y: -4, rot: 9 }, { x: -7, y: -4, rot: -9 }, { x: 7, y: -4, rot: 9 }, { x: 0, y: 0, rot: 0 }],
                anticipation: 0.3, settle: 0.4, antTime: 0.1, settleTime: 0.14,
            },
        },
        during: GROUNDED,
    },
    bow: {
        parts: [{
                layer: 'rig-body',
                action: {
                    dur: 1.4,
                    poses: [{ y: 2, sx: 1.02, sy: 0.93 }, { y: 2, sx: 1.03, sy: 0.9 }, { y: 2, sx: 1.03, sy: 0.9 }, { y: 2, sx: 1.02, sy: 0.91 }, { y: 0 }],
                    anticipation: 0.25, settle: 0.25, antTime: 0.1, settleTime: 0.18,
                },
            }],
        extras: headGroup({
            dur: 1.4,
            poses: [{ y: 13 }, { y: 18 }, { y: 18 }, { y: 16 }, { y: 0 }],
            anticipation: 0, settle: 0.001, settleTime: 0.18,
        }, [0, 7, 10, 6, 0]),
        during: ALL_LOCO,
    },
    wiggle: {
        parts: [{
                layer: 'rig-body',
                action: {
                    dur: 0.9,
                    poses: [{ rot: -6 }, { rot: 6 }, { rot: -6 }, { rot: 6 }, { rot: -4 }, { rot: 3 }, { rot: 0 }],
                    anticipation: 0.3, settle: 0.35, antTime: 0.1, settleTime: 0.18,
                },
            }],
        during: ALL_LOCO,
    },
    giggle: {
        parts: [{
                layer: 'rig-body',
                action: {
                    dur: 1,
                    poses: [
                        { y: -3, sy: 1.03, rot: 2 }, { y: 0.5, sy: 0.97, rot: 2 }, { y: -3, sy: 1.03, rot: 1 }, { y: 0.5, sy: 0.97, rot: 0 },
                        { y: -2.5, sy: 1.03, rot: -1 }, { y: 0.5, sy: 0.97, rot: -2 }, { y: -2, sy: 1.02, rot: -1 }, { y: 0, rot: 0 },
                    ],
                    anticipation: 0.3, settle: 0.3, antTime: 0.08, settleTime: 0.16,
                },
            }],
        during: ALL_LOCO,
    },
    peek: {
        parts: [
            {
                layer: 'rig-body',
                action: {
                    dur: 1.7,
                    poses: [
                        { sx: 1.05, sy: 0.86, rot: -4 }, { sx: 1.06, sy: 0.84, rot: -7 }, { sx: 1.06, sy: 0.84, rot: 7 },
                        { sx: 1.05, sy: 0.85, rot: 5 }, { y: -8, sx: 0.96, sy: 1.07 }, { y: 0 },
                    ],
                    anticipation: 0.15, settle: 0.4, antTime: 0.08, settleTime: 0.16,
                },
            },
            {
                layer: 'lyr-head',
                optional: true,
                action: {
                    dur: 1.7,
                    poses: [{ y: 6, rot: -6 }, { y: 8, rot: -10 }, { y: 8, rot: 10 }, { y: 6, rot: 7 }, { y: -2 }, {}],
                    anticipation: 0.15, settle: 0.4, antTime: 0.08, settleTime: 0.16,
                },
            },
        ],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.7,
                poses: [
                    { sx: 1.05, sy: 0.86, rot: -4 }, { sx: 1.06, sy: 0.84, rot: -7 }, { sx: 1.06, sy: 0.84, rot: 7 },
                    { sx: 1.05, sy: 0.85, rot: 5 }, { y: -8, sx: 0.96, sy: 1.07 }, { y: 0 },
                ],
                anticipation: 0.15, settle: 0.4, antTime: 0.08, settleTime: 0.16,
            },
        },
        during: GROUNDED,
    },
    stomp: {
        parts: [
            {
                layer: 'lyr-nearLeg',
                action: {
                    dur: 1,
                    poses: [{ y: -9, rot: -10 }, { y: 0, rot: 0 }, { y: -9, rot: -10 }, { y: 0, rot: 0 }],
                    anticipation: 0, settle: 0.2, settleTime: 0.2,
                },
            },
            {
                layer: 'rig-body',
                action: {
                    dur: 1,
                    poses: [{ y: -2, rot: -4 }, { y: 1, rot: 1, sx: 1.04, sy: 0.95 }, { y: -2, rot: -4 }, { y: 1, rot: 1, sx: 1.04, sy: 0.95 }],
                    anticipation: 0, settle: 0.4, settleTime: 0.2,
                },
            },
        ],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1,
                poses: [{ y: -5, rot: -5 }, { y: 1, sx: 1.05, sy: 0.94 }, { y: -5, rot: 5 }, { y: 1, sx: 1.05, sy: 0.94 }],
                anticipation: 0.2, settle: 0.5, antTime: 0.08, settleTime: 0.2,
            },
        },
        during: GROUNDED,
    },
    tilt: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 1.3,
                    poses: [{ rot: -10 }, { rot: -12 }, { rot: -11 }, { rot: -12 }, { rot: 0 }],
                    anticipation: 0.2, settle: 0.25, antTime: 0.1, settleTime: 0.2,
                },
            }],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.3,
                poses: [{ rot: -8 }, { rot: -9 }, { rot: -8.5 }, { rot: -9 }, { rot: 0 }],
                anticipation: 0.2, settle: 0.3, antTime: 0.1, settleTime: 0.2,
            },
        },
        during: ALL_LOCO,
    },
    sneeze: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 1.4,
                    poses: [{ y: -1.5, rot: -3 }, { y: -1, rot: -2 }, { y: -3, rot: -6 }, { y: -3, rot: -7 }, { y: 5, rot: 6 }, { y: 1, rot: 1 }, { y: 0, rot: 0 }],
                    anticipation: 0, settle: 0.3, settleTime: 0.18,
                },
            }],
        fallback: {
            layer: 'rig-body',
            action: {
                dur: 1.4,
                poses: [{ y: -1, rot: -2 }, { y: 0, rot: -1 }, { y: -3, rot: -4, sy: 1.04 }, { y: -3, rot: -5, sy: 1.05 }, { y: 2, rot: 6, sx: 1.06, sy: 0.9 }, { y: 0, rot: 0 }],
                anticipation: 0, settle: 0.4, settleTime: 0.18,
            },
        },
        during: ALL_LOCO,
    },
};
export const GESTURE_NAMES = Object.keys(GESTURES);
export function locoTargetLayer(t) {
    return t === 'root' ? 'rig-root' : `lyr-${t}`;
}
export function gaitDrivenLayers(gait) {
    return new Set(Object.keys(GAITS[gait].tracks).map(locoTargetLayer));
}
export function gestureLayers(g) {
    return GESTURES[g].parts.map((p) => p.layer);
}
export function conflictsWithGait(g, gait) {
    const driven = gaitDrivenLayers(gait);
    return gestureLayers(g).some((l) => driven.has(l));
}
export const GESTURE_DURING = Object.fromEntries(GESTURE_NAMES.map((g) => [g, GESTURES[g].during]));
export function planGesture(g, locomotion, drivenGait, hasLayer, optOut, arms) {
    const def = GESTURES[g];
    if (!def.during.includes(locomotion))
        return { mode: 'blocked', reason: 'semantic' };
    const parts = def.parts.every((p) => !p.optional || hasLayer(p.layer))
        ? def.parts
        : def.parts.filter((p) => !p.optional || hasLayer(p.layer));
    const missing = parts.some((p) => !hasLayer(p.layer));
    const busy = drivenGait !== null && conflictsWithGait(g, drivenGait);
    const optedOut = !!optOut?.includes(g);
    if (missing || busy || optedOut) {
        if (!def.fallback) {
            return { mode: 'blocked', reason: 'semantic' };
        }
        const reason = missing ? 'missing-layer' : busy ? 'gait-owns-layer' : 'character-opt-out';
        const body = missing ? arms?.gestureArms?.[g]?.['rig-body'] : undefined;
        if (!body)
            return { mode: 'fallback', parts: [def.fallback], reason };
        const acted = ['rig-body', 'lyr-earL', 'lyr-earR'].flatMap((layer) => {
            const poses = arms.gestureArms[g][layer];
            return poses && (layer === 'rig-body' || hasLayer(layer))
                ? [{ layer, action: { ...def.fallback.action, ...parts[0].action, poses: [...poses] } }]
                : [];
        });
        return { mode: 'fallback', parts: acted, reason };
    }
    const driven = drivenGait === null ? null : gaitDrivenLayers(drivenGait);
    const extras = (def.extras ?? [])
        .filter((p) => hasLayer(p.layer) && hasLayer(p.needs ?? p.layer) && !driven?.has(p.layer))
        .map((p) => ({ ...p, optional: true }));
    const own = arms?.gestureArms?.[g];
    const reach = arms?.armReach;
    if (!own && reach === undefined)
        return { mode: 'parts', parts: extras.length ? [...parts, ...extras] : parts };
    const armed = parts.map((p) => {
        const poses = own?.[p.layer];
        if (poses)
            return { layer: p.layer, action: { ...p.action, poses: [...poses] } };
        return reach === undefined ? p : bound(p, reach);
    });
    return { mode: 'parts', parts: [...armed, ...extras] };
}
function bound(part, reach) {
    if (part.layer !== 'lyr-nearArm')
        return part;
    const peak = Math.max(...part.action.poses.map((p) => -(p.rot ?? 0)));
    if (peak <= reach)
        return part;
    const poses = part.action.poses.map((p) => ((p.rot ?? 0) < 0 ? { ...p, rot: (p.rot * reach) / peak } : p));
    return { layer: part.layer, action: { ...part.action, poses } };
}
