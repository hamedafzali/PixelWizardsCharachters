import { both, chain, flip } from './sculpt-kit.js';
const BLUE = '#6670e8', WING = '#4b50cc', WING_FAR = '#4248bc', TAIL = '#454ac4';
const DISC = '#e9eeff', RING = '#aab6f2', BREAST = '#dbe2fb', VANE = '#8089f2';
const AMBER = '#f7a80c', EDGE = '#3f37a6';
export const BOOMI_TONE = { line: EDGE, eyeLine: '#8d93c4', shade: [0.72, 0.72, 0.86], turn: [0.84, 0.85, 0.94], rim: [0.78, 0.84, 1] };
const WARM = { shade: [0.87, 0.64, 0.42], turn: [0.9, 0.8, 0.74], rim: [1, 0.72, 0.45] };
const head = {
    name: 'head', color: BLUE, cell: 2,
    shapes: [
        { at: [100, 84, 0], r: [54.5, 40.5, 38] },
        { at: [100, 93, 0], r: [55, 34, 36], k: 10 },
        { at: [100, 107, 11], r: [42, 21, 30], k: 8 },
    ],
    paint: [
        ...both({ at: [78, 85, 34], r: [26.2, 26.2, 24], color: RING }),
        ...both({ at: [78, 85, 34], r: [24.8, 24.8, 24], color: DISC }),
    ],
    join: { to: 'torso', at: [100, 126, 22], r: 26 },
};
const BODY = [100, 142, 0], SIZE = [45, 34, 38];
const onBreast = (x, y) => [x, y, SIZE[2] * Math.sqrt(Math.max(0, 1 - ((x - BODY[0]) / SIZE[0]) ** 2 - ((y - BODY[1]) / SIZE[1]) ** 2)) + 0.3];
const scallops = [[84, 138], [106, 138], [95, 147], [84, 156], [106, 156]].map(([x, y]) => Array.from({ length: 7 }, (_, i) => onBreast(x + (i * 10) / 6, y + 12 * (i / 6) * (1 - i / 6))));
const torso = {
    name: 'torso', color: BLUE, cell: 2.2,
    shapes: [{ at: BODY, r: SIZE }, { at: [100, 118, -4], r: [37, 24, 32], k: 14 }],
    paint: [{ at: [100, 145, 36], r: [29, 29, 24], color: BREAST }],
};
const tail = {
    name: 'tail', color: TAIL, cell: 1.6,
    join: { to: 'torso', at: [100, 156, -32], r: 12 },
    shapes: [-1, 0, 1].flatMap((s) => chain([[100 + 4 * s, 150, -31, 10], [100 + 10 * s, 164, -40, 7.5], [100 + 17 * s, 177 - 3 * Math.abs(s), -45, 2]], 6, 0.45)),
};
function wing(side) {
    const m = (s) => (side > 0 ? s : flip(s));
    const stripe = (x, y, len, rot) => m({ at: [x, y, 20], r: [1.5, len, 16], rot, color: VANE });
    return {
        name: side > 0 ? 'nearArm' : 'farArm', color: side > 0 ? WING : WING_FAR, cell: 1.3,
        join: { to: 'torso', at: [100 + 37 * side, 113, 10], r: 12 },
        shapes: [
            ...chain([[137, 115, 3, 8], [147, 125, 9, 11], [153, 140, 11, 12.5], [155, 151, 9, 9.5]], 6, 0.5),
            ...chain([[157, 144, 9, 8], [163, 153, 8, 4.5], [166, 160, 7, 2.4]], 2, 0.6),
            ...chain([[154, 148, 9, 8], [153, 159, 8, 4.5], [149, 167, 7, 2.4]], 2, 0.6),
            ...chain([[147, 141, 11, 8], [144, 151, 9, 4.5], [141, 159, 8, 2.4]], 2, 0.6),
        ].map(m),
        paint: [stripe(152, 128, 8, -44), stripe(158.5, 141, 8, -10), stripe(144.5, 135.5, 6.5, -36), stripe(148.5, 145, 6.5, -8)],
    };
}
function tuft(side) {
    const m = (s) => (side < 0 ? s : flip(s));
    return {
        name: side < 0 ? 'earL' : 'earR', color: BLUE, cell: 1.4,
        join: { to: 'head', at: [100 + 36 * side, 58, -3], r: 12 },
        shapes: chain([[70, 64, -3, 16], [58, 50, -4, 11], [49, 39, -4.5, 6.5], [41.5, 29, -5, 2]], 6, 0.65).map(m),
    };
}
function talon(side) {
    const x = 100 + 16 * side;
    return {
        name: side > 0 ? 'nearLeg' : 'farLeg', color: AMBER, line: '#a85d00', cell: 1.1, tone: WARM,
        shapes: [
            ...chain([[x, 168, 6, 5.2], [x, 181, 9, 4.6]]),
            ...[-10.5, 0, 10.5].flatMap((dx) => chain([[x, 181, 10, 4.8], [x + dx * 0.7, 183.5, 19 - Math.abs(dx) * 0.3, 4], [x + dx, 185, 27 - Math.abs(dx) * 0.7, 3]], 2.5)),
            ...chain([[x, 181, 8, 4.4], [x, 184.5, -5, 3]], 2.5),
        ],
    };
}
export const BOOMI_SCULPT = {
    head: { meshes: [head] },
    torso: { meshes: [torso, tail], lines: [{ name: 'breast', color: '#8d96e6', r: 1, points: scallops }] },
    earL: { meshes: [tuft(-1)] },
    earR: { meshes: [tuft(1)] },
    farArm: { meshes: [wing(-1)] },
    nearArm: { meshes: [wing(1)] },
    farLeg: { meshes: [talon(-1)] },
    nearLeg: { meshes: [talon(1)] },
};
