import * as THREE from 'three';
import { artEuler, artToWorld } from './build.js';
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
function support(p, dir) {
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
    return { side, pivot, hand, rho: Math.atan2(side * hand.x, -hand.y) * R2D, length: hand.length(), chest, broad: arm.art !== undefined, drop: spec.clapDrop, meetDrop: spec.meetDrop, reach: layer === 'nearArm' ? spec.armReach : undefined, under: layer === 'farArm' && spec.armReach !== undefined };
}
const alongX = (rig) => Math.abs(rig.rho) > 45;
function stretched(rig, q) {
    const { x, y, z } = rig.hand;
    const v = alongX(rig) ? new THREE.Vector3(x * q, y, z * q) : new THREE.Vector3(x, y * q, z);
    return { v, rho: Math.atan2(rig.side * v.x, -v.y) * R2D };
}
function scaleFor(rig, len) {
    const { x, y, z } = rig.hand;
    const grow = alongX(rig) ? x * x + z * z : y * y;
    const keep = rig.length * rig.length - grow;
    return Math.sqrt(Math.max(0, len * len - keep) / grow);
}
const withStretch = (rig, pose, q) => q === 1 ? pose : alongX(rig) ? { ...pose, sx: q } : { ...pose, sy: q };
export function boundArm(rig, pose) {
    const { reach } = rig;
    if (reach === undefined)
        return pose;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const out = { ...pose };
    if (out.rot !== undefined)
        out.rot = Math.max(-reach, out.rot);
    if (out.rotX !== undefined)
        out.rotX = clamp(out.rotX, -reach, reach);
    if (out.rotY !== undefined)
        out.rotY = clamp(out.rotY, -reach, reach);
    if (out.sx !== undefined)
        out.sx = Math.min(out.sx, 1.05);
    if (out.sy !== undefined)
        out.sy = Math.min(out.sy, 1.05);
    if (out.y !== undefined)
        out.y = Math.max(out.y, 0);
    if (out.rot !== undefined && out.rot < -25) {
        const swing = clamp((-pose.rot - 83) / 28, 0, 1);
        Object.assign(out, { x: 10, y: 8, z: -3, rot: Math.max(out.rot, -48) + 20 * swing, rotX: -40, rotY: -10 - 25 * swing });
    }
    return out;
}
export function boundKey(rig, key) {
    if (!rig.under || key === 'rest')
        return key;
    if ('reach' in key) {
        const [s, up, front] = key.reach;
        return { ...key, reach: [Math.max(s, 24), Math.min(up, -18), Math.min(front, -6)] };
    }
    return { ...key, out: Math.min(key.out ?? 0, 70), lift: Math.min(key.lift ?? 0, 6), stretch: Math.min(key.stretch ?? 1, 1.15) };
}
export function armPose(rig, key) {
    return aim(rig, key);
}
function aim(rig, key, crossing = false, meet = key !== 'rest' && 'meet' in key && key.meet === true) {
    if (key === 'rest')
        return {};
    if (key.stubby && rig.length < 0.5 * rig.chest)
        return aim(rig, key.stubby, false, meet);
    if (key.broad && rig.broad)
        return aim(rig, key.broad, true, meet);
    const { side } = rig;
    const longest = rig.broad ? 1.15 : 1.5;
    const lift = key.lift ?? 0;
    const low = 'low' in key && key.low === true ? rig.drop ?? 0 : 0;
    const down = meet ? Math.max(0, (rig.meetDrop ?? 0) - low) : 0;
    let slide = key.slide ?? 0;
    if (crossing)
        slide += Math.max(0, 0.35 * rig.chest - rig.pivot.z);
    if (!('reach' in key)) {
        const q = Math.min(key.stretch ?? 1, longest);
        return withStretch(rig, {
            rot: -side * ((key.out ?? 0) - stretched(rig, q).rho),
            rotX: -(key.fwd ?? 0),
            rotY: -side * (key.across ?? 0),
            y: down - lift,
            z: slide,
        }, q);
    }
    const [s, up, front] = key.reach;
    const target = new THREE.Vector3(side * s, rig.pivot.y + up - (key.low ? rig.drop ?? 0 : 0) - down, rig.chest + front);
    const shoulder = rig.pivot.clone().add(new THREE.Vector3(0, lift, slide));
    shoulder.z = Math.max(shoulder.z, 0.35 * rig.chest);
    const to = target.sub(shoulder);
    const dist = to.length();
    const u = to.normalize();
    const q = clamp(scaleFor(rig, dist), 0.8, longest);
    const { v, rho } = stretched(rig, q);
    shoulder.addScaledVector(u, clamp(dist - v.length(), 0, 12));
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
