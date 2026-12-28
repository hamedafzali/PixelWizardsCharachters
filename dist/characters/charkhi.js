import { eyes, brows } from '../draw.js';
import { clapBeats } from '../gestures.js';
import { CHARKHI_SCULPT, CHARKHI_TONE } from './charkhi3d.js';
const EDGE = 'stroke="#6e1f06" stroke-width="1.5" stroke-linejoin="round"';
function wheel(cx) {
    const bolts = [0, 72, 144, 216, 288]
        .map((a) => `<circle cx="${cx}" cy="166.5" r="1.3" fill="#4a515b" transform="rotate(${a} ${cx} 172)"/>`)
        .join('');
    return (`<circle cx="${cx}" cy="172" r="19" fill="#2b2d33" stroke="#111216" stroke-width="1.5"/>` +
        `<circle cx="${cx}" cy="172" r="14.5" fill="none" stroke="#50545d" stroke-width="1.5"/>` +
        `<circle cx="${cx}" cy="172" r="10" fill="url(#chM)" stroke="#4a515b" stroke-width="1.2"/>` +
        bolts +
        `<circle cx="${cx}" cy="172" r="2.8" fill="#4a515b"/>` +
        `<path d="M${cx - 22} 170C${cx - 22} 142 ${cx + 22} 142 ${cx + 22} 170" fill="none" stroke="#6e1f06" stroke-width="7" stroke-linecap="round"/>` +
        `<path d="M${cx - 22} 170C${cx - 22} 142 ${cx + 22} 142 ${cx + 22} 170" fill="none" stroke="#d2481a" stroke-width="4" stroke-linecap="round"/>`);
}
const headlight = (cx) => `<ellipse cx="${cx}" cy="140" rx="7" ry="8" fill="#ffe27a" stroke="#6e1f06" stroke-width="2"/>` +
    `<circle cx="${cx - 2}" cy="137" r="2.4" fill="#fff"/>`;
const antenna = (x0, y0, xc, yc, tx, ty) => `<path d="M${x0} ${y0} Q${xc} ${yc} ${tx} ${ty}" stroke="#3f454e" stroke-width="3.6" stroke-linecap="round" fill="none"/>` +
    `<circle cx="${tx}" cy="${ty}" r="5.5" fill="#ea5220" ${EDGE}/>` +
    `<circle cx="${tx - 1.7}" cy="${ty - 1.8}" r="1.7" fill="#fff" opacity=".85"/>`;
