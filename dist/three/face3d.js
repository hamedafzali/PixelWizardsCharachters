/**
 * The emotion half of the 3D face: the same mouth, lids, closed eyes, hearts
 * and marks the 2D art draws, as flat meshes laid on the head.
 *
 * Nothing is re-described here. The mouth is `drawMouth`'s own markup and the
 * marks are `faceMark`'s, turned into triangles, so a change to a 2D shape
 * changes the 3D one. Neutral keeps the model's own mouth.
 */
import * as THREE from 'three';
import { faceMark } from '../draw.js';
import { drawMouth, mouthSize } from '../render.js';
import { VISEMES } from '../visemes.js';
import { resolveEmotion } from '../emotions.js';
import { GROUND_Y } from './build.js';
const INK = '#2a1a12';
/** longest triangle edge, art units: short enough to follow a head's curve */
const EDGE = 3;
/** The subset of path data the face art uses: M L Q C Z, and relative q t. */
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
/** Face markup → shapes, in paint order. */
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
/** Triangles for a filled polygon. */
function fill(points) {
    const pts = points.map((p) => new THREE.Vector2(p[0], p[1]));
    if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6)
        pts.pop();
    return THREE.ShapeUtils.triangulateShape(pts, []).flatMap((t) => t.map((i) => points[i]));
}
/** Triangles for a round-capped, round-joined stroke. */
function stroke(points, width) {
    const out = [];
    const r = width / 2;
    points.forEach((p, i) => {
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
        const x = (-(q[1] - p[1]) / len) * r;
        const y = ((q[0] - p[0]) / len) * r;
        const [a, b, c, d] = [[p[0] + x, p[1] + y], [p[0] - x, p[1] - y], [q[0] - x, q[1] - y], [q[0] + x, q[1] + y]];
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
/** A group whose meshes are replaced only when what they show changes. */
class Decal {
    constructor(name, parent, owner) {
        this.owner = owner;
        this.group = new THREE.Group();
        this.key = '';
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
            const tris = subdivide(s.width ? stroke(s.points, s.width) : fill(s.points));
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((p) => place(p[0], p[1], order)), 3));
            const mat = new THREE.MeshBasicMaterial({
                color: s.color, side: THREE.DoubleSide, transparent: s.opacity < 1 || onTop, opacity: s.opacity,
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
        /** art-space depth of the head's surface at (x, y); set when the model is skinned */
        this.surface = null;
        /** applied to every new mesh: the skin's depth bias */
        this.dress = null;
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
    /** Follow the skinned head instead of the plane the mouth sits on. */
    drape(surface, dress) {
        this.surface = surface;
        this.dress = dress;
        for (const d of [this.mouth, this.mark, ...this.eyes])
            d.reset();
    }
    /** Art (x, y) on the head, `lift` above it, in the head joint's frame. */
    onHead(x, y, lift) {
        const b = this.spec.body3d;
        const pivot = b.layers[b.face.layer].pivot;
        let z;
        if (this.surface)
            z = this.surface(x, y);
        else {
            // Unskinned: the plane tangent to the head where the mouth is.
            const node = this.built.face.mouth.node;
            const n = new THREE.Vector3(0, 0, 1).applyQuaternion(node.quaternion);
            const m = b.face.mouth;
            z = m.z - (n.x * (x - m.x) - n.y * (y - m.y)) / Math.max(0.3, n.z);
        }
        // A part's y is measured from the ground up, the pivot's from the top down.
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
        // The model's own mouth is only for a neutral face at rest. Talking, it
        // would be a round hole where the SVG rig draws a smiling mouth.
        const own = e.mouth !== 'soft' || speaking || (posed && (frame.mouthOpen > 0 || frame.viseme !== 'rest'));
        if (m.beak)
            m.beak.upper.visible = m.beak.lower.visible = !own;
        if (!own)
            return this.mouth.set('', () => [], () => [0, 0, 0]);
        m.open.visible = m.smile.visible = m.press.visible = false;
        if (m.beak)
            m.beak.tongue.visible = false;
        const art = this.art;
        const size = mouthSize(this.spec);
        const svg = drawMouth(art, VISEMES[frame.viseme], frame.mouthOpen, { mouth: e.mouth, intensity: k, speaking, size });
        // A beak stands out of the face: a dome, highest in the middle.
        const bulge = (x) => (art.beak ? 9 * Math.max(0, 1 - ((x - art.cx) / (15 * size)) ** 2) : 0);
        this.mouth.set(svg, () => shapesOf(svg), (x, y, order) => this.onHead(x, y, 1 + bulge(x) + order * 0.2));
    }
    updateEyes(style, squint, blinking) {
        const r = this.spec.eyes.r;
        const [x1, x2] = this.spec.eyes.x;
        this.built.face.eyes.forEach((eye, i) => {
            const look = style === 'wink' ? (i === 1 ? 'joy' : 'open')
                : style === 'half' ? (i === 1 ? 'heavy' : 'open')
                    : style;
            // A blink is the 2D one: a lid over the eye with the closed curve on it.
            const lidded = blinking && look !== 'joy' && look !== 'content' && look !== 'heart';
            const replaced = lidded || look === 'joy' || look === 'content' || look === 'heart';
            const fx = this.eyes[i];
            // Closed and heart eyes replace the eyeball; a blink must not squash them.
            if (replaced)
                eye.node.scale.y = eye.node.scale.x * squint;
            for (const c of eye.node.children) {
                if (c === fx.group)
                    continue;
                // Catchlights go with the lids over them in a heavy eye.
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
            // Eye space: origin at the eye's centre, y down as in the art.
            fx.set(lidded ? 'blink' : drawn ? look : '', () => lidded
                ? [...shapesOf(`<ellipse cx="0" cy="0" rx="${r * 1.3}" ry="${r * 1.5}" fill="${this.spec.lidColor}"/>`),
                    ...eyeShapes('content', i, r, Math.abs(x2 - x1), this.spec.lidColor)]
                : eyeShapes(look, i, r, Math.abs(x2 - x1), this.spec.lidColor), (x, y, order) => [x, -y, r * (replaced ? 0.45 : look === 'star' ? 0.66 : 0.58) + order * 0.15]);
        });
    }
    updateMark(mark) {
        const { x: [x1, x2], y, r } = this.spec.eyes;
        // Blush and tears are on the skin; the rest are symbols beside the head.
        const skin = mark === 'blush' || mark === 'tear';
        const svg = faceMark(mark, x1, x2, y, r);
        const symbolZ = skin ? 0 : this.onHead((x1 + x2) / 2, y, 0)[2] * 0.6;
        this.mark.set(svg && `${mark}`, () => shapesOf(svg), (x, yy, order) => {
            const p = this.onHead(x, yy, 1.2 + order * 0.3);
            return skin ? p : [p[0], p[1], symbolZ + order * 0.05];
        }, !skin);
    }
}
/** The closed, heart and lidded eyes of `eyes()`, about the eye's own centre. */
function eyeShapes(look, i, r, gap, lidColor) {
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
    const edge = -r * 1.28 + down * r * 2.56;
    const tilt = slant * r * 2.2 * (i === 0 ? 1 : -1);
    // The 2D lid is a curve clipped to the eye; here the clip is done by hand.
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
        // Stroke only where the lid's edge is inside the eye, as the clip does.
        if (Math.abs(y) < half * 0.98)
            line.push([x, bottom]);
    }
    for (let n = 23; n > 0; n--) {
        const x = -rx + (rx * 2 * n) / 24;
        lid.push([x, -r * 1.32 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))]);
    }
    return [
        { points: lid, color: lidColor, opacity: 1, width: 0 },
        { points: line, color: INK, opacity: 1, width: r * 0.24 },
    ];
}
//# sourceMappingURL=face3d.js.map