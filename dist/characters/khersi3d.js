import { both, chain, dots } from './sculpt-kit.js';
const HEAD = '#c9a266', BODY = '#b28a64', DEEP = '#a57e5a', EAR = '#a9763f', PAD = '#e6cba0', MUZZLE = '#f7ead3', BELLY = '#dec9a2';
const EDGE = '#7a5532', CLAW = '#4a2e18';
export const KHERSI_TONE = { line: EDGE, eyeLine: '#6a4526', shade: [0.83, 0.74, 0.63], turn: [0.89, 0.84, 0.78], glint: [0.09, 0.07, 0.035] };
const head = {
    name: 'head', color: HEAD, cell: 1.75,
    shapes: [
        { at: [100, 86, 0], r: [43, 42, 38] },
        ...both({ at: [83, 97, 8], r: [19, 18, 24], k: 7 }),
        { at: [100, 106, 27], r: [25, 16.5, 16], k: 4 },
        { from: [97, 48, 6], to: [93.5, 37.5, 8], r: [5.5, 1.6], k: 3 },
        { from: [103, 48, 6], to: [106.5, 34, 8], r: [6.5, 1.6], k: 3 },
    ],
    paint: [
        { at: [100, 105.5, 40], r: [26, 17, 25], color: MUZZLE, soft: 0.8 },
        ...both({ at: [71.5, 99.5, 29], r: [8, 5, 16], color: '#f0a0a0', opacity: 0.6, soft: 2 }),
    ],
};
const nose = {
    name: 'nose', color: '#4a2d1b', line: '#2a180c', gloss: 0.5, outline: 0.5, cell: 0.9,
    shapes: [{ at: [100, 96.5, 41.5], r: [8.6, 4.4, 4.6] }, { at: [100, 100, 41.5], r: [4.2, 3.6, 3.8], k: 4 }],
};
function ear(side) {
    const x = (v) => 100 + (v - 100) * side;
    return {
        name: side === 1 ? 'earL' : 'earR', color: EAR, cell: 1.3, join: { to: 'head', at: [x(76), 61, -5], r: 11 },
        shapes: [
            { at: [x(66), 50, -5], r: [18, 18, 10] },
            { at: [x(65), 49, 7], r: [10.5, 10.5, 6], cut: true, k: 3 },
        ],
        paint: [{ at: [x(65.5), 49.5, 3], r: [10.5, 10.5, 10], color: PAD }],
    };
}
function arm(side) {
    const x = (v) => 100 + (v - 100) * side;
    const far = side === -1;
    const claws = [
        [[139.5, 164, 33.5], [138.6, 169, 29]],
        [[145.5, 165, 34.5], [145.5, 170, 30]],
        [[151.5, 163.5, 33.5], [153, 168, 29]],
    ];
    return {
        meshes: [{
                name: far ? 'farArm' : 'nearArm', color: far ? DEEP : BODY, cell: 1.45,
                join: { to: 'torso', at: [x(127), 133, 9], r: 18 },
                shapes: [
                    ...chain([[x(125), 132, 7, 8.5], [x(139), 141, 15, 10.5], [x(145), 151, 21, 12]], 5),
                    { at: [x(145.5), 156.5, 23], r: [13.5, 12.5, 12.5], k: 4 },
                ],
                paint: [{ at: [x(144), 157.5, 35], r: [6.8, 7.2, 9], color: PAD }],
            }],
        lines: [{ name: 'claw', color: CLAW, r: 0.9, points: claws.map((claw) => claw.map(([a, b, c]) => [x(a), b, c])) }],
    };
}
function leg(side) {
    const x = (v) => 100 + (v - 100) * side;
    const far = side === -1;
    return {
        name: far ? 'farLeg' : 'nearLeg', color: far ? DEEP : BODY, cell: 1.45,
        join: { to: 'torso', at: [x(116), 163, 6], r: 17 },
        shapes: [
            { from: [x(116), 162, 2], to: [x(122), 174, 12], r: [13, 11] },
            { at: [x(125), 176, 17], r: [18, 12, 14], k: 5 },
        ],
        paint: [
            { at: [x(125), 179.5, 31], r: [9.2, 6.6, 10], color: PAD },
            ...dots([[x(116.8), 171.5, 29], [x(125), 169.2, 29.5], [x(133.2), 171.5, 27]], 3.1, PAD),
        ],
    };
}
const torso = {
    name: 'torso', color: BODY, cell: 1.9,
    shapes: [
        { at: [100, 150, 0], r: [43, 35, 33] },
        { at: [100, 130, 0], r: [31, 22, 26], k: 14 },
    ],
    paint: [{ at: [100, 151, 33], r: [23.5, 24.5, 24], color: BELLY, soft: 0.8 }],
};
const under = [[100, 103, 42.8], [100, 108, 42.9]];
export const KHERSI_SCULPT = {
    head: { meshes: [head, nose], lines: [{ name: 'lip', color: '#8a6440', r: 0.7, points: [under] }] },
    torso: { meshes: [torso] },
    earL: { meshes: [ear(1)] },
    earR: { meshes: [ear(-1)] },
    nearArm: arm(1),
    farArm: arm(-1),
    nearLeg: { meshes: [leg(1)] },
    farLeg: { meshes: [leg(-1)] },
};
