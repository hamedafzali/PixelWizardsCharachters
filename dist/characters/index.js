import { eyes, brows } from '../draw.js';
import { AVA_SCULPT } from './ava3d.js';
import { LAKI_SCULPT, LAKI_TONE } from './laki3d.js';
import { skinTone } from './people-kit.js';
import { mirrored, crossed } from './arm-poses.js';
import { clapBeats } from '../gestures.js';
import { kian } from './kian.js';
import { nova } from './nova.js';
export { kian, nova };
import { dino } from './dino.js';
import { pashmak } from './pashmak.js';
import { khersi } from './khersi.js';
import { boomi } from './boomi.js';
import { tondpa } from './tondpa.js';
import { penguin } from './penguin.js';
import { elephant } from './elephant.js';
import { PENGUIN, ELEPHANT } from './provisional.js';
const ROOZI_LID = { cover: 0.74, line: 0.15 };
function both(s) {
    const m = (p) => [200 - p[0], p[1], p[2]];
    return 'from' in s
        ? [s, { ...s, from: m(s.from), to: m(s.to) }]
        : [s, { ...s, at: m(s.at), rot: -(s.rot ?? 0) }];
}
function ear(side) {
    const x = (v) => 100 + (v - 100) * side;
    return {
        name: side === 1 ? 'earL' : 'earR', color: '#f7902f', cell: 1.1,
        shapes: [
            { from: [x(76), 52, -5], to: [x(67), 36, -4], r: [20, 14.5], flat: 0.56 },
            { from: [x(67), 36, -4], to: [x(55.5), 15, -7], r: [14.5, 2.4], flat: 0.56, k: 5 },
            { from: [x(70), 47, 9], to: [x(65), 37, 7], r: [10.5, 8], flat: 0.75, cut: true, k: 2.5 },
            { from: [x(65), 37, 7], to: [x(60), 27, 1], r: [8, 1.2], flat: 0.75, cut: true, k: 2.5 },
        ],
        paint: [
            { at: [x(68), 38, 8], r: [11.5, 19, 12], rot: -28 * side, color: '#ffd9b8' },
            { at: [x(68), 34, -14], r: [13, 26, 9], rot: -28 * side, color: '#d9650f', soft: 1.5 },
            { at: [x(55), 12, -8], r: [15, 14, 18], color: '#7c3413' },
        ],
    };
}
function leg(side) {
    const x = (v) => 100 + (v - 100) * side;
    const far = side === -1;
    return {
        name: far ? 'farLeg' : 'nearLeg', color: far ? '#e8791c' : '#f7902f', cell: 1.5,
        join: { to: 'torso', at: [x(118), 156, 6], r: 24 },
        shapes: [
            { at: [x(122), 161, 4], r: [16, 15, 19] },
            { at: [x(122), 178, 14], r: [12.5, 8.5, 16], k: 5 },
            { at: [x(114), 180, 27], r: [4.4, 4.6, 5], k: 2.4 },
            { at: [x(122), 180, 30], r: [4.6, 4.8, 5], k: 2.4 },
            { at: [x(130), 180, 27], r: [4.4, 4.6, 5], k: 2.4 },
        ],
        paint: [
            { at: [x(122), 183, 18], r: [20, 11, 27], color: far ? '#5a240c' : '#7c3413' },
            { at: [x(122), 188, 17], r: [8, 4, 10], color: '#ffd9b8' },
        ],
    };
}
function arm(side) {
    const x = (v) => 100 + (v - 100) * side;
    const far = side === -1;
    const d = far ? -8 : 0;
    return {
        name: far ? 'farArm' : 'nearArm', color: far ? '#e8791c' : '#f7902f', cell: 1.4,
        join: { to: 'torso', at: [x(133), 124, 8 + d], r: 22 },
        shapes: [
            { from: [x(131), 123, 6 + d], to: [x(143), 139, 14 + d], r: [12.5, 6.6] },
            { from: [x(143), 139, 14 + d], to: [x(150), 153, 19 + d], r: [6.4, 8.6], k: 3 },
            { at: [x(150.5), 157, 20 + d], r: [9.4, 8.8, 8.6], k: 4 },
            { at: [x(145.5), 163.5, 23 + d], r: [3.3, 4, 3.6], k: 2 },
            { at: [x(151), 165.5, 24 + d], r: [3.5, 4.2, 3.6], k: 2 },
            { at: [x(156.5), 163, 23 + d], r: [3.3, 4, 3.6], k: 2 },
            { at: [x(142.5), 154, 24 + d], r: [3.2, 3.8, 3.2], k: 1.6 },
        ],
        paint: [{ at: [x(153), 161, 20 + d], r: [16, 17, 18], color: far ? '#5a240c' : '#7c3413' }],
    };
}
export const roozi = {
    gestureArms: {
        clap: mirrored(clapBeats({ rot: -38, y: -4 }, { rot: -68, x: 10, y: -9 })),
        hug: crossed,
        wave: { 'lyr-nearArm': [-124, -96, -128, -98, 0].map((rot) => (rot ? { rot, x: 7, sx: 1.18, sy: 1.18 } : { rot })) },
        point: { 'lyr-nearArm': [-78, -82, -80, 0].map((rot) => (rot ? { rot, x: 6, y: -6, sx: 1.3, sy: 1.3 } : { rot })) },
        highfive: {
            'lyr-nearArm': [-108, -112, -110, -124, -106, 0].map((rot) => (rot ? { rot, x: 10, y: -4, sx: 1.3, sy: 1.3 } : { rot })),
        },
    },
    slug: 'roozi', name: 'Roozi', role: 'Words',
    eyes: { x: [83, 117], y: 74, r: 11 }, lidColor: '#fca750', browColor: '#8a3a12',
    mouths: 'full',
    lipColor: '#f6cfae',
    lid: ROOZI_LID,
    gaits: ['walk'],
    walkStyle: 'weighted',
    motion: { body: { lean: { walk: 0 } } },
    posture: {
        sad: { ears: 34, tail: 5 },
        sleepy: { ears: 20, tail: 10 },
        surprised: { spine: -4, headDrop: -1 },
        proud: { spine: -4, sink: -3, headDrop: -2 },
        excited: { ears: -22, tail: -34 },
        happy: { ears: -12, tail: -22 },
    },
    body3d: {
        layers: {
            tail: {
                pivot: [146, 146, -14],
                parts: [
                    { shape: 'sphere', at: [163, 124, -18], size: [13, 30, 13], rot: [0, 0, 35], color: '#f08a2c' },
                    { shape: 'sphere', at: [177, 103, -16], size: [10, 13, 10], rot: [0, 0, 35], color: '#fff3e3' },
                ],
            },
            farArm: {
                pivot: [62, 126, -12],
                parts: [
                    { shape: 'capsule', at: [56, 140, -12], size: [6.5, 18, 6.5], rot: [0, 0, 23], color: '#d0621a' },
                    { shape: 'sphere', at: [50, 156, -11], size: [7.5, 6, 7], color: '#f2c08c' },
                ],
            },
            farLeg: {
                pivot: [84, 160, -8],
                parts: [{ shape: 'sphere', at: [80, 174, -4], size: [12, 8, 15], color: '#cf5f0e' }],
            },
            torso: {
                pivot: [100, 168, 0],
                parts: [
                    { shape: 'sphere', at: [100, 138, 0], size: [44, 38, 34], color: '#f7902f' },
                    { shape: 'sphere', at: [100, 150, 18], size: [26, 21, 16], color: '#fff3e3' },
                ],
            },
            nearLeg: {
                pivot: [116, 160, 8],
                parts: [{ shape: 'sphere', at: [120, 174, 6], size: [12, 8, 15], color: '#f7902f' }],
            },
            nearArm: {
                pivot: [138, 126, 12],
                parts: [
                    { shape: 'capsule', at: [144, 140, 13], size: [6.5, 18, 6.5], rot: [0, 0, -23], color: '#f7902f' },
                    { shape: 'sphere', at: [150, 156, 14], size: [7.5, 6, 7], color: '#fff3e3' },
                ],
            },
            earL: {
                pivot: [76, 50, -2],
                parts: [
                    { shape: 'cone', at: [70, 36, -4], size: [15, 40, 8], rot: [0, 0, -22], color: '#b4460f' },
                    { shape: 'cone', at: [72, 39, 2], size: [8, 26, 3], rot: [0, 0, -22], color: '#7a2a0c', noOutline: true },
                ],
            },
            earR: {
                pivot: [124, 50, -2],
                parts: [
                    { shape: 'cone', at: [130, 36, -4], size: [15, 40, 8], rot: [0, 0, 22], color: '#b4460f' },
                    { shape: 'cone', at: [128, 39, 2], size: [8, 26, 3], rot: [0, 0, 22], color: '#7a2a0c', noOutline: true },
                ],
            },
            head: {
                pivot: [100, 112, 0],
                parts: [
                    { shape: 'sphere', at: [100, 78, 0], size: [42, 40, 38], color: '#fb9a3e' },
                    { shape: 'cone', at: [58, 88, 6], size: [9, 22, 8], rot: [0, 0, -128], color: '#fb9a3e' },
                    { shape: 'cone', at: [142, 88, 6], size: [9, 22, 8], rot: [0, 0, 128], color: '#fb9a3e' },
                    { shape: 'sphere', at: [100, 95, 28], size: [24, 16, 14], color: '#fff6ea' },
                    { shape: 'sphere', at: [100, 90, 43], size: [6, 4.6, 4], color: '#3a1206' },
                    { shape: 'sphere', at: [98, 88.6, 46.6], size: [1.8, 1.3, 0.6], color: '#ffffff', flat: true, opacity: 0.6, noOutline: true },
                    { shape: 'sphere', at: [73, 91, 27], size: [7.5, 5, 1.2], rot: [0, -42, 0], color: '#fb6f92', flat: true, opacity: 0.45, noOutline: true },
                    { shape: 'sphere', at: [127, 91, 27], size: [7.5, 5, 1.2], rot: [0, 42, 0], color: '#fb6f92', flat: true, opacity: 0.45, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 78, 0],
            eyes: { z: 33, iris: '#5a3418' },
            brows: { y: 58, z: 29 },
            mouth: { x: 100, y: 104, z: 40.5, color: '#4a1608' },
        },
        shadow: 52,
        sculpt: {
            head: {
                meshes: [
                    {
                        name: 'head', color: '#f7902f', cell: 1.6,
                        shapes: [
                            { at: [100, 77, 0], r: [43.5, 37.5, 37] },
                            ...both({ from: [72, 92, 4], to: [53.5, 100.5, 3], r: [15, 3], flat: 0.85, k: 16 }),
                            { from: [100, 98, -14], to: [100, 110, -30], r: [14, 5], flat: 0.8, k: 10 },
                            { from: [100, 96, 24], to: [100, 96, 39], r: [16, 11], k: 7 },
                            ...both({ at: [92.5, 98.5, 40], r: [11, 8, 10.5], k: 5 }),
                            { from: [99, 41, 12], to: [106, 30, 16], r: [7.5, 1], flat: 0.6, k: 5 },
                        ],
                        paint: [
                            { at: [100, 107, 42], r: [27, 20, 36], color: '#fff3e0' },
                            ...both({ at: [67, 103, 8], r: [29, 12.5, 36], rot: 14, color: '#fff3e0' }),
                            { at: [100, 111, 14], r: [30, 15, 34], color: '#fff3e0' },
                            ...both({ at: [72, 90, 31], r: [8, 5, 14], color: '#fb6f92', opacity: 0.42, soft: 2.5 }),
                            { at: [100, 58, -34], r: [9, 30, 26], color: '#e06c16', soft: 3 },
                            { at: [106, 30, 16], r: [6, 8, 8], color: '#ffb25e', soft: 1.5 },
                        ],
                    },
                    {
                        name: 'nose', color: '#3a1206', gloss: 0.5, outline: 0, cell: 0.9,
                        shapes: [{ at: [100, 92, 51.5], r: [6.6, 4.4, 4.8] }, { at: [100, 94.6, 51], r: [3.4, 3.4, 3.6], k: 3 }],
                    },
                ],
                lines: [{
                        name: 'whisker', color: '#c98a5e', r: 0.5,
                        points: [
                            [[83, 97, 48], [70, 96, 45], [54, 92, 35]],
                            [[83, 101, 47], [70, 103, 42], [56, 105, 32]],
                            [[117, 97, 48], [130, 96, 45], [146, 92, 35]],
                            [[117, 101, 47], [130, 103, 42], [144, 105, 32]],
                        ],
                    }],
                jaw: {
                    hinge: [100, 101, 18],
                    meshes: [{
                            name: 'jaw', color: '#fff3e0', cell: 1.2, join: { to: 'head', at: [100, 106, 20], r: 20 },
                            shapes: [
                                { at: [100, 106, 35], r: [13.5, 7.5, 13.5] },
                                { from: [100, 104, 20], to: [100, 106.5, 34], r: [12, 7.5], k: 6 },
                            ],
                        }],
                    inside: [
                        { name: 'throat', color: '#4a1608', outline: 0, cell: 1.5, shapes: [{ at: [100, 105, 31], r: [10.5, 6, 13] }] },
                    ],
                    tongue: [
                        { name: 'tongue', color: '#ff7a95', outline: 0, cell: 1.1, shapes: [{ at: [100, 101.5, 38], r: [6.5, 2.6, 8] }] },
                    ],
                },
            },
            earL: { meshes: [ear(1)] },
            earR: { meshes: [ear(-1)] },
            torso: {
                meshes: [{
                        name: 'torso', color: '#f7902f',
                        shapes: [
                            { at: [100, 147, 0], r: [40, 30, 32] },
                            { at: [100, 124, 0], r: [29, 24, 26], k: 16 },
                        ],
                        paint: [
                            { at: [100, 138, 34], r: [28, 33, 30], color: '#fff3e0', zig: 0.2 },
                            { at: [100, 130, -32], r: [11, 40, 20], color: '#e06c16', soft: 3.5 },
                        ],
                    }],
            },
            nearLeg: { meshes: [leg(1)] },
            farLeg: { meshes: [leg(-1)] },
            nearArm: { meshes: [arm(1)] },
            farArm: { meshes: [arm(-1)] },
            tail: {
                meshes: [{
                        name: 'tail', color: '#f7902f',
                        shapes: [
                            { from: [128, 156, -22], to: [154, 158, -36], r: [9, 17] },
                            { from: [154, 158, -36], to: [173, 139, -44], r: [17, 22], k: 9 },
                            { from: [173, 139, -44], to: [179, 114, -42], r: [22, 17], k: 9 },
                            { from: [179, 114, -42], to: [170, 89, -36], r: [17, 1.8], k: 7 },
                        ],
                        paint: [
                            { at: [175, 92, -38], r: [30, 25, 34], color: '#fff3e0' },
                        ],
                    }],
            },
        },
    },
    render({ emotion, intensity }) {
        const e = eyes(83, 117, 74, 11, 'fxIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes, ROOZI_LID)
            .replace(/(class="lidLo"[^>]*? cy=")[^"]*"/g, `$1${74 + 11 * 1.55}"`);
        const b = brows(83, 117, 58, emotion.brow, '#8a3a12');
        return {
            grads: `
      <radialGradient id="fxH" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#ffe0bd"/><stop offset=".5" stop-color="#fb9a3e"/><stop offset="1" stop-color="#e26a12"/></radialGradient>
      <radialGradient id="fxB" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#ffcb8f"/><stop offset=".55" stop-color="#f7902f"/><stop offset="1" stop-color="#cf5f0e"/></radialGradient>
      <linearGradient id="fxC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#ffe7c9"/></linearGradient>
      <radialGradient id="fxE" cx="50%" cy="24%" r="82%"><stop offset="0" stop-color="#b4460f"/><stop offset="1" stop-color="#732709"/></radialGradient>
      <radialGradient id="fxT" cx="68%" cy="28%" r="82%"><stop offset="0" stop-color="#ffcb8f"/><stop offset="1" stop-color="#e26a12"/></radialGradient>
      <radialGradient id="fxIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#8a5a34"/><stop offset=".6" stop-color="#5a3418"/><stop offset="1" stop-color="#2a1608"/></radialGradient>
      <radialGradient id="coS" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7a2e00" stop-opacity=".2"/></radialGradient>`,
            art: '',
            layers: {
                shadow: {
                    art: `<ellipse cx="100" cy="188" rx="52" ry="8" fill="#000" opacity=".10"/>`,
                },
                tail: {
                    origin: [146, 146],
                    art: `<path d="M136 154C170 164 193 146 190 117C189 104 184 96 175 89C175 102 170 112 160 120C152 128 142 134 132 138Z" fill="url(#fxT)" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>` +
                        `<path d="M175 89C184 96 189 104 190 117C190 122 189 126 188 129L182 120L177 127L174 115L165 118C172 110 175 101 175 89Z" fill="url(#fxC)"/>`,
                },
                farArm: {
                    origin: [62, 126],
                    art: `<g transform="translate(-6 0)"><path d="M70 122C60 118 52 128 48 142L43 154C42 162 48 166 54 164C59 162 60 156 58 152L62 142C66 136 72 130 70 122Z" fill="#d9650f" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>` +
                        `<path d="M57 143L46 141C43 150 40 160 48 164C54 167 60 163 59 157Z" fill="#5a240c"/>` +
                        `<path d="M46 159v5M52 160v5" stroke="#d9650f" stroke-width="1" stroke-linecap="round"/></g>`,
                },
                farLeg: {
                    origin: [84, 160],
                    art: `<path d="M66 162L89 162L89 178L66 178Z" fill="#d9650f"/>` +
                        `<ellipse cx="77" cy="178" rx="14.5" ry="9" fill="#5a240c"/><path d="M71 181v5M78 182v5" stroke="#d9650f" stroke-width="1" stroke-linecap="round"/>`,
                },
                torso: {
                    origin: [100, 168],
                    art: `<path d="M100 102C126 102 141 122 144 142C147 164 130 176 100 176C70 176 53 164 56 142C59 122 74 102 100 102Z" fill="url(#fxB)" stroke="#8f3d10" stroke-width="1.6"/>` +
                        `<path d="M100 112C116 112 128 128 128 146C128 158 124 164 118 166L114 162L108 171L100 165L92 171L86 162L82 166C76 162 72 156 72 146C72 128 84 112 100 112Z" fill="url(#fxC)"/>` +
                        `<path d="M100 102C126 102 141 122 144 142C147 164 130 176 100 176C70 176 53 164 56 142C59 122 74 102 100 102Z" fill="url(#coS)"/>`,
                },
                nearLeg: {
                    origin: [116, 160],
                    art: `<path d="M111 166L134 166L134 178L111 178Z" fill="#ee8226"/>` +
                        `<ellipse cx="123" cy="178" rx="14.5" ry="9" fill="#7c3413"/><path d="M122 182v5M129 181v5" stroke="#f7902f" stroke-width="1" stroke-linecap="round"/>`,
                },
                nearArm: {
                    origin: [138, 126],
                    art: `<path d="M130 122C140 118 148 128 152 142L157 154C158 162 152 166 146 164C141 162 140 156 142 152L138 142C134 136 128 130 130 122Z" fill="url(#fxB)" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>` +
                        `<path d="M143 143L154 141C157 150 160 160 152 164C146 167 140 163 141 157Z" fill="#7c3413"/>` +
                        `<path d="M148 160v5M154 159v5" stroke="#f7902f" stroke-width="1" stroke-linecap="round"/>`,
                },
                earL: {
                    origin: [76, 50],
                    art: `<path d="M60 62C52 44 50 24 55 12C69 16 85 28 95 40Z" fill="url(#fxB)" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>` +
                        `<path d="M55 12C60 14 67 18 72 22L53 29C53 22 53 17 55 12Z" fill="#7c3413"/>` +
                        `<path d="M65 50C61 38 60 31 61 24C70 28 79 35 86 43C78 44 70 46 65 50Z" fill="#ffd9b8"/>`,
                },
                earR: {
                    origin: [124, 50],
                    art: `<path d="M140 62C148 44 150 24 145 12C131 16 115 28 105 40Z" fill="url(#fxB)" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>` +
                        `<path d="M145 12C140 14 133 18 128 22L147 29C147 22 147 17 145 12Z" fill="#7c3413"/>` +
                        `<path d="M135 50C139 38 140 31 139 24C130 28 121 35 114 43C122 44 130 46 135 50Z" fill="#ffd9b8"/>`,
                },
                head: {
                    origin: [100, 112],
                    art: `<path d="M100 37C127 37 141 55 142 74C143 82 150 88 157 95C150 96 146 97 143 100C146 101 147 103 148 105C138 106 132 108 126 111C118 118 110 119 100 119C90 119 82 118 74 111C68 108 62 106 52 105C53 103 54 101 57 100C54 97 50 96 43 95C50 88 57 82 58 74C59 55 73 37 100 37Z" fill="url(#fxH)" stroke="#8f3d10" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M93 41C97 33 101 29 108 26C107 31 108 35 111 39C105 38 99 39 93 41Z" fill="url(#fxH)" stroke="#8f3d10" stroke-width="1.4" stroke-linejoin="round"/><path d="M95 41C99 39 104 38 109 39L108 43L95 44Z" fill="#fb9a3e"/>
      <path d="M43 95C58 92 70 87 80 90C88 91 92 83 100 83C108 83 112 91 120 90C130 87 142 92 157 95C150 96 146 97 143 100C146 101 147 103 148 105C138 106 132 108 126 111C118 118 110 119 100 119C90 119 82 118 74 111C68 108 62 106 52 105C53 103 54 101 57 100C54 97 50 96 43 95Z" fill="url(#fxC)"/>
      <ellipse cx="100" cy="101" rx="20" ry="15" fill="#fff9ee"/>
      <ellipse cx="73" cy="91" rx="8" ry="5" fill="#fb6f92" opacity=".42"/><ellipse cx="127" cy="91" rx="8" ry="5" fill="#fb6f92" opacity=".42"/>
      ${e}
      ${b}
      <path d="M93 91Q100 86.5 107 91Q106 96 100 98.5Q94 96 93 91Z" fill="#3a1206"/><ellipse cx="97.4" cy="90.6" rx="1.9" ry="1.2" fill="#fff" opacity=".55"/>
      <path d="M100 98v4" stroke="#5a2a10" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
      <g id="mouthG"></g>
      <path d="M83 98Q68 96 52 92M83 102Q68 103 54 105" stroke="#c98a5e" stroke-width="1.1" stroke-linecap="round" fill="none"/>
      <path d="M117 98Q132 96 148 92M117 102Q132 103 146 105" stroke="#c98a5e" stroke-width="1.1" stroke-linecap="round" fill="none"/>`,
                },
            },
            mouth: { cx: 100, cy: 104, color: '#4a1608' },
        };
    },
};
const bothArms = (far, near = far) => ({
    'lyr-farArm': far,
    'lyr-nearArm': near.map((p) => ({ ...p, rot: -(p.rot ?? 0), x: -(p.x ?? 0) })),
});
const GESTURE_ARMS = {
    clap: bothArms(clapBeats({ rot: -57, y: -7, sx: 0.88, sy: 0.88 }, { rot: -22, y: -7, sx: 0.88, sy: 0.88 })),
    hug: bothArms([{ rot: 56 }, { rot: 52 }, { rot: -78, y: 1 }, { rot: -82, y: 1 }, { rot: -80, y: 1 }, { rot: -82, y: 1 }, { rot: 0 }], [{ rot: 56 }, { rot: 52 }, { rot: -78, y: -6 }, { rot: -82, y: -6 }, { rot: -80, y: -6 }, { rot: -82, y: -6 }, { rot: 0 }]),
    cheer: bothArms([{ rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 82, x: -4, sx: 1.18, sy: 1.18 }, { rot: 102, x: -4, sx: 1.18, sy: 1.18 }, { rot: 84, x: -4, sx: 1.18, sy: 1.18 }, { rot: 98, x: -4, sx: 1.18, sy: 1.18 }, { rot: 0 }]),
    stretch: bothArms([{ rot: 56, x: -3, sx: 1.08, sy: 1.08 }, { rot: 96, x: -4, sx: 1.18, sy: 1.18 }, { rot: 101, x: -4, sx: 1.18, sy: 1.18 }, { rot: 99, x: -4, sx: 1.18, sy: 1.18 }, { rot: 50 }, { rot: 0 }]),
    highfive: {
        'lyr-nearArm': [-90, -94, -92, -102, -88, 0].map((rot) => (rot ? { rot, x: 4, sx: 1.18, sy: 1.18 } : { rot })),
    },
};
export const ava = {
    slug: 'ava', name: 'Ava', role: 'Conversation',
    eyes: { x: [86, 114], y: 70, r: 10 }, lidColor: '#f4c39c', browColor: '#5b3826',
    mouths: 'full',
    lipColor: '#eaa18c',
    gaits: ['walk', 'fly'],
    stacking: { front: ['farArm', 'nearArm'] },
    gestureArms: GESTURE_ARMS,
    posture: {
        sad: { spine: 6, sink: 2, headDrop: 6, arms: 14 },
        sleepy: { spine: 3, sink: 2, headTilt: 13, arms: 8 },
        excited: { sink: -3, arms: -20 },
        happy: { arms: -9 },
    },
    body3d: {
        layers: {
            farArm: {
                pivot: [79, 117, -8],
                parts: [
                    { shape: 'sphere', at: [78, 119, -8], size: [9, 9, 8], color: '#e0468f' },
                    { shape: 'capsule', at: [70, 134, -8], size: [4.8, 30, 4.8], rot: [0, 0, 28], color: '#e0b089' },
                    { shape: 'sphere', at: [61.5, 151, -8], size: [6.8, 7, 5.5], color: '#e0b089' },
                ],
            },
            farLeg: {
                pivot: [91, 153, -6],
                parts: [
                    { shape: 'capsule', at: [91, 166.5, -6], size: [4.6, 29, 4.6], color: '#e0b089' },
                    { shape: 'sphere', at: [88.5, 183, -2], size: [9, 5.5, 11], color: '#c93a7e' },
                ],
            },
            torso: {
                pivot: [100, 182, 0],
                depth: 17,
                back: '<path d="M60 100H140V175H60Z" fill="url(#avSh)"/>',
                parts: [{ shape: 'cone', at: [100, 131.5, 0], size: [31, 47, 20], color: '#f866ac' }],
            },
            nearLeg: {
                pivot: [109, 153, 6],
                parts: [
                    { shape: 'capsule', at: [109, 166.5, 6], size: [4.6, 29, 4.6], color: '#f4c39c' },
                    { shape: 'sphere', at: [111.5, 183, 10], size: [9, 5.5, 11], color: '#e0468f' },
                ],
            },
            nearArm: {
                pivot: [121, 117, 8],
                parts: [
                    { shape: 'sphere', at: [122, 119, 8], size: [9, 9, 8], color: '#ff86c2' },
                    { shape: 'capsule', at: [130, 134, 8], size: [4.8, 30, 4.8], rot: [0, 0, -28], color: '#f4c39c' },
                    { shape: 'sphere', at: [138.5, 151, 8], size: [6.8, 7, 5.5], color: '#f4c39c' },
                ],
            },
            earL: {
                pivot: [71, 92, -6],
                parts: [
                    { shape: 'sphere', at: [67, 95, -6], size: [12, 12, 10], color: '#52321f' },
                    { shape: 'capsule', at: [66, 114, -10], size: [7, 36, 7], color: '#4a2c1c' },
                ],
            },
            earR: {
                pivot: [129, 92, -6],
                parts: [
                    { shape: 'sphere', at: [133, 95, -6], size: [12, 12, 10], color: '#52321f' },
                    { shape: 'capsule', at: [134, 114, -10], size: [7, 36, 7], color: '#4a2c1c' },
                ],
            },
            head: {
                pivot: [100, 108, 0],
                depth: 35,
                back: '<circle cx="100" cy="67" r="43" fill="url(#avHair)"/>',
                parts: [
                    { shape: 'sphere', at: [100, 68, 0], size: [39, 39, 35], color: '#f9d6b8' },
                    { shape: 'sphere', at: [100, 63, -5], size: [41, 38, 35], color: '#52321f' },
                ],
            },
            torsoFront: {
                pivot: [100, 182, 3],
                depth: 15,
                parts: [{ shape: 'sphere', at: [100, 148, 0], size: [29, 7, 18], color: '#e0468f' }],
            },
        },
        face: {
            layer: 'head',
            center: [100, 68, 0],
            eyes: { z: 33, iris: '#4a2e18' },
            brows: { y: 56, z: 32 },
            mouth: { x: 100, y: 91, z: 32, color: '#b03a4a' },
        },
        shadow: 36,
        tone: skinTone('#96553f', '#5b3826'),
        sculpt: AVA_SCULPT,
    },
    render({ emotion, intensity }) {
        const e = eyes(86, 114, 70, 10, 'avIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(86, 114, 56, emotion.brow, '#5b3826');
        const arm = (side, sleeve, skin) => {
            const x = (dx) => 100 + side * dx;
            return (`<path d="M${x(27)} 125Q${x(34)} 131 ${x(37.5)} 147" stroke="#c98a66" stroke-width="11" stroke-linecap="round" fill="none"/>` +
                `<path d="M${x(22)} 121Q${x(34)} 130 ${x(37.5)} 147" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" fill="none"/>` +
                `<circle cx="${x(38.5)}" cy="151" r="6.8" fill="${skin}"/>` +
                `<ellipse cx="${x(34.5)}" cy="146.5" rx="2.8" ry="4" transform="rotate(${side * 35} ${x(34.5)} 146.5)" fill="${skin}"/>` +
                `<circle cx="${x(21)}" cy="119" r="8.8" fill="${sleeve}"/>` +
                `<path d="M${x(19)} 127Q${x(25)} 130 ${x(29.5)} 124" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`);
        };
        const leg = (side, skin, shoe) => {
            const x = (dx) => 100 + side * dx;
            return (`<path d="M${x(9)} 153V176" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" fill="none"/>` +
                `<path d="M${x(9)} 173V182" stroke="#fdfaf6" stroke-width="10.5" fill="none"/>` +
                `<path d="M${x(2.5)} 186C${x(2)} 179 ${x(7)} 178 ${x(11)} 178.5C${x(18)} 179.5 ${x(22)} 182 ${x(21)} 186Q${x(12)} 189.5 ${x(2.5)} 186Z" fill="${shoe}"/>` +
                `<path d="M${x(5)} 180.5Q${x(10)} 183.5 ${x(14.5)} 180" stroke="${shoe}" stroke-width="2" stroke-linecap="round" fill="none"/>`);
        };
        const tail = (side) => {
            const x = (dx) => 100 + side * dx;
            return (`<circle cx="${x(33)}" cy="95" r="12" fill="url(#avHair)"/>` +
                `<path d="M${x(31)} 89C${x(43)} 94 ${x(43)} 105 ${x(38)} 112C${x(44)} 119 ${x(41)} 129 ${x(30)} 134C${x(32)} 128 ${x(31)} 126 ${x(27)} 123C${x(22)} 117 ${x(22)} 111 ${x(27)} 106C${x(22)} 101 ${x(23)} 93 ${x(31)} 89Z" fill="url(#avHair)"/>` +
                `<path d="M${x(31)} 104Q${x(38)} 102 ${x(42)} 99" stroke="#ff5aa5" stroke-width="4" stroke-linecap="round" fill="none"/>`);
        };
        return {
            grads: `
      <radialGradient id="avS" cx="42%" cy="30%" r="76%"><stop offset="0" stop-color="#ffeede"/><stop offset="1" stop-color="#f4c39c"/></radialGradient>
      <linearGradient id="avHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4230"/><stop offset="1" stop-color="#3a2213"/></linearGradient>
      <linearGradient id="avSh" gradientUnits="userSpaceOnUse" x1="0" y1="108" x2="0" y2="168"><stop offset="0" stop-color="#ff86c2"/><stop offset="1" stop-color="#e0468f"/></linearGradient>
      <radialGradient id="avIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#7a5636"/><stop offset=".6" stop-color="#4a2e18"/><stop offset="1" stop-color="#241407"/></radialGradient>
      <radialGradient id="avCo" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7a3a2a" stop-opacity=".15"/></radialGradient>`,
            art: '',
            layers: {
                shadow: {
                    art: `<ellipse cx="100" cy="189" rx="36" ry="6" fill="#000" opacity=".11"/>`,
                },
                farArm: { origin: [79, 117], art: arm(-1, '#ea59a0', '#e9bb95') },
                farLeg: { origin: [91, 153], art: leg(-1, '#e9bb95', '#c93a7e') },
                torso: {
                    origin: [100, 182],
                    art: `<path d="M92 98H108V114Q100 120 92 114Z" fill="#e8b48e"/>` +
                        `<path d="M80 118C81 111 89 108 100 108S119 111 120 118L120 136L128 151Q100 160 72 151L80 136Z" fill="url(#avSh)"/>` +
                        `<path d="M80 136Q100 141 120 136" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/>` +
                        `<path d="M89 108Q90 118 100 114Q110 118 111 108Q100 113 89 108Z" fill="#fff"/>` +
                        `<g fill="#fff" opacity=".85"><circle cx="90" cy="127" r="2.8"/><circle cx="110" cy="130" r="2.8"/><circle cx="88" cy="141" r="3"/><circle cx="112" cy="141" r="3.2"/></g>`,
                },
                nearLeg: { origin: [109, 153], art: leg(1, '#f4c39c', '#e0468f') },
                nearArm: { origin: [121, 117], art: arm(1, 'url(#avSh)', 'url(#avS)') },
                earL: { origin: [71, 92], art: tail(-1) },
                earR: { origin: [129, 92], art: tail(1) },
                head: {
                    origin: [100, 108],
                    art: `<circle cx="100" cy="68" r="39" fill="url(#avS)"/>
      <path d="M59.5 70c0-27 18-45 40.5-45s40.5 18 40.5 45c0-9-6-15-11-17 2 4 2 7 1 10-5-11-14-17-30.500-17s-25.500 6-30.500 17c-1-3-1-6 1-10-5 2-11 8-11 17z" fill="url(#avHair)"/>
      <circle cx="100" cy="68" r="39" fill="url(#avCo)"/>
      <circle cx="73" cy="44" r="7.5" fill="#ffcf4d"/><circle cx="73" cy="44" r="3.2" fill="#fff2c4"/>
      ${e}
      ${b}
      <ellipse cx="76" cy="83" rx="6.5" ry="4.3" fill="#fb7aa8" opacity=".65"/><ellipse cx="124" cy="83" rx="6.5" ry="4.3" fill="#fb7aa8" opacity=".65"/>
      <path d="M97 78 q3 4 6 0" stroke="#c98a6a" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      <g id="mouthG"></g>`,
                },
                torsoFront: {
                    origin: [100, 182],
                    art: `<path d="M74.5 146L125.5 146L128 151Q100 160 72 151Z" fill="url(#avSh)"/>` +
                        `<path d="M73 151.5Q100 160.5 127 151.5" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
                        `<g fill="#fff" opacity=".85"><circle cx="85" cy="150.5" r="3"/><circle cx="100" cy="151.5" r="3"/><circle cx="115" cy="150.5" r="3.2"/></g>`,
                },
            },
            mouth: { cx: 100, cy: 91, color: '#b03a4a' },
        };
    },
};
export const laki = {
    slug: 'laki', name: 'Laki', role: 'Review',
    eyes: { x: [87, 113], y: 32, r: 10 }, lidColor: '#84e6a0', browColor: '#188a3e',
    crown: 20,
    gaits: ['walk'],
    posture: {
        sad: { spine: 3, sink: 6, headDrop: 0 },
        sleepy: { spine: 2, sink: 7, headDrop: 0, headTilt: 10 },
        excited: { spine: -2, sink: -3, headDrop: -2 },
        surprised: { spine: -3, sink: -2, headDrop: -2 },
        thinking: { spine: 1, headTilt: 12 },
        proud: { headDrop: -3, sink: -5 },
        shy: { headDrop: 2, sink: 3 },
    },
    gestureFallback: ['cheer', 'highfive', 'stretch', 'clap', 'hug'],
    gestureArms: {
        wave: { 'lyr-nearArm': [-124, -98, -128, -100, 0].map((rot) => (rot ? { rot, x: 8, y: -8, sx: 1.3, sy: 1.3 } : { rot })) },
    },
    body3d: {
        layers: {
            farArm: {
                pivot: [60, 154, -16],
                parts: [
                    { shape: 'capsule', at: [56, 159, -16], size: [10, 22, 10], rot: [0, 0, 12], color: '#4ec877' },
                    { shape: 'sphere', at: [52, 170, -14], size: [13, 8, 12], color: '#4ec877' },
                ],
            },
            farLeg: {
                pivot: [80, 146, 14],
                parts: [
                    { shape: 'capsule', at: [78, 160, 16], size: [12, 36, 12], color: '#6ad98c' },
                    { shape: 'sphere', at: [76, 174, 20], size: [15, 8, 15], color: '#6ad98c' },
                ],
            },
            torso: { pivot: [100, 142, 0], parts: [] },
            nearLeg: {
                pivot: [120, 146, 14],
                parts: [
                    { shape: 'capsule', at: [122, 160, 16], size: [12, 36, 12], color: '#84e6a0' },
                    { shape: 'sphere', at: [124, 174, 20], size: [15, 8, 15], color: '#84e6a0' },
                ],
            },
            nearArm: {
                pivot: [140, 154, -16],
                parts: [
                    { shape: 'capsule', at: [144, 159, -16], size: [10, 22, 10], rot: [0, 0, -12], color: '#5fd884' },
                    { shape: 'sphere', at: [148, 170, -14], size: [13, 8, 12], color: '#5fd884' },
                ],
            },
            head: {
                pivot: [100, 78, 10],
                parts: [
                    { shape: 'sphere', at: [100, 37, 14], size: [30, 30, 27], color: '#84e6a0' },
                    { shape: 'capsule', at: [100, 76, 6], size: [15, 46, 13], color: '#6ad98c' },
                ],
            },
            torsoFront: {
                pivot: [100, 142, 0],
                depth: 46,
                parts: [
                    { shape: 'sphere', at: [100, 134, 0], size: [62, 58, 46], color: '#1fa94f' },
                    { shape: 'sphere', at: [100, 128, 10], size: [48, 44, 40], color: '#5fd884' },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 36, 14],
            eyes: { z: 40, iris: '#0e3a1f' },
            brows: { y: 18, z: 34 },
            mouth: { x: 100, y: 50, z: 46, color: '#0f5a29' },
        },
        shadow: 70,
        sculpt: LAKI_SCULPT,
        tone: LAKI_TONE,
    },
    render({ emotion, intensity }) {
        const e = eyes(87, 113, 32, 10, 'lkIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(87, 113, 18, emotion.brow, '#188a3e');
        const leg = (top, x0, x1, w, fill) => `<path d="M${top} 140L${x0} 170" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" fill="none"/>` +
            `<ellipse cx="${x1}" cy="173" rx="${w * 0.62}" ry="8" fill="${fill}"/>` +
            [-1, 0, 1].map((k) => `<ellipse cx="${x1 + k * w * 0.3}" cy="${177.5 - Math.abs(k) * 1.2}" rx="2.4" ry="2" fill="#f4f7d8"/>`).join('');
        return {
            grads: `
      <radialGradient id="lkSh" cx="42%" cy="22%" r="84%"><stop offset="0" stop-color="#7ff0a3"/><stop offset=".55" stop-color="#1fa94f"/><stop offset="1" stop-color="#137a37"/></radialGradient>
      <radialGradient id="lkShIn" cx="42%" cy="22%" r="82%"><stop offset="0" stop-color="#b6f7cc"/><stop offset="1" stop-color="#5fd884"/></radialGradient>
      <radialGradient id="lkH" cx="40%" cy="28%" r="80%"><stop offset="0" stop-color="#c9f7d6"/><stop offset=".6" stop-color="#84e6a0"/><stop offset="1" stop-color="#41c46e"/></radialGradient>
      <radialGradient id="lkIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#2e6b3d"/><stop offset="1" stop-color="#0e3a1f"/></radialGradient>
      <radialGradient id="lkCo" cx="50%" cy="34%" r="64%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0e5a2c" stop-opacity=".2"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="181" rx="70" ry="8" fill="#000" opacity=".11"/>` },
                farArm: { origin: [60, 154], art: leg(60, 53, 52, 20, '#3fb869') },
                nearArm: { origin: [140, 154], art: leg(140, 147, 148, 20, '#4ec877') },
                farLeg: { origin: [80, 146], art: leg(80, 77, 76, 24, '#63d589') },
                nearLeg: { origin: [120, 146], art: leg(120, 123, 124, 24, '#78e09b') },
                torso: { origin: [100, 142], art: '' },
                head: {
                    origin: [100, 78],
                    art: `<path d="M86 54C87 68 84 86 76 104H124C116 86 113 68 114 54Z" fill="#4cc274"/>
      <path d="M87.5 69Q100 73 112.5 69M86 74.5Q100 78.5 114 74.5" stroke="#2f9c56" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M100 7C118 7 129 20 129 36C129 42 132 46 131 52C129 61 117 66 100 66S71 61 69 52C68 46 71 42 71 36C71 20 82 7 100 7Z" fill="url(#lkH)"/><path d="M100 7C118 7 129 20 129 36C129 42 132 46 131 52C129 61 117 66 100 66S71 61 69 52C68 46 71 42 71 36C71 20 82 7 100 7Z" fill="url(#lkCo)"/>
      ${e}
      ${b}
      <ellipse cx="78" cy="46" rx="5.5" ry="3.6" fill="#fb6f92" opacity=".55"/><ellipse cx="122" cy="46" rx="5.5" ry="3.6" fill="#fb6f92" opacity=".55"/>
      <g fill="#2f9c56"><circle cx="96.5" cy="43" r="1.2"/><circle cx="103.5" cy="43" r="1.2"/></g>
      <g id="mouthG"></g>`,
                },
                torsoFront: {
                    origin: [100, 142],
                    art: `<path d="M38 142c0-40 28-66 62-66s62 26 62 66z" fill="url(#lkSh)"/>
      <path d="M84 94H116L126 114L116 134H84L74 114Z" fill="url(#lkShIn)" stroke="#0f6b30" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M68 96L56 112L52 134H74L84 134L74 114L84 94Z" fill="url(#lkShIn)" stroke="#0f6b30" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M132 96L144 112L148 134H126L116 134L126 114L116 94Z" fill="url(#lkShIn)" stroke="#0f6b30" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M84 94L88 79M116 94L112 79" stroke="#0f6b30" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M38 138Q100 130 162 138Q164 150 154 151Q100 160 46 151Q36 150 38 138Z" fill="#a9d65a" stroke="#0f6b30" stroke-width="3" stroke-linejoin="round"/>
      <path d="M58 137V152M79 135V154M100 134V155M121 135V154M142 137V152" stroke="#0f6b30" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M62 101c14-12 62-12 76 0" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round" fill="none"/>`,
                },
            },
            mouth: { cx: 100, cy: 50, color: '#0f5a29' },
        };
    },
};
export const simorgh = {
    slug: 'simorgh', name: 'Simorgh', role: 'Guide',
    eyes: { x: [80, 120], y: 76, r: 11 }, lidColor: '#fbb26a', browColor: '#b45309',
    gaits: ['fly'],
    posture: {
        sad: { spine: 6, tail: 10 },
        sleepy: { sink: 4, tail: 6 },
        proud: { headDrop: -3 },
    },
    body3d: {
        layers: {
            tail: {
                pivot: [100, 132, -16],
                parts: [
                    { shape: 'sphere', at: [54, 152, -18], size: [30, 12, 5], rot: [0, 0, -32], color: '#ef4444' },
                    { shape: 'sphere', at: [74, 162, -17], size: [30, 11, 5], rot: [0, 0, -16], color: '#f97316' },
                    { shape: 'sphere', at: [100, 166, -16], size: [30, 11, 5], color: '#eab308' },
                    { shape: 'sphere', at: [126, 162, -17], size: [30, 11, 5], rot: [0, 0, 16], color: '#22c55e' },
                    { shape: 'sphere', at: [146, 152, -18], size: [30, 12, 5], rot: [0, 0, 32], color: '#3b82f6' },
                ],
            },
            farArm: {
                pivot: [74, 132, -10],
                parts: [
                    { shape: 'sphere', at: [52, 128, -10], size: [24, 13, 8], rot: [0, 0, -20], color: '#fb923c' },
                    { shape: 'sphere', at: [54, 126, -5], size: [17, 9, 3], rot: [0, 0, -20], color: '#fdba74', noOutline: true },
                ],
            },
            torso: {
                pivot: [100, 176, 0],
                parts: [
                    { shape: 'sphere', at: [100, 140, 0], size: [40, 42, 34], color: '#f4820f' },
                    { shape: 'sphere', at: [100, 146, 18], size: [26, 30, 16], color: '#ffe8bd' },
                    { shape: 'capsule', at: [84, 186, 4], size: [2, 8, 2], color: '#d97706' },
                    { shape: 'capsule', at: [116, 186, 4], size: [2, 8, 2], color: '#d97706' },
                ],
            },
            nearArm: {
                pivot: [126, 132, 10],
                parts: [
                    { shape: 'sphere', at: [148, 128, 10], size: [24, 13, 8], rot: [0, 0, 20], color: '#fb923c' },
                    { shape: 'sphere', at: [146, 126, 15], size: [17, 9, 3], rot: [0, 0, 20], color: '#fdba74', noOutline: true },
                ],
            },
            head: {
                pivot: [100, 112, 0],
                parts: [
                    { shape: 'sphere', at: [100, 80, 0], size: [42, 42, 38], color: '#f9852f' },
                    { shape: 'sphere', at: [84, 30, -8], size: [7, 18, 5], rot: [0, 0, -16], color: '#ef4444' },
                    { shape: 'sphere', at: [100, 26, -8], size: [7, 20, 5], color: '#eab308' },
                    { shape: 'sphere', at: [116, 30, -8], size: [7, 18, 5], rot: [0, 0, 16], color: '#3b82f6' },
                    { shape: 'sphere', at: [72, 94, 30], size: [8, 5, 1.2], rot: [0, -40, 0], color: '#fca5a5', flat: true, opacity: 0.5, noOutline: true },
                    { shape: 'sphere', at: [128, 94, 30], size: [8, 5, 1.2], rot: [0, 40, 0], color: '#fca5a5', flat: true, opacity: 0.5, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 80, 0],
            eyes: { z: 33, iris: '#3a2410' },
            brows: { y: 58, z: 27 },
            mouth: { x: 100, y: 100, z: 34, color: '#e0850e' },
        },
        shadow: 52,
    },
    render({ emotion, intensity }) {
        const e = eyes(80, 120, 76, 11, 'smIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(80, 120, 58, emotion.brow, '#b45309');
        return {
            grads: `
      <radialGradient id="smH" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".55" stop-color="#f9852f"/><stop offset="1" stop-color="#d9660f"/></radialGradient>
      <radialGradient id="smB" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#fbb26a"/><stop offset=".6" stop-color="#f4820f"/><stop offset="1" stop-color="#c05a0c"/></radialGradient>
      <linearGradient id="smC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3d6"/><stop offset="1" stop-color="#ffe0ad"/></linearGradient>
      <radialGradient id="smIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#6a4a2a"/><stop offset=".6" stop-color="#3a2410"/><stop offset="1" stop-color="#1a0e04"/></radialGradient>
      <radialGradient id="smCo" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7a3a00" stop-opacity=".18"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="52" ry="8" fill="#000" opacity=".10"/>` },
                tail: {
                    origin: [100, 132],
                    art: `<ellipse cx="54" cy="152" rx="30" ry="12" transform="rotate(-32 54 152)" fill="#ef4444" opacity=".85"/>` +
                        `<ellipse cx="74" cy="162" rx="30" ry="11" transform="rotate(-16 74 162)" fill="#f97316" opacity=".85"/>` +
                        `<ellipse cx="100" cy="166" rx="30" ry="11" fill="#eab308" opacity=".85"/>` +
                        `<ellipse cx="126" cy="162" rx="30" ry="11" transform="rotate(16 126 162)" fill="#22c55e" opacity=".85"/>` +
                        `<ellipse cx="146" cy="152" rx="30" ry="12" transform="rotate(32 146 152)" fill="#3b82f6" opacity=".85"/>`,
                },
                farArm: {
                    origin: [74, 132],
                    art: `<ellipse cx="52" cy="128" rx="24" ry="13" transform="rotate(-20 52 128)" fill="#fb923c"/>` +
                        `<ellipse cx="54" cy="126" rx="17" ry="9" transform="rotate(-20 54 126)" fill="#fdba74"/>`,
                },
                torso: {
                    origin: [100, 176],
                    art: `<ellipse cx="100" cy="140" rx="40" ry="42" fill="url(#smB)"/><ellipse cx="100" cy="146" rx="26" ry="30" fill="url(#smC)"/><ellipse cx="100" cy="140" rx="40" ry="42" fill="url(#smCo)"/>` +
                        `<ellipse cx="100" cy="150" rx="14" ry="16" fill="#fef3c7" opacity=".5"/>` +
                        `<path d="M84 180 l-6 12 M84 180 v13 M84 180 l6 12" stroke="#d97706" stroke-width="4" stroke-linecap="round"/>` +
                        `<path d="M116 180 l-6 12 M116 180 v13 M116 180 l6 12" stroke="#d97706" stroke-width="4" stroke-linecap="round"/>`,
                },
                nearArm: {
                    origin: [126, 132],
                    art: `<ellipse cx="148" cy="128" rx="24" ry="13" transform="rotate(20 148 128)" fill="#fb923c"/>` +
                        `<ellipse cx="146" cy="126" rx="17" ry="9" transform="rotate(20 146 126)" fill="#fdba74"/>`,
                },
                head: {
                    origin: [100, 112],
                    art: `<ellipse cx="84" cy="30" rx="7" ry="18" transform="rotate(-16 84 30)" fill="#ef4444"/>` +
                        `<ellipse cx="100" cy="26" rx="7" ry="20" fill="#eab308"/>` +
                        `<ellipse cx="116" cy="30" rx="7" ry="18" transform="rotate(16 116 30)" fill="#3b82f6"/>` +
                        `<circle cx="100" cy="80" r="42" fill="url(#smH)"/><circle cx="100" cy="80" r="42" fill="url(#smCo)"/>` +
                        `<ellipse cx="100" cy="90" rx="22" ry="15" fill="url(#smC)" opacity=".55"/>` +
                        e + b +
                        `<ellipse cx="72" cy="94" rx="8" ry="5" fill="#fca5a5" opacity=".5"/><ellipse cx="128" cy="94" rx="8" ry="5" fill="#fca5a5" opacity=".5"/>` +
                        `<g id="mouthG"></g>`,
                },
            },
            mouth: { cx: 100, cy: 100, color: '#e0850e', beak: true },
        };
    },
};
export const charkhi = {
    slug: 'charkhi', name: 'Charkhi', role: 'Roads',
    eyes: { x: [76, 124], y: 104, r: 13 }, lidColor: '#e1f5fe', browColor: '#2a2a2a',
    gaits: ['roll'],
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
            mouth: { x: 100, y: 140, z: 37, color: '#7a1f00' },
        },
        shadow: 56,
    },
    render({ emotion, intensity }) {
        const e = eyes(76, 124, 104, 13, 'chIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(76, 124, 84, emotion.brow, '#2a2a2a');
        const wheel = (cx) => `<circle cx="${cx}" cy="172" r="19" fill="#262626"/>` +
            `<circle cx="${cx}" cy="172" r="9" fill="#9aa0a6"/>` +
            `<circle cx="${cx}" cy="172" r="3" fill="#5a5f66"/>`;
        const antenna = (x0, y0, xc, yc, tx, ty) => `<path d="M${x0} ${y0} Q${xc} ${yc} ${tx} ${ty}" stroke="#5a5f66" stroke-width="3" stroke-linecap="round" fill="none"/>` +
            `<circle cx="${tx}" cy="${ty}" r="5" fill="#e64a19"/>`;
        return {
            grads: `
      <radialGradient id="chB" cx="42%" cy="22%" r="86%"><stop offset="0" stop-color="#ff8a65"/><stop offset=".55" stop-color="#e64a19"/><stop offset="1" stop-color="#a8320f"/></radialGradient>
      <linearGradient id="chG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2fbff"/><stop offset="1" stop-color="#b3e5fc"/></linearGradient>
      <radialGradient id="chIris" cx="38%" cy="28%" r="76%"><stop offset="0" stop-color="#5a7a9a"/><stop offset=".55" stop-color="#2e4a64"/><stop offset="1" stop-color="#12202e"/></radialGradient>
      <radialGradient id="chCo" cx="50%" cy="30%" r="72%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#5a1a00" stop-opacity=".2"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="56" ry="8" fill="#000" opacity=".11"/>` },
                torso: {
                    origin: [100, 148],
                    art: 
                    `<path d="M40 168 C30 168 26 150 30 128 C33 108 42 92 58 80 C72 68 128 68 142 80 ` +
                        `C158 92 167 108 170 128 C174 150 170 168 160 168 Z" fill="url(#chB)"/>` +
                        wheel(62) + wheel(138) +
                        `<ellipse cx="100" cy="108" rx="58" ry="44" fill="url(#chG)"/>` +
                        `<path d="M40 168 C30 168 26 150 30 128 C33 108 42 92 58 80 C72 68 128 68 142 80 ` +
                        `C158 92 167 108 170 128 C174 150 170 168 160 168 Z" fill="url(#chCo)"/>` +
                        e + b +
                        `<g id="mouthG"></g>` +
                        `<path d="M86 161 h28" stroke="#7a1f00" stroke-width="4" stroke-linecap="round" opacity=".35"/>`,
                },
                earL: { origin: [58, 80], art: antenna(58, 80, 50, 55, 44, 40) },
                earR: { origin: [142, 80], art: antenna(142, 80, 150, 55, 156, 40) },
            },
            mouth: { cx: 100, cy: 140, color: '#7a1f00' },
        };
    },
};
export const robo = {
    slug: 'robo', name: 'Robo', role: 'Questions',
    gestureArms: {
        clap: mirrored(clapBeats({ rot: -42, y: -4 }, { rot: -66, x: 4, y: -8 })),
        hug: crossed,
    },
    eyes: { x: [80, 120], y: 68, r: 11 }, lidColor: '#e0f7fa', browColor: '#1e1b4b',
    gaits: ['roll'],
    posture: {
        proud: { headDrop: -3 },
        sad: { spine: 3, sink: 1, headDrop: 4, ears: 16, arms: 14 },
        sleepy: { spine: 1, sink: 2, headTilt: 10, ears: 10, arms: 8 },
        excited: { spine: -2, ears: -14, arms: -20 },
        happy: { ears: -8, arms: -8 },
        thinking: { headTilt: -6, ears: 6 },
        surprised: { ears: -16, arms: -10 },
    },
    body3d: {
        layers: {
            farArm: {
                pivot: [60, 122, -10],
                parts: [
                    { shape: 'capsule', at: [52, 137, -10], size: [5, 24, 5], rot: [0, 0, 28], color: '#6366f1' },
                    { shape: 'torus', at: [44, 160, -10], size: [6, 2.2, 200], rot: [0, 0, 10], color: '#6366f1' },
                ],
            },
            torso: {
                pivot: [100, 162, 0],
                parts: [
                    { shape: 'box', at: [100, 136, 0], size: [40, 28, 26], color: '#818cf8' },
                    { shape: 'box', at: [100, 101, -2], size: [10, 11, 8], color: '#4338ca' },
                    { shape: 'capsule', at: [100, 171, 0], size: [11, 38, 14], rot: [0, 0, 90], color: '#312e81' },
                    { shape: 'box', at: [100, 134, 26], size: [20, 14, 1.5], color: '#312e81' },
                    { shape: 'sphere', at: [100, 134, 28], size: [8, 8, 3], color: '#22d3ee' },
                    { shape: 'sphere', at: [60, 122, 0], size: [6, 6, 6], color: '#4338ca' },
                    { shape: 'sphere', at: [140, 122, 0], size: [6, 6, 6], color: '#4338ca' },
                ],
            },
            nearArm: {
                pivot: [140, 122, 10],
                parts: [
                    { shape: 'capsule', at: [148, 137, 10], size: [5, 24, 5], rot: [0, 0, -28], color: '#818cf8' },
                    { shape: 'torus', at: [156, 160, 10], size: [6, 2.2, 200], rot: [0, 0, 10], color: '#818cf8' },
                ],
            },
            earL: {
                pivot: [82, 36, -2],
                parts: [
                    { shape: 'capsule', at: [79, 27, -2], size: [1.75, 15, 1.75], rot: [0, 0, -18], color: '#4338ca' },
                    { shape: 'sphere', at: [76, 16, -2], size: [5.5, 5.5, 5.5], color: '#22d3ee' },
                ],
            },
            earR: {
                pivot: [118, 36, -2],
                parts: [
                    { shape: 'capsule', at: [121, 27, -2], size: [1.75, 15, 1.75], rot: [0, 0, 18], color: '#4338ca' },
                    { shape: 'sphere', at: [124, 16, -2], size: [5.5, 5.5, 5.5], color: '#22d3ee' },
                ],
            },
            head: {
                pivot: [100, 102, 0],
                parts: [
                    { shape: 'box', at: [100, 69, 0], size: [50, 33, 26], color: '#818cf8' },
                    { shape: 'box', at: [100, 69, 25], size: [40, 25, 2], color: '#e0f7fa' },
                    { shape: 'sphere', at: [48, 70, 0], size: [7, 7, 7], color: '#4338ca' },
                    { shape: 'sphere', at: [152, 70, 0], size: [7, 7, 7], color: '#4338ca' },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 69, -100],
            eyes: { z: 28, iris: '#312e81' },
            brows: { y: 52, z: 28 },
            mouth: { x: 100, y: 86, z: 28, color: '#3730a3' },
        },
        shadow: 46,
    },
    render({ emotion, intensity }) {
        const e = eyes(80, 120, 68, 11, 'rbIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(80, 120, 52, emotion.brow, '#1e1b4b');
        const antenna = (x0, tx) => `<path d="M${x0} 36 L${tx} 18" stroke="#4338ca" stroke-width="3.5" stroke-linecap="round"/>` +
            `<circle cx="${tx}" cy="16" r="5.5" fill="url(#rbL)"/>` +
            `<circle cx="${tx - 1.6}" cy="14.4" r="1.8" fill="#fff" opacity=".8"/>`;
        const arm = (x0, dir, fill) => `<path d="M${x0} 122 q${dir * 14} 10 ${dir * 16} 30" stroke="${fill}" stroke-width="10" stroke-linecap="round" fill="none"/>` +
            `<path d="M${x0 + dir * 10} 158 a7 7 0 1 0 ${dir * 12} 0" stroke="${fill}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
        const head = 'M72 36 H128 C142 36 150 44 150 58 V82 C150 95 142 102 128 102 H72 C58 102 50 95 50 82 V58 C50 44 58 36 72 36 Z';
        return {
            grads: `
      <linearGradient id="rbB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7d2fe"/><stop offset=".55" stop-color="#818cf8"/><stop offset="1" stop-color="#4f46e5"/></linearGradient>
      <linearGradient id="rbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0fdff"/><stop offset="1" stop-color="#b2ebf2"/></linearGradient>
      <radialGradient id="rbL" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#cffafe"/><stop offset=".5" stop-color="#22d3ee"/><stop offset="1" stop-color="#0891b2"/></radialGradient>
      <radialGradient id="rbIris" cx="38%" cy="28%" r="76%"><stop offset="0" stop-color="#5a6fd8"/><stop offset=".55" stop-color="#312e81"/><stop offset="1" stop-color="#14123a"/></radialGradient>
      <radialGradient id="rbCo" cx="50%" cy="30%" r="75%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1e1b4b" stop-opacity=".22"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="46" ry="7" fill="#000" opacity=".11"/>` },
                farArm: { origin: [60, 122], art: arm(60, -1, '#6366f1') },
                torso: {
                    origin: [100, 162],
                    art: `<rect x="70" y="160" width="60" height="22" rx="11" fill="#312e81"/>` +
                        `<circle cx="84" cy="171" r="4" fill="#a5b4fc"/><circle cx="100" cy="171" r="4" fill="#a5b4fc"/><circle cx="116" cy="171" r="4" fill="#a5b4fc"/>` +
                        `<rect x="90" y="90" width="20" height="22" rx="4" fill="#4338ca"/>` +
                        `<rect x="60" y="108" width="80" height="56" rx="18" fill="url(#rbB)"/>` +
                        `<rect x="60" y="108" width="80" height="56" rx="18" fill="url(#rbCo)"/>` +
                        `<rect x="80" y="120" width="40" height="28" rx="8" fill="#312e81" opacity=".85"/>` +
                        `<circle cx="100" cy="134" r="8" fill="url(#rbL)"/>` +
                        `<circle cx="97.5" cy="131.5" r="2.4" fill="#fff" opacity=".85"/>` +
                        `<circle cx="60" cy="122" r="6" fill="#4338ca"/><circle cx="140" cy="122" r="6" fill="#4338ca"/>` +
                        `<path d="M86 156 h28" stroke="#312e81" stroke-width="3" stroke-linecap="round" opacity=".4"/>`,
                },
                nearArm: { origin: [140, 122], art: arm(140, 1, 'url(#rbB)') },
                earL: { origin: [82, 36], art: antenna(82, 76) },
                earR: { origin: [118, 36], art: antenna(118, 124) },
                head: {
                    origin: [100, 102],
                    art: `<circle cx="48" cy="70" r="7" fill="#4338ca"/><circle cx="152" cy="70" r="7" fill="#4338ca"/>` +
                        `<path d="${head}" fill="url(#rbB)"/>` +
                        `<path d="${head}" fill="url(#rbCo)"/>` +
                        `<rect x="60" y="44" width="80" height="50" rx="16" fill="url(#rbG)"/>` +
                        `<path d="M66 50 q10 -3 22 -2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/>` +
                        e + b +
                        `<ellipse cx="70" cy="82" rx="5.5" ry="3.5" fill="#f472b6" opacity=".45"/><ellipse cx="130" cy="82" rx="5.5" ry="3.5" fill="#f472b6" opacity=".45"/>` +
                        `<g id="mouthG"></g>`,
                },
            },
            mouth: { cx: 100, cy: 86, color: '#3730a3' },
        };
    },
};
export const CHARACTERS = {
    roozi, ava, pashmak, laki, tondpa, boomi, khersi, simorgh, charkhi, robo, kian, nova,
    dino, [PENGUIN.slug]: penguin, [ELEPHANT.slug]: elephant,
};
export { dino, penguin, elephant, pashmak, khersi, boomi, tondpa };
export { DINO_FIRE_ANCHOR } from './dino.js';
export const CHARACTER_SLUGS = /* @__PURE__ */ Object.keys(CHARACTERS);
