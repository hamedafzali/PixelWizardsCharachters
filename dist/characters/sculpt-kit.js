export function flip(s, dz = 0) {
    const m = (p) => [200 - p[0], p[1], p[2] + dz];
    return 'from' in s ? { ...s, from: m(s.from), to: m(s.to) } : { ...s, at: m(s.at), rot: -(s.rot ?? 0) };
}
export const both = (s) => [s, flip(s)];
export function chain(points, k, flat) {
    return points.slice(1).map(([x, y, z, r], i) => {
        const [a, b, c, q] = points[i];
        return { from: [a, b, c], to: [x, y, z], r: [q, r], k, flat };
    });
}
export const bumps = (at, r, k) => at.map((p) => ({ at: p, r: [r, r, r], k }));
export const dots = (at, r, color, soft) => at.map((p) => ({ at: p, r: [r, r, r], color, soft }));
