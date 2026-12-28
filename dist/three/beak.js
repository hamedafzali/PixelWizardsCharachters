import * as THREE from 'three';
const UPPER = '#ffb51f', LOWER = '#e58600', INSIDE = '#6b1d12';
const COLUMNS = 28;
function span(poly, x) {
    let top = Infinity, bottom = -Infinity;
    poly.forEach(([ax, ay], i) => {
        const [bx, by] = poly[(i + 1) % poly.length];
        if (x < Math.min(ax, bx) || x > Math.max(ax, bx))
            return;
        for (const y of ax === bx ? [ay, by] : [ay + ((by - ay) * (x - ax)) / (bx - ax)]) {
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    });
    return bottom < top ? null : [top, bottom];
}
function columns(poly) {
    const xs = poly.map((p) => p[0]);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    return Array.from({ length: COLUMNS + 1 }, (_, i) => {
        const u = -Math.cos((i / COLUMNS) * Math.PI);
        const x = (lo + hi) / 2 + (u * (hi - lo)) / 2;
        const [top, bottom] = span(poly, Math.min(hi - 0.01, Math.max(lo + 0.01, x)));
        return { x, u, top, bottom };
    });
}
function loft(rows, at) {
    const pos = [];
    const index = [];
    for (let i = 0; i <= COLUMNS; i++)
        for (let j = 0; j <= rows; j++)
            pos.push(...at(i, j));
    for (let i = 0; i < COLUMNS; i++) {
        for (let j = 0; j < rows; j++) {
            const a = i * (rows + 1) + j;
            const b = a + rows + 1;
            index.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('lineW', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(1), 1));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
}
export class Beak {
    constructor(parent, skin) {
        this.skin = skin;
        this.group = new THREE.Group();
        this.key = '';
        this.group.name = 'fx-beak';
        parent.add(this.group);
    }
    draw(shapes, mouth) {
        const key = mouth + JSON.stringify(shapes);
        if (key === this.key)
            return;
        this.key = key;
        this.clear();
        const { cx, cy } = this.skin;
        const find = (color) => shapes.find((s) => !s.width && s.color === color)?.points;
        const up = find(UPPER), low = find(LOWER), gape = find(INSIDE);
        if (!up || !low)
            return;
        const squeeze = mouth === 'yawn' ? 0.7 : 1;
        const tilt = mouth === 'wavy' ? -0.16 : 0;
        const shut = (p) => [p[0], p[1] > cy ? cy + (p[1] - cy) * squeeze : p[1]];
        const turn = (x, y) => [
            cx + (x - cx) * Math.cos(tilt) - (y - cy) * Math.sin(tilt),
            cy + (x - cx) * Math.sin(tilt) + (y - cy) * Math.cos(tilt),
        ];
        const base = (x, y) => Math.max(this.skin.surface(x, y), this.skin.surface(x, Math.min(y, cy)) - 0.2 * Math.max(0, y - cy)) - 1.5;
        const hinge = (x) => 4 * Math.min(1, Math.abs(x - cx) / corner) ** 6;
        const point = (x, y, z) => {
            const [px, py] = turn(x, y);
            return this.skin.local(px, py, base(px, py) + z + hinge(x));
        };
        const upper = columns(up.map(shut));
        const lower = columns(low.map(shut));
        const wide = Math.max(8, (upper[COLUMNS].x - upper[0].x) / 2);
        const deep = Math.min(1.25, Math.max(0.8, wide / 17));
        const round = (u, k) => Math.max(0, 1 - u * u) ** k;
        const corner = wide * 1.08;
        const roof = upper.map((c) => ({ ...c, top: Math.min(c.top, c.bottom - 7 * round(c.u, 0.8)) }));
        const ridge = (s, u) => deep * (7 * s * round(u, 0.7) + 7.5 * Math.sin(Math.PI * s ** 0.9) * round(u, 0.9));
        this.add(this.skin.upper, loft(10, (i, j) => {
            const c = roof[i], s = j / 10;
            return point(cx + (c.x - cx) * 1.08, c.top + (c.bottom - c.top) * s, ridge(s, c.u));
        }), true);
        this.add(this.skin.upper, loft(3, (i, j) => {
            const c = roof[i], s = j / 3;
            return point(cx + (c.x - cx) * 1.08, c.bottom - s * 1.6 * round(c.u, 0.5), ridge(1, c.u) * (1 - s));
        }), false);
        const jaw = lower.map((c) => ({ ...c, bottom: Math.max(c.bottom, c.top + 4.5 * round(c.u, 0.8)) }));
        const lip = (u) => 5.5 * deep * round(u, 0.7);
        this.add(this.skin.lower, loft(3, (i, j) => {
            const c = jaw[i], s = j / 3;
            return point(cx + (c.x - cx) * 1.08, c.top + (1 - s) * 1.2 * round(c.u, 0.5), lip(c.u) * s);
        }), false);
        this.add(this.skin.lower, loft(8, (i, j) => {
            const c = jaw[i], s = j / 8;
            return point(cx + (c.x - cx) * 1.08, c.top + (c.bottom - c.top) * s, lip(c.u) * (1 - s ** 2) + 3.5 * deep * Math.sin(Math.PI * s) * round(c.u, 0.9));
        }), true);
        if (!gape)
            return;
        const hole = columns(gape.map(shut));
        const open = Math.max(...lower.map((c, i) => c.top - upper[i].bottom));
        if (open < 1.6)
            return;
        this.add(this.skin.inside, loft(6, (i, j) => {
            const c = hole[i], s = j / 6;
            return point(c.x, c.top - 1 + (c.bottom - c.top + 1) * s, 1.8);
        }), false);
        if (open < 4.5)
            return;
        const floor = lower[COLUMNS / 2].top;
        const tongue = new THREE.SphereGeometry(1, 20, 12);
        const mesh = new THREE.Mesh(tongue, this.skin.tongue);
        mesh.position.set(...point(cx, floor - open * 0.16, 2.2));
        mesh.scale.set(wide * 0.48, open * 0.27, 2.4);
        mesh.userData.fx = true;
        this.group.add(mesh);
    }
    add(material, geo, lined) {
        for (const m of lined ? [material, this.skin.line] : [material]) {
            const mesh = new THREE.Mesh(geo, m);
            mesh.userData.fx = true;
            this.group.add(mesh);
        }
    }
    clear() {
        for (const c of [...this.group.children]) {
            c.geometry.dispose();
            c.removeFromParent();
        }
    }
}