const sculptedTaps = (side) => clapBeats({ rot: -12 * side }, { rot: 0 }).map((pose, i) => {
    const deg = [undefined, 62, undefined, 70, undefined, 66, 44][i];
    return deg === undefined ? pose : { rot: deg * side, sx: 1.09, sy: 1.09 };
});
export const charkhi = {
    slug: 'charkhi', name: 'Charkhi', role: 'Roads',
    eyes: { x: [76, 124], y: 104, r: 13 }, lidColor: '#e1f5fe', browColor: '#2a2a2a',
    gaits: ['roll'],
    gestureArms: {
        clap: {
            'rig-body': clapBeats({ y: -3, sx: 0.98, sy: 1.03 }, { y: 1, sx: 1.04, sy: 0.96 }),
            'lyr-earL': clapBeats({ rot: -12 }, { rot: 72, sx: 1.09, sy: 1.09 }),
            'lyr-earR': clapBeats({ rot: 12 }, { rot: -72, sx: 1.09, sy: 1.09 }),
        },
    },
    posture: {
        sad: { spine: 2, sink: 1, ears: 18 },
        sleepy: { spine: 1, sink: 2, ears: 10 },
        excited: { spine: -2, ears: -14 },
        happy: { ears: -8 },
        thinking: { ears: 6 },
        surprised: { ears: -16 },
    },
    motion: {
        secondary: {
            layers: {
                earL: { spring: { freq: 5, damping: 0.3 }, limit: 10 },
                earR: { spring: { freq: 5, damping: 0.3 }, limit: 10 },
            },
        },
        body: { lean: { roll: 2 } },
    },
    body3d: {
        gestureArms: {
            clap: { 'lyr-earL': sculptedTaps(1), 'lyr-earR': sculptedTaps(-1) },
        },
        layers: {
            torso: {
                pivot: [100, 148, 0],
                parts: [
                    { shape: 'sphere', at: [100, 122, 0], size: [70, 50, 40], color: '#e64a19' },
                    { shape: 'sphere', at: [100, 108, 24], size: [58, 44, 16], color: '#d6f0fc' },
                    { shape: 'cylinder', at: [62, 172, 8], size: [19, 10, 19], rot: [90, 0, 0], color: '#262626' },
                    { shape: 'cylinder', at: [138, 172, 8], size: [19, 10, 19], rot: [90, 0, 0], color: '#262626' },
                    { shape: 'cylinder', at: [62, 172, 9], size: [9, 10.5, 9], rot: [90, 0, 0], color: '#9aa0a6', noOutline: true },
                    { shape: 'cylinder', at: [138, 172, 9], size: [9, 10.5, 9], rot: [90, 0, 0], color: '#9aa0a6', noOutline: true },
                ],
            },
            earL: {
                pivot: [58, 80, -6],
                parts: [
                    { shape: 'capsule', at: [51, 60, -6], size: [1.5, 40, 1.5], rot: [0, 0, -19], color: '#5a5f66' },
                    { shape: 'sphere', at: [44, 40, -6], size: [5, 5, 5], color: '#e64a19' },
                ],
            },
            earR: {
                pivot: [142, 80, -6],
                parts: [
                    { shape: 'capsule', at: [149, 60, -6], size: [1.5, 40, 1.5], rot: [0, 0, 19], color: '#5a5f66' },
                    { shape: 'sphere', at: [156, 40, -6], size: [5, 5, 5], color: '#e64a19' },
                ],
            },
        },
        face: {
            layer: 'torso',
            center: [100, 122, 0],
            eyes: { z: 39, iris: '#2e4a64' },
            brows: { y: 84, z: 36 },
            mouth: { x: 100, y: 136, z: 44, color: '#7a1f00' },
        },
        shadow: 56,
        sculpt: CHARKHI_SCULPT,
        tone: CHARKHI_TONE,
    },
    render({ emotion, intensity }) {
        const e = eyes(76, 124, 104, 13, 'chIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(76, 124, 84, emotion.brow, '#2a2a2a');
        return {
            grads: `
      <radialGradient id="chB" cx="34%" cy="18%" r="92%"><stop offset="0" stop-color="#ffa17e"/><stop offset=".5" stop-color="#ea5220"/><stop offset="1" stop-color="#a8320f"/></radialGradient>
      <linearGradient id="chG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset="1" stop-color="#a9def8"/></linearGradient>
      <linearGradient id="chM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf2"/><stop offset="1" stop-color="#8b939d"/></linearGradient>
      <radialGradient id="chIris" cx="38%" cy="28%" r="76%"><stop offset="0" stop-color="#5a7a9a"/><stop offset=".55" stop-color="#2e4a64"/><stop offset="1" stop-color="#12202e"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="56" ry="8" fill="#000" opacity=".11"/>` },
                torso: {
                    origin: [100, 148],
                    art: 
                    `<path d="M40 168 C30 168 26 150 30 128 C33 108 42 92 58 80 C72 68 128 68 142 80 ` +
                        `C158 92 167 108 170 128 C174 150 170 168 160 168 Z" fill="url(#chB)" ${EDGE}/>` +
                        `<path d="M38 112C43 100 51 90 62 83C68 80 75 78 82 77" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3.5" stroke-linecap="round"/>` +
                        `<path d="M40 122C37 132 36 142 38 150M160 122C163 132 164 142 162 150" fill="none" stroke="#8a2a0c" stroke-width="1.5" stroke-linecap="round"/>` +
                        `<ellipse cx="100" cy="108" rx="58" ry="44" fill="url(#chG)" stroke="#8a2a0c" stroke-width="3.5"/>` +
                        `<ellipse cx="100" cy="108" rx="54.5" ry="40.5" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>` +
                        `<path d="M54 96C58 86 66 78 78 74" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>` +
                        `<path d="M50 108v-2" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>` +
                        headlight(45) + headlight(155) +
                        `<rect x="86" y="154" width="28" height="7" rx="3.5" fill="#6e1f06"/>` +
                        `<path d="M93 155.5v4M100 155.5v4M107 155.5v4" stroke="#c9ced6" stroke-width="1.6" stroke-linecap="round"/>` +
                        `<rect x="76" y="163" width="48" height="10" rx="5" fill="url(#chM)" stroke="#4a515b" stroke-width="1.5"/>` +
                        wheel(62) + wheel(138) +
                        e + b +
                        `<g id="mouthG"></g>`,
                },
                earL: { origin: [58, 80], art: antenna(58, 80, 50, 55, 44, 40) },
                earR: { origin: [142, 80], art: antenna(142, 80, 150, 55, 156, 40) },
            },
            mouth: { cx: 100, cy: 140, color: '#7a1f00' },
        };
    },
};
