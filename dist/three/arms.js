/**
 * Where an arm goes in 3D, as pure geometry.
 *
 * The 2D library turns an arm by an angle in the drawing's plane, which cannot
 * say "toward the viewer" or "hands together". Every character also draws its
 * arm differently — hanging, angled out, or a wing lying almost level — so a
 * 3D gesture names a *direction* or a *point*, and this works out the pose that
 * gets a given character's arm there.
 *
 * Conventions follow `writePose`: scale, then roll (`rot`, negated), pitch
 * (`rotX`), yaw (`rotY`), about the shoulder. World x right, y up, z toward the
 * viewer; `side` is +1 for the near arm (screen right), -1 for the far.
 */
import * as THREE from 'three';
import { artEuler, artToWorld } from './build.js';
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** How far a part extends from its centre along the world direction `dir`. */
function support(p, dir) {
    // The direction in the part's own axes, where its size is stated.
    const l = dir.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(artEuler(p.rot)).invert());
    const [a, b, c] = p.size;
    switch (p.shape) {
        case 'box': return Math.abs(a * l.x) + Math.abs(b * l.y) + Math.abs(c * l.z);
        case 'capsule': return Math.abs(l.y) * b / 2 + Math.hypot(a * l.x, a * l.y, c * l.z);
        case 'torus': return (a + b) * Math.hypot(l.x, l.y) + b * Math.abs(l.z);
        case 'cone':
        case 'cylinder': return Math.hypot(a * l.x, b / 2 * l.y, c * l.z);
        default: return Math.hypot(a * l.x, b * l.y, c * l.z);
    }
}
/**
 * The points of a part that could be the hand: a capsule's two ends, and for
 * anything else the spot halfway from its centre to its surface, going away
 * from the shoulder.
 */
function handPoints(p, pivot) {
    const at = artToWorld(p.at);
    if (p.shape === 'capsule') {
        const half = new THREE.Vector3(0, p.size[1] / 2, 0).applyEuler(artEuler(p.rot));
        return [at.clone().add(half), at.clone().sub(half)];
    }
    const dir = at.clone().sub(pivot).normalize();
    return [at.addScaledVector(dir, support(p, dir) / 2)];
}
export function armRig(spec, layer) {
    const layers = spec.body3d?.layers;
    const arm = layers?.[layer];
    if (!arm)
        throw new Error(`${spec.slug} has no 3D ${layer}`);
    const side = layer === 'nearArm' ? 1 : -1;
    const pivot = artToWorld(arm.pivot);
    const hand = new THREE.Vector3();
    for (const part of arm.parts) {
        for (const p of handPoints(part, pivot)) {
            p.sub(pivot);
            if (p.lengthSq() > hand.lengthSq())
                hand.copy(p);
        }
    }
    const front = new THREE.Vector3(0, 0, 1);
    const chest = Math.max(0, ...[layers.torso, layers.torsoFront].flatMap((l) => l?.parts ?? []).map((p) => p.at[2] + support(p, front)));
    return { side, pivot, hand, rho: Math.atan2(side * hand.x, -hand.y) * R2D, length: hand.length(), chest, broad: arm.art !== undefined };
}
/** An arm drawn lying along x lengthens along x; a hanging one along y. */
const alongX = (rig) => Math.abs(rig.rho) > 45;
/** The rest arm after a stretch, and its angle from straight down in the art's plane. */
function stretched(rig, q) {
    const { x, y, z } = rig.hand;
    // `writePose` scales depth with width, so z goes wherever x goes.
    const v = alongX(rig) ? new THREE.Vector3(x * q, y, z * q) : new THREE.Vector3(x, y * q, z);
    return { v, rho: Math.atan2(rig.side * v.x, -v.y) * R2D };
}
/** The scale that makes the arm `len` long. Only one axis scales, so it is not simply a ratio. */
function scaleFor(rig, len) {
    const { x, y, z } = rig.hand;
    const grow = alongX(rig) ? x * x + z * z : y * y;
    const keep = rig.length * rig.length - grow;
    return Math.sqrt(Math.max(0, len * len - keep) / grow);
}
const withStretch = (rig, pose, q) => q === 1 ? pose : alongX(rig) ? { ...pose, sx: q } : { ...pose, sy: q };
/** The pose that puts this arm where `key` says. */
export function armPose(rig, key, crossing = false) {
    if (key === 'rest')
        return {};
    // Judged by the arm against the chest it has to get round, not by character.
    if (key.stubby && rig.length < 0.5 * rig.chest)
        return armPose(rig, key.stubby);
    if (key.broad && rig.broad)
        return armPose(rig, key.broad, true);
    const { side } = rig;
    // A wing reads by its width; drawn out long it reads as a stick again.
    const longest = rig.broad ? 1.15 : 1.5;
    const lift = key.lift ?? 0;
    let slide = key.slide ?? 0;
    // A wing crossing the front starts from the same depth on both sides, as a
    // reach does: the far one's shoulder sits well behind the chest.
    if (crossing)
        slide += Math.max(0, 0.35 * rig.chest - rig.pivot.z);
    if (!('reach' in key)) {
        const q = Math.min(key.stretch ?? 1, longest);
        // Turning from the arm's own rest angle makes `out` mean the same on every character.
        return withStretch(rig, {
            rot: -side * ((key.out ?? 0) - stretched(rig, q).rho),
            rotX: -(key.fwd ?? 0),
            rotY: -side * (key.across ?? 0),
            y: -lift,
            z: slide,
        }, q);
    }
    const [s, up, front] = key.reach;
    const target = new THREE.Vector3(side * s, rig.pivot.y + up, rig.chest + front);
    // Shoulders sit at different depths (one arm is drawn behind the body), so
    // bring them forward to a common floor before aiming.
    const shoulder = rig.pivot.clone().add(new THREE.Vector3(0, lift, slide));
    shoulder.z = Math.max(shoulder.z, 0.35 * rig.chest);
    const to = target.sub(shoulder);
    const dist = to.length();
    const u = to.normalize();
    const q = clamp(scaleFor(rig, dist), 0.8, longest);
    const { v, rho } = stretched(rig, q);
    // A short arm takes the shoulder with it, but not so far that it detaches.
    shoulder.addScaledVector(u, clamp(dist - v.length(), 0, 12));
    // Once rolled to hang straight, the arm still leans `lean` forward if its
    // hand is drawn off the shoulder's depth; pitch only the rest of the way.
    const lean = Math.atan2(v.z, Math.hypot(v.x, v.y));
    const fwd = Math.acos(clamp(-u.y, -1, 1));
    const across = Math.abs(Math.sin(fwd)) < 1e-6 ? 0 : Math.atan2(-side * u.x, u.z);
    return withStretch(rig, {
        x: shoulder.x - rig.pivot.x,
        y: rig.pivot.y - shoulder.y,
        z: shoulder.z - rig.pivot.z,
        rot: side * rho,
        rotX: -(fwd - lean) * R2D,
        rotY: -side * across * R2D,
    }, q);
}
//# sourceMappingURL=arms.js.map