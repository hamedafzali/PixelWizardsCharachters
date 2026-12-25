import { LOCOMOTIONS } from './types.js';
import { GAITS } from './locomotion.js';
const ALL_LOCO = LOCOMOTIONS;
// Footing means standing on the ground, not travelling over it. Up to 1.6.0
// `roll` was in neither list, so the two characters whose only gait it is
// could not gesture while moving at all (PW-02). It now sits with `fly`: the
// roll gait drives only `root` and `torso`, which no gesture touches, but a
// body on moving wheels has nothing to push off for a jump or a bounce and
// nothing to brace a two-handed clap against.
const GROUNDED = ['idle', 'walk'];
/** Mirror an arm action onto the opposite arm: same motion, opposite sign. */
const mirrorRot = (a) => ({
    ...a,
    poses: a.poses.map((p) => (p.rot === undefined ? p : { ...p, rot: -p.rot })),
});
const armWave = {
    dur: 0.95,
    poses: [{ rot: -58 }, { rot: -30 }, { rot: -62 }, { rot: -34 }, { rot: 0 }],
    anticipation: 0.55, settle: 0.3, antTime: 0.14, settleTime: 0.16,
};
// A clap swings both arms in to meet at the centre line, twice.
const armClap = {
    dur: 0.85,
    poses: [{ rot: -40 }, { rot: -18 }, { rot: -40 }, { rot: -18 }, { rot: 0 }],
    anticipation: 0.5, settle: 0.35, antTime: 0.13, settleTime: 0.2,
};
// A shrug lifts both arms outward and holds before dropping them. The repeated
// near-identical poses are the hold: `buildAction` spreads poses evenly, so a
// beat that should last is written as a beat that repeats.
const armShrug = {
    dur: 0.9,
    poses: [{ rot: 26 }, { rot: 30 }, { rot: 29 }, { rot: 0 }],
    anticipation: 0.45, settle: 0.4, antTime: 0.16, settleTime: 0.24,
};
// ── the 1.8 arm actions ─────────────────────────────────────────────────────
//
// Written for the far arm (screen left), where **positive** rotation swings the
// hand out and up and negative brings it in across the belly. `mirrorRot` gives
// the near arm.
/** Both arms thrown up, pumped twice. */
const armCheer = {
    dur: 1.2,
    poses: [{ rot: 112 }, { rot: 88 }, { rot: 116 }, { rot: 90 }, { rot: 112 }, { rot: 0 }],
    anticipation: 0.5, settle: 0.35, antTime: 0.12, settleTime: 0.18,
};
/** Arms open wide, then close across the belly and hold: the squeeze is the hold. */
const armHug = {
    dur: 1.5,
    poses: [{ rot: 62 }, { rot: 58 }, { rot: -34 }, { rot: -38 }, { rot: -36 }, { rot: -38 }, { rot: 0 }],
    anticipation: 0.3, settle: 0.3, antTime: 0.1, settleTime: 0.18,
};
/** A slow reach up and out; past about 120° the hands cross the face. Long, and with almost no wind-up: nothing about it is sudden. */
const armStretch = {
    dur: 2,
    poses: [{ rot: 64 }, { rot: 112 }, { rot: 118 }, { rot: 116 }, { rot: 56 }, { rot: 0 }],
    anticipation: 0.2, settle: 0.25, antTime: 0.08, settleTime: 0.16,
};
/** Arms swinging to the same side, then the other: not mirrored, so it reads as a sway. */
const armDance = {
    dur: 1.6,
    poses: [{ rot: 58 }, { rot: -16 }, { rot: 58 }, { rot: -16 }, { rot: 58 }, { rot: -16 }, { rot: 0 }],
    anticipation: 0.3, settle: 0.3, antTime: 0.1, settleTime: 0.14,
};
/** The gesture library, one `GestureDef` per `Gesture` name. See the module doc comment for `parts`, `fallback` and `during`. */
export const GESTURES = {
    jump: {
        parts: [{
                layer: 'rig-body',
                action: { dur: 0.9, poses: [{ y: -26, sx: 0.95, sy: 1.08 }, { y: -21, sx: 0.98, sy: 1.03 }, { y: 0 }] },
            }],
        // You cannot jump off the air. Nothing about the geometry says so, which is
        // exactly why this is authored rather than derived.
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
        fallback: {
            layer: 'rig-body',
            action: { dur: 0.85, poses: [{ rot: -8 }, { rot: 8 }, { rot: -6 }, { rot: 0 }], settle: 0.5 },
        },
        during: ALL_LOCO,
    },
    // ── head gestures ─────────────────────────────────────────────────────────
    //
    // `anticipation` is dialled down on both of these and the counter-move is
    // written as the first pose instead. The derived anticipation always loads
    // *downward* — correct for a jump, which crouches before it leaves the
    // ground, but wrong for a nod, whose peak is itself downward and which should
    // lift first. Rather than re-tune a shipped, tested curve for two new
    // gestures, the lead-in is authored here. See the port report.
    nod: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    dur: 0.8,
                    poses: [{ y: -2.5 }, { y: 6.5 }, { y: -1 }, { y: 5 }, { y: 0 }],
                    anticipation: 0.25, settle: 0.35, antTime: 0.12, settleTime: 0.18,
                },
            }],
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
                    // The counter-rotation is what stops this reading as the whole head
                    // sliding sideways: a real "no" pivots as it travels.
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
    // ── two-armed gestures ────────────────────────────────────────────────────
    shrug: {
        parts: [
            { layer: 'lyr-farArm', action: armShrug },
            { layer: 'lyr-nearArm', action: mirrorRot(armShrug) },
        ],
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
        parts: [
            { layer: 'lyr-farArm', action: armClap },
            { layer: 'lyr-nearArm', action: mirrorRot(armClap) },
        ],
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
                    // Out and held, rather than a beat: a point is a *held* pose, which is
                    // why the middle two keys barely differ.
                    dur: 1.05,
                    poses: [{ rot: -84 }, { rot: -88 }, { rot: -86 }, { rot: 0 }],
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
        // Bouncing is repeated jumping, so it inherits the jump's restriction.
        during: GROUNDED,
    },
    // ── affection ─────────────────────────────────────────────────────────────
    //
    // A nuzzle is a *press*, not a beat. The head turns into the hand, holds
    // there, and comes back slowly — so unlike `nod`, whose repeats carry the
    // meaning, the middle keys here barely differ, the way `point`'s do.
    //
    // Same lead-in treatment as `nod` and `shake` above, and for the same reason:
    // the derived anticipation always loads *downward*, but this peak is a
    // sideways tilt, so the counter-move (a small turn away from the hand) is
    // authored as the first pose and `anticipation` is dialled down rather than
    // re-tuning a shipped curve.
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
        // Affection is not grounded: a flying Simorgh can be stroked too.
        during: ALL_LOCO,
    },
    // ── celebration and affection, with the arms ──────────────────────────────
    cheer: {
        parts: [
            { layer: 'lyr-farArm', action: armCheer },
            { layer: 'lyr-nearArm', action: mirrorRot(armCheer) },
        ],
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
                    // Up, wait for the other hand, a push into it, and down.
                    dur: 1.3,
                    poses: [{ rot: -98 }, { rot: -102 }, { rot: -100 }, { rot: -118 }, { rot: -94 }, { rot: 0 }],
                    anticipation: 0.5, settle: 0.35, antTime: 0.12, settleTime: 0.18,
                },
            }],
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
    // ── whole-body play ───────────────────────────────────────────────────────
    //
    // `rig-body` exists on every character, so most of these need no fallback and
    // look the same across the roster.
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
            // The same rotation on both arms, not a mirror of it: see `armDance`.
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
        // Steps from foot to foot, so it needs feet on something.
        during: GROUNDED,
    },
    bow: {
        parts: [{
                layer: 'rig-body',
                action: {
                    // Seen from the front a bow is foreshortening: shorter, a touch wider,
                    // and tipped to one side so it does not read as a plain crouch.
                    dur: 1.4,
                    poses: [{ rot: 7, sx: 1.03, sy: 0.88 }, { rot: 10, sx: 1.05, sy: 0.82 }, { rot: 10, sx: 1.05, sy: 0.82 }, { rot: 9, sx: 1.04, sy: 0.84 }, { rot: 0 }],
                    anticipation: 0.25, settle: 0.25, antTime: 0.1, settleTime: 0.18,
                },
            }],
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
                    // Small and fast: the same bob slowed down is a bounce.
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
                    // Dip, look round one side and then the other, pop up past full height.
                    // A dip, not a squash: the face has to stay readable all the way.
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
                    // The head leads each side with a tilt of its own.
                    dur: 1.7,
                    poses: [{ y: 6, rot: -6 }, { y: 8, rot: -10 }, { y: 8, rot: 10 }, { y: 6, rot: 7 }, { y: -2 }, {}],
                    anticipation: 0.15, settle: 0.4, antTime: 0.08, settleTime: 0.16,
                },
            },
        ],
        // A character with no head of its own still dips and sways.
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
        // Dips toward the ground, so there has to be one.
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
    // ── more from the head ────────────────────────────────────────────────────
    tilt: {
        parts: [{
                layer: 'lyr-head',
                action: {
                    // Curiosity: over to the side `nuzzle` does not use, and held.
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
                    // Two rising breaths, then all of it at once.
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
/** `GESTURES`' own keys, so a consumer never keeps a hand-written second list that can drift from the registry. */
export const GESTURE_NAMES = Object.keys(GESTURES);
/** Which DOM layer a locomotion target writes to. The rig's three transform
 *  carriers are why `root` and `torso` are not `lyr-` groups. */
export function locoTargetLayer(t) {
    return t === 'root' ? 'rig-root' : `lyr-${t}`;
}
/**
 * The layers a gait actually animates — `tracks`, not `requires`.
 *
 * The distinction matters: a walk *requires* only two legs, but it also swings
 * the arms, so a wave during a driven walk would be fighting the arm swing for
 * the same element. `requires` would miss that.
 */
export function gaitDrivenLayers(gait) {
    return new Set(Object.keys(GAITS[gait].tracks).map(locoTargetLayer));
}
/** Every layer this gesture's parts touch (not counting the fallback). */
export function gestureLayers(g) {
    return GESTURES[g].parts.map((p) => p.layer);
}
/** Does this gesture want a layer the gait is already driving? */
export function conflictsWithGait(g, gait) {
    const driven = gaitDrivenLayers(gait);
    return gestureLayers(g).some((l) => driven.has(l));
}
/**
 * The compatibility table, as data. Semantic only — structural availability is
 * per character and per frame, so it cannot live in a static table. Exported
 * because "can this character do this right now" is a question a UI wants to
 * ask before offering a button.
 */
export const GESTURE_DURING = Object.fromEntries(GESTURE_NAMES.map((g) => [g, GESTURES[g].during]));
/**
 * Decide how a gesture should play for one character in one frame.
 *
 * Order matters. A semantically-blocked gesture is blocked whatever the
 * character's anatomy — offering a body-shaped stand-in for "jump while flying"
 * would be inventing an action nobody asked for. Structural problems, by
 * contrast, are what the fallback exists for.
 */
export function planGesture(g, locomotion, drivenGait, hasLayer, optOut) {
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
            // Only the body-only gestures have no fallback, and their layer is always
            // present, so this is reachable solely if `parts` grows a limb layer
            // without a fallback being written for it.
            return { mode: 'blocked', reason: 'semantic' };
        }
        const reason = missing ? 'missing-layer' : busy ? 'gait-owns-layer' : 'character-opt-out';
        return { mode: 'fallback', parts: [def.fallback], reason };
    }
    return { mode: 'parts', parts };
}
//# sourceMappingURL=gestures.js.map