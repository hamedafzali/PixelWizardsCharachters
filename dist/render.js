import { resolveEmotion } from './emotions.js';
import { VISEMES } from './visemes.js';
import { sanitizeFrame } from './validate.js';
import { clampFrame } from './interpolate.js';
import { eyeWidenScale, eyeWidenTransform, faceMark } from './draw.js';
import { poseToTransform } from './timing.js';
import { validSize } from './validate.js';
import { defaultFrame } from './types.js';
import { resolveMotion } from './motion.js';
import { restState } from './rest.js';
const MOUTHS = {
    soft: { curve: 0.6, open: 0, w: 1 },
    big: { curve: 1, open: 0.7, w: 1.25 },
    grin: { curve: 1.1, open: 1.1, w: 1.45 },
    frown: { curve: -1.25, open: 0, w: 1.05 },
    o: { curve: 0, open: 1, w: 1 },
    smirk: { curve: 1.15, open: 0, w: 1.4 },
    wavy: { curve: 0, open: 0, w: 1.3 },
    tiny: { curve: 0.35, open: 0, w: 0.55 },
    yawn: { curve: -0.1, open: 0.95, w: 0.7 },
    side: { curve: 0.55, open: 0, w: 0.6, skew: 0.4, dx: 5 },
};
export const mouthSize = (spec) => Math.max(1, Math.min(1.45, spec.eyes.r * 0.115));
function drawExpression(mouth, viseme, mouthOpen, e) {
    const m = MOUTHS[e.mouth] ?? MOUTHS.soft;
    const k = Math.max(0, Math.min(1, e.intensity));
    const s = e.size ?? 1;
    const silent = !e.speaking && mouthOpen <= 0 && !viseme.closed && viseme.o <= 0.05;
    const closed = viseme.closed === true;
    const curve = MOUTHS.soft.curve + (m.curve - MOUTHS.soft.curve) * k;
    const openness = closed ? 0 : silent ? m.open * k : Math.max(viseme.o, mouthOpen);
    const speechW = (viseme.w ?? 1) / (viseme.r ?? 1);
    const hw = 9.5 * s * (silent ? m.w : speechW * (1 + (m.w - 1) * 0.4)) * (closed ? 0.8 : 1);
    const cx = mouth.cx + (silent ? (m.dx ?? 0) * s : 0);
    const amp = 7 * s * (closed ? 0.5 : 1);
    const lift = curve * amp * 0.5;
    const skew = (m.skew ?? 0) * amp * k;
    const ly = mouth.cy - lift + skew * 0.5;
    const ry = mouth.cy - lift - skew * 0.5;
    const mid = mouth.cy + lift;
    const h = openness * 13 * s;
    const q = (m2) => 2 * m2 - (ly + ry) / 2;
    const L = cx - hw;
    const R = cx + hw;
    const ink = mouth.color;
    const round = (viseme.r ?? 1) > 1 || (silent && (e.mouth === 'o' || e.mouth === 'yawn'));
    if (mouth.beak) {
        const bw = Math.max(hw, 7 * s) * 1.3;
        const bl = cx - bw;
        const br = cx + bw;
        const gap = openness * 14;
        const line = `Q ${cx} ${q(mid)} ${br} ${ry}`;
        const back = `Q ${cx} ${q(mid)} ${bl} ${ly}`;
        let out = '';
        if (gap > 0.5) {
            out +=
                `<path d="M${bl} ${ly} ${line} Q ${cx} ${q(mid + gap + 3)} ${bl} ${ly} Z" fill="#6b1d12"/>` +
                    (viseme.tongue ? `<ellipse cx="${cx}" cy="${mid + gap * 0.55}" rx="${bw * 0.34}" ry="${gap * 0.25}" fill="#ff7a95"/>` : '') +
                    `<path d="M${bl} ${ly} Q ${cx} ${q(mid + gap)} ${br} ${ry} Q ${cx} ${q(mid + gap + 7 * s)} ${bl} ${ly} Z" fill="#e58600" stroke="#8a4a00" stroke-width="1.4" stroke-linejoin="round"/>`;
        }
        else {
            out += `<path d="M${bl} ${ly} ${line} Q ${cx} ${q(mid + 6 * s)} ${bl} ${ly} Z" fill="#e58600" stroke="#8a4a00" stroke-width="1.4" stroke-linejoin="round"/>`;
        }
        return (out +
            `<path d="M${bl} ${ly} Q ${cx} ${mouth.cy - 16 * s} ${br} ${ry} ${back} Z" fill="#ffb51f" stroke="#8a4a00" stroke-width="1.6" stroke-linejoin="round"/>`);
    }
    if (round && !closed) {
        const rx = 6 * s * (silent && e.mouth === 'yawn' ? 0.85 : 1);
        const hh = (2.5 + openness * 6) * s;
        return (`<ellipse cx="${cx}" cy="${mouth.cy + hh * 0.35}" rx="${rx}" ry="${hh}" fill="${ink}"/>` +
            `<ellipse cx="${cx}" cy="${mouth.cy + hh * 0.8}" rx="${rx * 0.6}" ry="${hh * 0.35}" fill="#ff7a95"/>`);
    }
    if (openness < 0.12) {
        const d = silent && e.mouth === 'wavy'
            ? `M${L} ${mouth.cy + 2} q ${hw / 4} ${-7 * s} ${hw / 2} 0 t ${hw / 2} 0 t ${hw / 2} 0 t ${hw / 2} -2`
            : `M${L} ${ly} Q ${cx} ${q(mid)} ${R} ${ry}`;
        return `<path d="${d}" stroke="${ink}" stroke-width="${(closed ? 4.4 : 3.4) * Math.min(s, 1.2)}" stroke-linecap="round" fill="none"/>`;
    }
    const top = mid - h * 0.15;
    const bottom = mid + h * 0.85;
    const shape = `M${L} ${ly} Q ${cx} ${q(top)} ${R} ${ry} Q ${cx} ${q(bottom)} ${L} ${ly} Z`;
    let out = `<path d="${shape}" fill="${ink}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
    if (h > 5)
        out += `<ellipse cx="${cx}" cy="${bottom - h * 0.24}" rx="${hw * 0.46}" ry="${h * 0.2}" fill="#ff7a95"/>`;
    else if (viseme.tongue)
        out += `<ellipse cx="${cx}" cy="${bottom - h * 0.3}" rx="${hw * 0.4}" ry="${h * 0.25}" fill="#ff7a95"/>`;
    if (viseme.tongue && h > 5)
        out += `<ellipse cx="${cx}" cy="${top + h * 0.3}" rx="${hw * 0.3}" ry="${h * 0.15}" fill="#ff7a95"/>`;
    if (h > 4 && curve > -0.3)
        out += `<path d="M${cx - hw * 0.62} ${(ly + q(top)) / 2 + 0.6} Q ${cx} ${q(top) + 0.6} ${cx + hw * 0.62} ${(ry + q(top)) / 2 + 0.6}" stroke="#fff" stroke-width="2.4" fill="none"/>`;
    return out;
}
export function drawMouth(mouth, viseme, mouthOpen, expression) {
    if (expression)
        return drawExpression(mouth, viseme, mouthOpen, expression);
    const { cx, cy, color, beak } = mouth;
    const o = Math.max(viseme.o, mouthOpen);
    const w = (viseme.w ?? 1) / (viseme.r ?? 1);
    if (beak) {
        const open = viseme.closed ? 0 : 1.5 + o * 14;
        const parts = [
            `<path d="M${cx - 11 * w} ${cy} Q ${cx} ${cy - 6} ${cx + 11 * w} ${cy} Q ${cx} ${cy + 2} ${cx - 11 * w} ${cy} Z" fill="#f19100"/>`,
            `<path d="M${cx - 9 * w} ${cy + 1} Q ${cx} ${cy + 2 + open} ${cx + 9 * w} ${cy + 1} Q ${cx} ${cy + open} ${cx - 9 * w} ${cy + 1} Z" fill="#d97a00"/>`,
        ];
        if (viseme.tongue && o > 0.3) {
            parts.push(`<ellipse cx="${cx}" cy="${cy + 1 + open * 0.45}" rx="${4 * w}" ry="${open * 0.28}" fill="#ff7a95"/>`);
        }
        return parts.join('');
    }
    if (viseme.closed || o < 0.06) {
        const press = viseme.closed === true;
        const half = (press ? 7 : 9) * w;
        return `<path d="M${cx - half} ${cy} Q ${cx} ${cy + (press ? 0.5 : 5)} ${cx + half} ${cy}" stroke="${color}" stroke-width="${press ? 3.6 : 3}" stroke-linecap="round" fill="none"/>`;
    }
    const rx = 9 * w;
    const ry = 2 + o * 7;
    const parts = [
        `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}"/>`,
    ];
    if (viseme.tongue && o > 0.3) {
        parts.push(`<ellipse cx="${cx}" cy="${cy + ry * 0.4}" rx="${rx * 0.5}" ry="${ry * 0.5}" fill="#ff7a95"/>`);
    }
    if (viseme.tuck) {
        parts.push(`<rect x="${cx - rx}" y="${cy}" width="${rx * 2}" height="${ry + 1}" rx="1.5" fill="#f4f4f7" opacity=".9"/>`);
    }
    else if (o > 0.25) {
        parts.push(`<rect x="${cx - rx * 0.86}" y="${cy - ry}" width="${rx * 1.72}" height="${Math.min(ry * 0.7, 3)}" rx="1.2" fill="#fff"/>`);
    }
    return parts.join('');
}
export const CARRIER_ORIGIN = { root: '100px 190px', body: '100px 188px' };
const noPose = () => '';
function styleAttr(...decls) {
    const d = decls.filter(Boolean);
    return d.length ? ` style="${d.join(';')}"` : '';
}
function layerG(cls, layer, inner = '', pose = '') {
    if (!layer && !inner)
        return '';
    const o = layer?.origin;
    const style = styleAttr(o ? `transform-origin:${o[0]}px ${o[1]}px` : '', pose);
    return `<g class="${cls}"${style}>${inner}${layer?.art ?? ''}</g>`;
}
function buildLayers(l, pose = noPose) {
    const ears = layerG('lyr-earL', l.earL, '', pose('earL')) + layerG('lyr-earR', l.earR, '', pose('earR'));
    const head = l.head ? layerG('lyr-head', l.head, ears, pose('head')) : ears;
    const torsoInner = layerG('lyr-tail', l.tail, '', pose('tail')) +
        layerG('lyr-farArm', l.farArm, '', pose('farArm')) +
        layerG('lyr-farLeg', l.farLeg, '', pose('farLeg'));
    const torsoAfter = layerG('lyr-nearLeg', l.nearLeg, '', pose('nearLeg')) +
        layerG('lyr-nearArm', l.nearArm, '', pose('nearArm')) +
        head +
        layerG('lyr-torsoFront', l.torsoFront, '', pose('torsoFront'));
    const o = l.torso?.origin;
    const torsoStyle = styleAttr(o ? `transform-origin:${o[0]}px ${o[1]}px` : '', pose('torso'));
    const torso = `<g class="lyr-torso"${torsoStyle}>` +
        `${torsoInner}${l.torso?.art ?? ''}${torsoAfter}` +
        `</g>`;
    return layerG('lyr-accBack', l.accBack, '', pose('accBack')) + torso + layerG('lyr-accFront', l.accFront, '', pose('accFront'));
}
export function namespaceIds(html, suffix) {
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
        const id = m[1];
        const to = `${id}-${suffix}`;
        html = html
            .split(`id="${id}"`).join(`id="${to}"`)
            .split(`url(#${id})`).join(`url(#${to})`)
            .split(`href="#${id}"`).join(`href="#${to}"`);
    }
    return html;
}
export function renderActorSVG(spec, frame, size = 120, emotions, opts = {}) {
    const svg = buildSVG(spec, frame, size, emotions, opts.motion ?? {});
    const suffix = String(opts.idSuffix ?? '').replace(/[^\w-]/g, '');
    return suffix ? namespaceIds(svg, suffix) : svg;
}
export function renderArtSVG(spec, frame, size = 120, emotions) {
    return buildSVG(spec, frame, size, emotions, null);
}
function buildSVG(spec, frame, size, emotions, motion) {
    const given = { ...defaultFrame(spec.slug), ...sanitizeFrame(frame) };
    given.gaze ?? (given.gaze = { x: 0, y: 0 });
    frame = clampFrame(given);
    size = validSize(size, 120);
    const emotion = resolveEmotion(frame.emotion, emotions);
    const { grads, art, layers, mouth } = spec.render({ emotion, intensity: frame.intensity });
    if (!layers && !art)
        return '';
    const viseme = VISEMES[frame.viseme];
    const mouthMarkup = drawMouth(mouth, viseme, frame.mouthOpen, {
        mouth: emotion.mouth, intensity: frame.intensity, size: mouthSize(spec),
    });
    const mark = faceMark(emotion.mark, spec.eyes.x[0], spec.eyes.x[1], spec.eyes.y, spec.eyes.r);
    const settings = motion && resolveMotion(spec.motion, motion);
    const rest = settings && restState(frame, {
        has: (l) => !!layers?.[l],
        eyeRadius: spec.eyes.r,
        motion: settings,
        posture: spec.posture,
        emotions,
    });
    const pose = (t) => {
        const p = rest?.poses[t];
        const tf = p ? poseToTransform(p) : 'none';
        return tf === 'none' ? '' : `transform:${tf}`;
    };
    const shadow = layers ? layerG('lyr-shadow', layers.shadow, '', pose('shadow')) : '';
    const inner = layers ? buildLayers(layers, pose) : art;
    let body = `${shadow}<g class="rig-root"${carrier('root', pose)}><g class="rig-body"${carrier('body', pose)}>` +
        `<g class="rig-mood">${inner}</g></g></g>`;
    let defs = grads;
    let mouthAttr = ' class="mouthG"';
    if (rest) {
        body = bakeFace(body, rest, emotion.wide * Math.max(0, Math.min(1, frame.intensity)));
        defs = bakeShade(grads, rest.shade * (settings.depth ? settings.depth.shade : 0));
        if (rest.faceX)
            mouthAttr += styleAttr(`transform:translate(${rest.faceX.toFixed(3)}px,0px)`);
    }
    const mounted = body.replace('<g id="mouthG"></g>', `<g id="mouthG"${mouthAttr}>${mouthMarkup}</g>${mark}`);
    const flip = frame.facing === 'left' ? ' transform="scale(-1,1) translate(-200,0)"' : '';
    return (`<svg width="${size}" height="${size}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" ` +
        `style="--lidfill:${spec.lidColor}" data-character="${spec.slug}">` +
        `<defs>${defs}</defs>` +
        `<g class="rig-flip"${flip}>${mounted}</g>` +
        `</svg>`);
}
function carrier(t, pose) {
    const tf = pose(t);
    return tf ? styleAttr(`transform-origin:${CARRIER_ORIGIN[t]}`, tf) : '';
}
function bakeFace(svg, rest, wide) {
    const { iris, browY, faceX } = rest;
    if (iris.x || iris.y) {
        svg = svg.split('<g class="iris"').join(`<g class="iris" style="transform:translate(${iris.x}px,${iris.y}px)"`);
    }
    if (browY || faceX) {
        const slide = faceX ? `translateX(${faceX.toFixed(3)}px) ` : '';
        svg = svg.split('<g class="browsG"').join(`<g class="browsG" style="transform:${slide}translateY(${browY}px)"`);
    }
    if (faceX) {
        const s = eyeWidenScale(wide);
        svg = svg.replace(/<g class="eyeG" data-cx="([^"]*)" data-cy="([^"]*)"(?: transform="[^"]*")?( data-shut="1")?>/g, (tag, cx, cy, shut) => {
            const x = Number(cx);
            const y = Number(cy);
            if (!Number.isFinite(x) || !Number.isFinite(y))
                return tag;
            return `<g class="eyeG" data-cx="${cx}" data-cy="${cy}" transform="translate(${faceX.toFixed(3)} 0) ${eyeWidenTransform(x, y, s)}"${shut ?? ''}>`;
        });
    }
    return svg;
}
function bakeShade(defs, amount) {
    const v = Math.round(amount * 100) / 100;
    if (v === 0)
        return defs;
    return defs.replace(/<radialGradient\b[^>]*>/g, (tag) => {
        const m = /\scx="([^"]*)"/.exec(tag);
        if (!m)
            return tag.replace('<radialGradient', `<radialGradient cx="${(50 - v).toFixed(2)}%"`);
        const pct = /^(-?[\d.]+)%$/.exec(m[1] ?? '');
        return pct ? tag.replace(m[0], ` cx="${(Number(pct[1]) - v).toFixed(2)}%"`) : tag;
    });
}
