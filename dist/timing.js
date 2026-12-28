import { inlineStylesBlocked } from './csp.js';
const round = (n) => Math.round(n * 1000) / 1000;
export function poseToTransform(p) {
    const { x = 0, y = 0, rot = 0, rotY = 0, sx = 1, sy = 1 } = p;
    const parts = [];
    if (x || y)
        parts.push(`translate(${round(x)}px,${round(y)}px)`);
    if (rot)
        parts.push(`rotate(${round(rot)}deg)`);
    if (rotY)
        parts.push(`rotateY(${round(rotY)}deg)`);
    if (sx !== 1 || sy !== 1)
        parts.push(`scale(${round(sx)},${round(sy)})`);
    return parts.length > 0 ? parts.join(' ') : 'none';
}
export function composePoses(poses) {
    const out = { x: 0, y: 0, rot: 0, rotY: 0, sx: 1, sy: 1, rotX: 0, z: 0 };
    for (const p of poses) {
        out.x += p.x ?? 0;
        out.y += p.y ?? 0;
        out.rot += p.rot ?? 0;
        out.rotY += p.rotY ?? 0;
        out.sx *= p.sx ?? 1;
        out.sy *= p.sy ?? 1;
        out.rotX += p.rotX ?? 0;
        out.z += p.z ?? 0;
    }
    return out;
}
export const STOP_EASE = 200;
export function fadePose(p, w) {
    return {
        x: (p.x ?? 0) * w, y: (p.y ?? 0) * w, z: (p.z ?? 0) * w,
        rot: (p.rot ?? 0) * w, rotX: (p.rotX ?? 0) * w, rotY: (p.rotY ?? 0) * w,
        sx: 1 + ((p.sx ?? 1) - 1) * w, sy: 1 + ((p.sy ?? 1) - 1) * w,
    };
}
export function reportAll(ends, how, gone) {
    for (let i = 0; i < ends.length && !gone(); i++) {
        let ok = false;
        try {
            ends[i](how);
            ok = true;
        }
        finally {
            if (!ok)
                reportAll(ends.slice(i + 1), how, gone);
        }
    }
}
function magnitude(p) {
    return (Math.abs(p.x ?? 0) +
        Math.abs(p.y ?? 0) +
        Math.abs(p.rot ?? 0) * 0.6 +
        Math.abs(p.rotY ?? 0) * 0.25 +
        Math.abs((p.sx ?? 1) - 1) * 40 +
        Math.abs((p.sy ?? 1) - 1) * 40 +
        Math.abs(p.rotX ?? 0) * 0.6 +
        Math.abs(p.z ?? 0));
}
function peakOf(poses) {
    let best = poses[0] ?? {};
    let bestMag = -1;
    for (const p of poses) {
        const m = magnitude(p);
        if (m > bestMag) {
            bestMag = m;
            best = p;
        }
    }
    return best;
}
function counter(v, ratio, cap, k) {
    const c = Math.min(Math.abs(v) * ratio, cap) * k;
    return v > 0 ? -c : v < 0 ? c : 0;
}
function anticipationPose(peak, k) {
    const up = Math.max(0, -(peak.y ?? 0));
    return {
        x: counter(peak.x ?? 0, 0.16, 6, k),
        y: (up * 0.14 + 2.4) * k,
        rot: counter(peak.rot ?? 0, 0.18, 10, k),
        rotY: counter(peak.rotY ?? 0, 0.1, 12, k),
        sx: 1 + 0.1 * k,
        sy: 1 - 0.13 * k,
        rotX: counter(peak.rotX ?? 0, 0.18, 10, k),
        z: counter(peak.z ?? 0, 0.16, 6, k),
    };
}
function settleBeats(k) {
    return [
        [0, { y: 2 * k, sx: 1 + 0.13 * k, sy: 1 - 0.16 * k }],
        [0.42, { y: -1.6 * k, sx: 1 - 0.07 * k, sy: 1 + 0.09 * k }],
        [0.74, { sx: 1 + 0.03 * k, sy: 1 - 0.04 * k }],
        [1, {}],
    ];
}
export function actionStops(a) {
    const ant = Math.max(0, Math.min(1, a.anticipation ?? 0.8));
    const set = Math.max(0, Math.min(1, a.settle ?? 0.8));
    const antT = ant > 0 ? (a.antTime ?? 0.18) : 0;
    const setT = set > 0 ? (a.settleTime ?? 0.26) : 0;
    const actStart = antT;
    const actEnd = 1 - setT;
    const stops = new Map();
    stops.set(0, {});
    if (ant > 0)
        stops.set(antT, anticipationPose(peakOf(a.poses), ant));
    const n = a.poses.length;
    a.poses.forEach((p, i) => {
        const t = n === 0 ? actEnd : actStart + (actEnd - actStart) * ((i + 1) / (n + 1));
        stops.set(t, p);
    });
    if (set > 0) {
        for (const [local, pose] of settleBeats(set))
            stops.set(actEnd + setT * local, pose);
    }
    stops.set(1, stops.get(1) ?? {});
    return [...stops.entries()].sort((l, r) => l[0] - r[0]);
}
export function buildAction(name, a) {
    const body = actionStops(a)
        .map(([t, p]) => {
        const nearRest = Math.abs(p.rot ?? 0) <= 10 && Math.abs(p.x ?? 0) <= 2 && Math.abs(p.y ?? 0) <= 2;
        return `${round(t * 100)}%{transform:${poseToTransform(p)}${nearRest ? ';animation-composition:add' : ''}}`;
    })
        .join('');
    return {
        css: `@keyframes ${name}{${body}}`,
        animation: `${name} ${round(a.dur)}s ${a.ease ?? 'ease-in-out'} 1`,
    };
}
export function styleRootOf(node) {
    const root = node.getRootNode();
    if (root.nodeType === 9)
        return root;
    if (root.nodeType === 11 && 'host' in root)
        return root;
    return node.ownerDocument;
}
const adopted = new WeakMap();
export function styleLive(root, style) {
    const sheet = adopted.get(style);
    return sheet ? root.adoptedStyleSheets.includes(sheet) : style.getRootNode() === root;
}
export function appendStyle(root, css, attr, value = '') {
    const isDoc = root.nodeType === 9;
    const doc = (isDoc ? root : root.ownerDocument);
    const style = doc.createElement('style');
    style.setAttribute(attr, value);
    style.textContent = css;
    const Sheet = doc.defaultView?.CSSStyleSheet;
    if (Sheet && root.adoptedStyleSheets && inlineStylesBlocked(doc)) {
        const sheet = new Sheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        adopted.set(style, sheet);
        return style;
    }
    ;
    (isDoc ? (doc.head ?? doc.documentElement) : root).appendChild(style);
    return style;
}
const injected = new WeakMap();
export function ensureAction(root, name, a) {
    let names = injected.get(root);
    if (!names)
        injected.set(root, (names = new Map()));
    const hit = names.get(name);
    if (hit && styleLive(root, hit.style))
        return hit.animation;
    const { css, animation } = buildAction(name, a);
    names.set(name, { animation, style: appendStyle(root, css, 'data-pixel-wizards-action', name) });
    return animation;
}
