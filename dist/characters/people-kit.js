import { both, chain, flip } from './sculpt-kit.js';
export const skinTone = (line, eyeLine) => ({
    line, eyeLine, shade: [0.89, 0.81, 0.79], turn: [0.94, 0.9, 0.89], rim: [1, 0.87, 0.76],
});
export function childHead(at, skin, inner, blush, extra = [], ears = true) {
    const [x, y, z] = at;
    const ear = { at: [x - 38, y + 8, z - 4], r: [8, 9.5, 5], k: 2 };
    const cup = { at: [x - 40.5, y + 8, z + 1], r: [3.6, 5, 2.6], k: 1, cut: true };
    return {
        name: 'head', color: skin, cell: 1.5,
        shapes: [
            { at, r: [38.5, 36, 34] },
            { at: [x, y + 15, z + 6], r: [33, 23, 28], k: 10 },
            { at: [x, y + 14.5, z + 35], r: [4, 3.2, 3.8], k: 3 },
            ...(ears ? [...both(ear), ...both(cup)] : []),
        ],
        paint: [
            ...both({ at: [x - 26, y + 18, z + 26], r: [7.5, 5, 14], color: blush, opacity: 0.45, soft: 2.5 }),
            ...(ears ? both({ at: [x - 40, y + 8, z + 1], r: [4.4, 6, 6], color: inner, soft: 1 }) : []),
            { at: [x, y + 17.2, z + 37], r: [3, 1.2, 5], color: inner, opacity: 0.75, soft: 0.8 },
            ...extra,
        ],
    };
}
export function mitten(at, skin, side, dz = 0) {
    const [x, y, z] = at;
    const shapes = [
        { at, r: [6.8, 7.6, 5.6] },
        { from: [x - 3, y - 4, z + 1], to: [x - 7, y, z + 3], r: [3.2, 2.6], k: 2 },
    ];
    return { name: side > 0 ? 'nearHand' : 'farHand', color: skin, cell: 1.1, shapes: side > 0 ? shapes : shapes.map((s) => flip(s, dz)) };
}
export function shoe(x, z, color, sole, side, dz = 0, laces = true, size = 1) {
    const paint = [{ at: [x + 2, 192.5, z + 4], r: [20, 6, 30], color: sole }];
    if (laces)
        paint.push({ at: [x + 1, 177.5, z + 7], r: [4.4, 6, 1.1], rot: 14, color: sole }, { at: [x + 2, 177.5, z + 10.5], r: [4.4, 6, 1.1], rot: 14, color: sole });
    const shapes = [
        ...chain([[x, 189 - 7.5 * size, z - 1, 7 * size], [x + 2.5, 189 - 6 * size, z + 8 * size, 6.4 * size], [x + 3.5, 189 - 5.4 * size, z + 12 * size, 5.8 * size]], 4),
    ];
    return {
        name: side > 0 ? 'nearShoe' : 'farShoe', color, cell: 1.2,
        shapes: [...(side > 0 ? shapes : shapes.map((s) => flip(s, dz))), { at: [side > 0 ? x : 200 - x, 196, z + dz], r: [30, 7, 40], k: 1.5, cut: true }],
        paint: side > 0 ? paint : paint.map((p) => flip(p, dz)),
    };
}
