import * as THREE from 'three';
import { faceMark } from '../draw.js';
import { drawMouth, mouthSize } from '../render.js';
import { VISEMES } from '../visemes.js';
import { resolveEmotion } from '../emotions.js';
import { GROUND_Y } from './build.js';
const INK = '#2a1a12';
const BEAK_OPEN = {
    rest: 0.05, mbp: 0, aa: 1, o: 0.85, e: 0.42, l: 0.36, u: 0.34, sh: 0.32, i: 0.2, s: 0.16, fv: 0.14,
};
const EDGE = 3;
function subpaths(d) {
    const out = [];
    let cur = [];
    let at = [0, 0];
    let start = [0, 0];
    let ctl = [0, 0];
    const curve = (c) => {
        for (let k = 1; k <= 14; k++) {
            let p = [at, ...c];
            while (p.length > 1)
                p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * k / 14, p[i][1] + (q[1] - p[i][1]) * k / 14]);
            cur.push(p[0]);
        }
        ctl = c[c.length - 2];
        at = c[c.length - 1];
    };
    for (const [, cmd, rest] of d.matchAll(/([MLQCZqt])([^MLQCZqt]*)/g)) {
        const n = (rest.match(/-?(\d+\.?\d*|\.\d+)(e-?\d+)?/g) ?? []).map(Number);
        const pt = (i) => (cmd === 'q' || cmd === 't' ? [at[0] + n[i], at[1] + n[i + 1]] : [n[i], n[i + 1]]);
        if (cmd === 'M') {
            if (cur.length)
                out.push(cur);
            at = start = pt(0);
            cur = [at];
        }
        else if (cmd === 'L')
            for (let i = 0; i + 1 < n.length; i += 2)
                cur.push((at = pt(i)));
        else if (cmd === 'Q' || cmd === 'q')
            curve([pt(0), pt(2)]);
        else if (cmd === 'C')
            curve([pt(0), pt(2), pt(4)]);
        else if (cmd === 't')
            curve([[2 * at[0] - ctl[0], 2 * at[1] - ctl[1]], pt(0)]);
        else {
            cur.push(start);
            at = start;
        }
    }
    if (cur.length)
        out.push(cur);
    return out;
}
const oval = (cx, cy, rx, ry) => Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});
export function shapesOf(svg) {
    const out = [];
    for (const [, tag, body] of svg.matchAll(/<(path|ellipse|circle)\b([^>]*)>/g)) {
        const a = {};
        for (const [, k, v] of body.matchAll(/([\w-]+)="([^"]*)"/g))
            a[k] = v;
        const n = (k) => Number(a[k] ?? 0);
        const loops = tag === 'path' ? subpaths(a.d ?? '')
            : [oval(n('cx'), n('cy'), tag === 'circle' ? n('r') : n('rx'), tag === 'circle' ? n('r') : n('ry'))];
        const opacity = Number(a.opacity ?? 1);
        if (a.fill && a.fill !== 'none')
            for (const points of loops)
                out.push({ points, color: a.fill, opacity, width: 0 });
        if (a.stroke) {
            const width = Number(a['stroke-width'] ?? 1);
            for (const points of loops)
                out.push({ points: tag === 'path' ? points : [...points, points[0]], color: a.stroke, opacity, width });
        }
    }
    return out;
}
function fill(points) {
    const pts = points.map((p) => new THREE.Vector2(p[0], p[1]));
    if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6)
        pts.pop();
    return THREE.ShapeUtils.triangulateShape(pts, []).flatMap((t) => t.map((i) => points[i]));
}
function stroke(points, width, taper = false) {
    const out = [];
    const half = width / 2;
    const along = points.map((_, i) => points.slice(1, i + 1).reduce((sum, p, j) => sum + Math.hypot(p[0] - points[j][0], p[1] - points[j][1]), 0));
    const radius = (i) => (taper ? half * (0.4 + 0.6 * Math.sin((Math.PI * along[i]) / (along[along.length - 1] || 1))) : half);
    points.forEach((p, i) => {
        const r = radius(i);
        for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const b = ((k + 1) / 10) * Math.PI * 2;
            out.push(p, [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)], [p[0] + r * Math.cos(b), p[1] + r * Math.sin(b)]);
        }
        const q = points[i + 1];
        if (!q)
            return;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < 1e-6)
            return;
        const x = -(q[1] - p[1]) / len;
        const y = (q[0] - p[0]) / len;
        const s = radius(i + 1);
        const [a, b, c, d] = [[p[0] + x * r, p[1] + y * r], [p[0] - x * r, p[1] - y * r], [q[0] - x * s, q[1] - y * s], [q[0] + x * s, q[1] + y * s]];
        out.push(a, b, c, a, c, d);
    });
    return out;
}
function subdivide(tri) {
    const out = [];
    const walk = (a, b, c, depth) => {
        const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
        const l = [len(a, b), len(b, c), len(c, a)];
        const max = Math.max(...l);
        if (max <= EDGE || depth > 6)
            return void out.push(a, b, c);
        const i = l.indexOf(max);
        const [p, q, o] = i === 0 ? [a, b, c] : i === 1 ? [b, c, a] : [c, a, b];
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        walk(p, m, o, depth + 1);
        walk(m, q, o, depth + 1);
    };
    for (let i = 0; i < tri.length; i += 3)
        walk(tri[i], tri[i + 1], tri[i + 2], 0);
    return out;
}
class Decal {
    constructor(name, parent, owner) {
        this.owner = owner;
        this.group = new THREE.Group();
        this.key = '';
        this.over = false;
        this.group.name = name;
        parent.add(this.group);
    }
    set(key, shapes, place, onTop = false) {
        if (key === this.key)
            return;
        this.key = key;
        this.clear();
        if (!key)
            return;
        shapes().forEach((s, order) => {
            const tris = subdivide(s.width ? stroke(s.points, s.width, s.taper) : fill(s.points));
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((p) => place(p[0], p[1], order)), 3));
            const mat = new THREE.MeshBasicMaterial({
                color: s.color, side: THREE.DoubleSide, transparent: s.opacity < 1 || onTop || this.over, opacity: s.opacity,
                depthTest: !onTop, depthWrite: !onTop && s.opacity >= 1,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.userData.fx = true;
            mesh.renderOrder = onTop ? 10 + order : 4;
            this.group.add(mesh);
            this.owner.dress?.(mesh);
        });
    }
    clear() {
        for (const c of [...this.group.children]) {
            c.geometry.dispose();
            c.material.dispose();
            c.removeFromParent();
        }
    }
    reset() {
        this.key = '';
        this.clear();
    }
}
export class Expression3D {
    constructor(built, spec) {
        this.built = built;
        this.spec = spec;
        this.surface = null;
        this.dress = null;
        this.eyeZ = null;
        this.mouthMap = null;
        const face = built.face;
        const head = face.mouth.node.parent;
        this.art = spec.render({ emotion: resolveEmotion('neutral'), intensity: 1 }).mouth ??
            { cx: spec.body3d.face.mouth.x, cy: spec.body3d.face.mouth.y, color: INK };
        this.mouth = new Decal('fx-mouth', head, this);
        this.mark = new Decal('fx-mark', head, this);
        this.eyes = face.eyes.map((e, i) => new Decal(`fx-eye${i}`, e.node, this));
        built.disposers.push(() => {
            for (const d of [this.mouth, this.mark, ...this.eyes])
                d.clear();
        });
    }
    drape(surface, dress, eyeZ = null, mouthMap = null) {
        this.mouthMap = mouthMap;
        this.eyeZ = eyeZ;
        this.surface = surface;
        this.dress = dress;
        for (const d of [this.mouth, this.mark, ...this.eyes])
            d.reset();
    }
    onHead(x, y, lift) {
        const b = this.spec.body3d;
        const pivot = b.layers[b.face.layer].pivot;
        let z;
        if (this.surface)
            z = this.surface(x, y);
        else {
            const node = this.built.face.mouth.node;
            const n = new THREE.Vector3(0, 0, 1).applyQuaternion(node.quaternion);
            const m = b.face.mouth;
            z = m.z - (n.x * (x - m.x) - n.y * (y - m.y)) / Math.max(0.3, n.z);
        }
        return [x - 100 - (pivot[0] - 100), GROUND_Y - y - (GROUND_Y - pivot[1]), z + lift - pivot[2]];
    }
    update(frame, e, speaking, blinking = false, posed = false) {
        const k = Math.max(0, Math.min(1, frame.intensity));
        this.updateMouth(frame, e, k, speaking, posed);
        this.updateEyes(e.eyes ?? 'open', 1 - 0.5 * e.squint * k, blinking);
        this.updateMark(e.mark ?? 'none');
    }
    updateMouth(frame, e, k, speaking, posed) {
        const m = this.built.face.mouth;
        const solid = !!(this.art.beak && this.mouthMap);
        const own = solid || this.spec.mouths === 'full' || e.mouth !== 'soft' || speaking || (posed && (frame.mouthOpen > 0 || (VISEMES[frame.viseme].as ?? frame.viseme) !== 'rest'));
        if (m.beak)
            m.beak.upper.visible = m.beak.lower.visible = !own;
        if (!own) {
            this.mouthMap?.open(null);
            return this.mouth.set('', () => [], () => [0, 0, 0]);
        }
        m.open.visible = m.smile.visible = m.press.visible = false;
        if (m.beak)
            m.beak.tongue.visible = false;
        const art = this.art;
        const size = mouthSize(this.spec);
        let viseme = VISEMES[frame.viseme];
        if (solid && frame.viseme !== 'rest')
            viseme = { ...viseme, as: undefined, o: BEAK_OPEN[frame.viseme], closed: frame.viseme === 'mbp' };
        const svg = drawMouth(art, viseme, frame.mouthOpen, { mouth: e.mouth, intensity: k, speaking, size, full: this.spec.mouths === 'full', lip: this.spec.lipColor });
        if (solid) {
            this.mouthMap.beak(shapesOf(svg), e.mouth);
            return this.mouth.set('', () => [], () => [0, 0, 0]);
        }
        const bulge = (x) => (art.beak ? 9 * Math.max(0, 1 - ((x - art.cx) / (15 * size)) ** 2) : 0);
        this.mouth.set(svg, () => {
            const shapes = shapesOf(svg);
            const ys = shapes.filter((s) => !s.width).flatMap((s) => s.points.map((p) => this.mouthMap?.map(p[0], p[1], e.mouth)[1] ?? p[1]));
            this.mouthMap?.open(ys.length ? Math.max(...ys) : null);
            return this.mouthMap && !ys.length ? shapes.map((s) => ({ ...s, width: s.width * 0.72, taper: true })) : shapes;
        }, (x, y, order) => {
            if (!this.mouthMap)
                return this.onHead(x, y, 1 + bulge(x) + order * 0.2);
            const [px, py, floor] = this.mouthMap.map(x, y, e.mouth);
            const lift = 1 + order * 0.4;
            const p = this.onHead(px, py, lift);
            const pivot = this.spec.body3d.layers[this.spec.body3d.face.layer].pivot;
            p[2] = Math.max(p[2], floor + lift - pivot[2]);
            return p;
        });
    }
    updateEyes(style, squint, blinking) {
        const r = this.spec.eyes.r;
        const [x1, x2] = this.spec.eyes.x;
        this.built.face.eyes.forEach((eye, i) => {
            const look = style === 'wink' ? (i === 1 ? 'joy' : 'open')
                : style === 'half' ? (i === 1 ? 'heavy' : 'open')
                    : style;
            const lidded = blinking && look !== 'joy' && look !== 'content' && look !== 'heart';
            const replaced = lidded || look === 'joy' || look === 'content' || look === 'heart';
            const fx = this.eyes[i];
            if (replaced)
                eye.node.scale.y = eye.node.scale.x * squint;
            for (const c of eye.node.children) {
                if (c === fx.group)
                    continue;
                const hide = replaced || (look === 'heavy' && c !== eye.iris && c.position.z > r * 0.55 && c.scale.x < r * 0.5);
                if (hide && c.visible) {
                    c.visible = false;
                    c.userData.hidByFace = true;
                }
                else if (!hide && c.userData.hidByFace) {
                    c.visible = true;
                    c.userData.hidByFace = false;
                }
            }
            const iris = look === 'wide' ? 0.6 / 0.82 : look === 'star' ? 0.98 / 0.82 : 1;
            eye.iris.scale.set(iris, iris, 1);
            const drawn = replaced || look === 'star' || look === 'heavy' || look === 'sad' || look === 'low' || look === 'side';
            fx.over = !!this.eyeZ;
            fx.set(lidded ? 'blink' : drawn ? look : '', () => lidded
                ? [...shapesOf(`<ellipse cx="0" cy="0" rx="${r * 1.3}" ry="${r * 1.5}" fill="${this.spec.lidColor}"/>`),
                    ...eyeShapes('content', i, r, Math.abs(x2 - x1), this.spec.lidColor)]
                : eyeShapes(look, i, r, Math.abs(x2 - x1), this.spec.lidColor, this.spec.lid), (x, y, order) => [x, -y, this.eyeZ
                    ? this.eyeZ(i, x, -y) + 0.5 + order * 0.15
                    : r * (replaced ? 0.45 : look === 'star' ? 0.66 : 0.58) + order * 0.15]);
        });
    }
    updateMark(mark) {
        const { x: [x1, x2], y, r } = this.spec.eyes;
        const skin = mark === 'blush' || mark === 'tear';
        const svg = faceMark(mark, x1, x2, y, r);
        const symbolZ = skin ? 0 : this.onHead((x1 + x2) / 2, y, 0)[2] * 0.6;
        this.mark.set(svg && `${mark}`, () => shapesOf(svg), (x, yy, order) => {
            const p = this.onHead(x, yy, 1.2 + order * 0.3);
            if (mark === 'tear' && this.art.beak)
                p[2] = this.onHead(x2 + r * 0.25, Math.min(yy, y + r * 1.6), 1.2 + order * 0.3)[2];
            return skin ? p : [p[0], p[1], symbolZ + order * 0.05];
        }, !skin);
    }
}
function eyeShapes(look, i, r, gap, lidColor, soft) {
    if (look === 'joy' || look === 'content') {
        const d = look === 'joy' ? -1 : 1;
        return shapesOf(`<path d="M${-r * 1.05} ${-d * r * 0.25} Q 0 ${d * r * 1.25} ${r * 1.05} ${-d * r * 0.25}" stroke="${INK}" stroke-width="${r * 0.36}"/>`);
    }
    if (look === 'heart') {
        const k = r * Math.min(1.45, (gap / (r * 2)) * 0.82);
        return shapesOf(`<path d="M0 ${k} C ${-k * 1.7} ${-k * 0.1} ${-k * 0.75} ${-k * 1.25} 0 ${-k * 0.4} C ${k * 0.75} ${-k * 1.25} ${k * 1.7} ${-k * 0.1} 0 ${k} Z" fill="#ee2f62" stroke="#8c0f35" stroke-width="${r * 0.14}"/>` +
            `<circle cx="${-k * 0.45}" cy="${-k * 0.4}" r="${r * 0.28}" fill="#ffffff"/>`);
    }
    if (look === 'star') {
        return shapesOf(`<path d="M${r * 0.3} ${-r * 0.02} L${r * 0.42} ${r * 0.28} L${r * 0.72} ${r * 0.4} L${r * 0.42} ${r * 0.52} L${r * 0.3} ${r * 0.82} L${r * 0.18} ${r * 0.52} L${-r * 0.12} ${r * 0.4} L${r * 0.18} ${r * 0.28} Z" fill="#ffffff"/>`);
    }
    const [down, slant] = look === 'heavy' ? [0.56, 0] : look === 'sad' ? [0.3, 0.22] : look === 'low' ? [0.24, 0.06] : [0.2, -0.06];
    const edge = -r * 1.28 + down * (soft?.cover ?? 1) * r * 2.56;
    const tilt = slant * r * 2.2 * (i === 0 ? 1 : -1);
    const lid = [];
    const line = [];
    const rx = r * 1.14;
    for (let n = 0; n <= 24; n++) {
        const x = -rx + (rx * 2 * n) / 24;
        const half = r * 1.32 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
        const t = (x + r * 1.15) / (r * 2.3);
        const y = (1 - t) ** 2 * (edge + tilt / 2) + 2 * t * (1 - t) * (edge - r * 0.12) + t * t * (edge - tilt / 2);
        const bottom = Math.max(-half, Math.min(half, y));
        lid.push([x, bottom]);
        if (Math.abs(y) < half * 0.98)
            line.push([x, bottom]);
    }
    for (let n = 23; n > 0; n--) {
        const x = -rx + (rx * 2 * n) / 24;
        lid.push([x, -r * 1.32 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))]);
    }
    return [
        { points: lid, color: lidColor, opacity: 1, width: 0 },
        { points: line, color: INK, opacity: 1, width: r * (soft?.line ?? 0.24) },
    ];
}
