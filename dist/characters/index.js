import { eyes, brows } from '../draw.js';
export const roozi = {
    slug: 'roozi', name: 'Roozi', role: 'Words',
    eyes: { x: [83, 117], y: 74, r: 11 }, lidColor: '#f7902f', browColor: '#8a3a12',
    gaits: ['walk'],
    posture: {
        sad: { ears: 34, tail: 10 },
        sleepy: { ears: 20, tail: 10 },
        surprised: { spine: -5, headDrop: -2 },
        proud: { spine: -4, sink: -3, headDrop: -3 },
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
    },
    render({ emotion, intensity }) {
        const e = eyes(83, 117, 74, 11, 'fxIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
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
                    art: `<path d="M150 150c30-4 40-32 32-54-16 18-26 22-46 32z" fill="url(#fxT)"/>` +
                        `<path d="M172 108c-6 14-16 22-30 25l9 15c16-6 24-22 21-40z" fill="url(#fxC)" opacity=".92"/>`,
                },
                farArm: {
                    origin: [62, 126],
                    art: `<path d="M62 126 q-10 14 -12 28" stroke="#cf5f0e" stroke-width="13" stroke-linecap="round" fill="none"/>` +
                        `<ellipse cx="50" cy="156" rx="7.5" ry="6" fill="#e9b27a"/>`,
                },
                farLeg: {
                    origin: [84, 160],
                    art: `<ellipse cx="80" cy="172" rx="12" ry="8" fill="#cf5f0e"/>`,
                },
                torso: {
                    origin: [100, 168],
                    art: `<ellipse cx="100" cy="138" rx="44" ry="38" fill="url(#fxB)"/>` +
                        `<ellipse cx="100" cy="150" rx="27" ry="22" fill="url(#fxC)"/>` +
                        `<ellipse cx="100" cy="138" rx="44" ry="38" fill="url(#coS)"/>`,
                },
                nearLeg: {
                    origin: [116, 160],
                    art: `<ellipse cx="120" cy="172" rx="12" ry="8" fill="url(#fxB)"/>`,
                },
                nearArm: {
                    origin: [138, 126],
                    art: `<path d="M138 126 q10 14 12 28" stroke="url(#fxB)" stroke-width="13" stroke-linecap="round" fill="none"/>` +
                        `<ellipse cx="150" cy="156" rx="7.5" ry="6" fill="url(#fxC)"/>`,
                },
                earL: {
                    origin: [76, 50],
                    art: `<path d="M62 56 L54 14 L92 40 Z" fill="url(#fxE)"/>` +
                        `<path d="M66 48 L62 24 L86 42 Z" fill="#9a3a10"/>`,
                },
                earR: {
                    origin: [124, 50],
                    art: `<path d="M138 56 L146 14 L108 40 Z" fill="url(#fxE)"/>` +
                        `<path d="M134 48 L138 24 L114 42 Z" fill="#9a3a10"/>`,
                },
                head: {
                    origin: [100, 112],
                    art: `<circle cx="100" cy="78" r="42" fill="url(#fxH)"/>
      <path d="M60 76 q-10 6 -8 18 q8 -10 16 -12z" fill="url(#fxH)"/><path d="M140 76 q10 6 8 18 q-8 -10 -16 -12z" fill="url(#fxH)"/>
      <path d="M64 66 q-8 3 -9 13 q7 -7 13 -8z" fill="url(#fxC)"/><path d="M136 66 q8 3 9 13 q-7 -7 -13 -8z" fill="url(#fxC)"/>
      <circle cx="100" cy="78" r="42" fill="url(#coS)"/>
      <ellipse cx="100" cy="94" rx="24" ry="17" fill="url(#fxC)"/>
      <ellipse cx="74" cy="90" rx="7.5" ry="5" fill="#fb6f92" opacity=".4"/><ellipse cx="126" cy="90" rx="7.5" ry="5" fill="#fb6f92" opacity=".4"/>
      ${e}
      ${b}
      <ellipse cx="100" cy="92" rx="6" ry="4.8" fill="#3a1206"/><ellipse cx="97.6" cy="90" rx="1.8" ry="1.3" fill="#fff" opacity=".55"/>
      <path d="M100 97 v6" stroke="#5a2a10" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
      <g id="mouthG"></g>
      <path d="M58 92 h-16 M60 98 l-16 3" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M142 92 h16 M140 98 l16 3" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>`,
                },
            },
            mouth: { cx: 100, cy: 104, color: '#4a1608' },
        };
    },
};
export const ava = {
    slug: 'ava', name: 'Ava', role: 'Conversation',
    eyes: { x: [86, 114], y: 90, r: 10 }, lidColor: '#f4c39c', browColor: '#5b3826',
    gaits: ['fly'],
    posture: {
        sad: { spine: 6, sink: 3, headDrop: 6, arms: 16 },
        sleepy: { spine: 3, sink: 5, headTilt: 14, arms: 10 },
        excited: { arms: -18 },
        happy: { arms: -8 },
    },
    body3d: {
        layers: {
            farArm: {
                pivot: [88, 150, -10],
                parts: [
                    { shape: 'capsule', at: [80, 164, -10], size: [5.5, 22, 5.5], rot: [0, 0, 30], color: '#d13f83' },
                    { shape: 'sphere', at: [72, 180, -10], size: [6.5, 5.5, 6], color: '#e0b089' },
                ],
            },
            torso: {
                pivot: [100, 176, 0],
                parts: [{ shape: 'cone', at: [100, 166, 0], size: [36, 48, 28], color: '#f866ac' }],
            },
            nearArm: {
                pivot: [112, 150, 10],
                parts: [
                    { shape: 'capsule', at: [120, 164, 10], size: [5.5, 22, 5.5], rot: [0, 0, -30], color: '#ff86c2' },
                    { shape: 'sphere', at: [128, 180, 10], size: [6.5, 5.5, 6], color: '#f4c39c' },
                ],
            },
            earL: {
                pivot: [57, 89, -6],
                parts: [
                    { shape: 'sphere', at: [58, 89, -6], size: [13.5, 13.5, 12], color: '#52321f' },
                    { shape: 'capsule', at: [48, 132, -8], size: [8, 70, 7], color: '#4a2c1c' },
                ],
            },
            earR: {
                pivot: [143, 89, -6],
                parts: [
                    { shape: 'sphere', at: [142, 89, -6], size: [13.5, 13.5, 12], color: '#52321f' },
                    { shape: 'capsule', at: [152, 132, -8], size: [8, 70, 7], color: '#4a2c1c' },
                ],
            },
            head: {
                pivot: [100, 140, 0],
                back: `<circle cx="100" cy="88" r="47" fill="url(#avHair)"/>`,
                parts: [
                    { shape: 'sphere', at: [100, 90, 0], size: [45, 45, 40], color: '#f9d6b8' },
                    { shape: 'sphere', at: [100, 84, -6], size: [47, 44, 40], color: '#52321f' },
                    { shape: 'sphere', at: [72, 64, 34], size: [8, 8, 3], color: '#ffcf4d' },
                    { shape: 'sphere', at: [76, 104, 34], size: [7, 4.6, 1.2], rot: [0, -28, 0], color: '#fb7aa8', flat: true, opacity: 0.6, noOutline: true },
                    { shape: 'sphere', at: [124, 104, 34], size: [7, 4.6, 1.2], rot: [0, 28, 0], color: '#fb7aa8', flat: true, opacity: 0.6, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 90, 0],
            eyes: { z: 38, iris: '#4a2e18' },
            brows: { y: 74, z: 35 },
            mouth: { x: 100, y: 112, z: 35, color: '#b03a4a' },
        },
        shadow: 44,
    },
    render({ emotion, intensity }) {
        const e = eyes(86, 114, 90, 10, 'avIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(86, 114, 74, emotion.brow, '#5b3826');
        return {
            grads: `
      <radialGradient id="avS" cx="42%" cy="30%" r="76%"><stop offset="0" stop-color="#ffeede"/><stop offset="1" stop-color="#f4c39c"/></radialGradient>
      <linearGradient id="avHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4230"/><stop offset="1" stop-color="#3a2213"/></linearGradient>
      <linearGradient id="avSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff86c2"/><stop offset="1" stop-color="#e0468f"/></linearGradient>
      <radialGradient id="avIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#7a5636"/><stop offset=".6" stop-color="#4a2e18"/><stop offset="1" stop-color="#241407"/></radialGradient>
      <radialGradient id="avCo" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#7a3a2a" stop-opacity=".15"/></radialGradient>`,
            art: '',
            layers: {
                shadow: {
                    art: `<ellipse cx="100" cy="188" rx="44" ry="7" fill="#000" opacity=".10"/>`,
                },
                farArm: {
                    origin: [88, 150],
                    art: `<path d="M88 150 q-14 14 -16 28" stroke="#d13f83" stroke-width="11" stroke-linecap="round" fill="none"/>` +
                        `<ellipse cx="72" cy="180" rx="6.5" ry="5.5" fill="#e0b089"/>`,
                },
                torso: {
                    origin: [100, 176],
                    art: `<path d="M64 190c0-28 14-46 36-46s36 18 36 46z" fill="url(#avSh)"/>` +
                        `<path d="M64 190c0-28 14-46 36-46 -12 6 -18 24 -18 46z" fill="#000" opacity=".08"/>` +
                        `<circle cx="78" cy="166" r="4.5" fill="#fff" opacity=".8"/>` +
                        `<circle cx="100" cy="176" r="4.5" fill="#fff" opacity=".8"/>` +
                        `<circle cx="122" cy="166" r="4.5" fill="#fff" opacity=".8"/>`,
                },
                nearArm: {
                    origin: [112, 150],
                    art: `<path d="M112 150 q14 14 16 28" stroke="url(#avSh)" stroke-width="11" stroke-linecap="round" fill="none"/>` +
                        `<ellipse cx="128" cy="180" rx="6.5" ry="5.5" fill="url(#avS)"/>`,
                },
                earL: {
                    origin: [57, 89],
                    art: `<circle cx="58" cy="89" r="13.5" fill="url(#avHair)"/>` +
                        `<path d="M50 82 C 34 92, 32 112, 42 130 C 34 142, 36 158, 48 170 C 44 176, 48 182, 56 182 C 62 176, 58 168, 62 160 C 52 148, 52 132, 62 118 C 54 106, 56 92, 66 84 C 60 80, 54 80, 50 82 Z" fill="url(#avHair)"/>` +
                        `<ellipse cx="55" cy="85" rx="5" ry="3.5" fill="#fff" opacity=".18"/>`,
                },
                earR: {
                    origin: [143, 89],
                    art: `<circle cx="142" cy="89" r="13.5" fill="url(#avHair)"/>` +
                        `<path d="M150 82 C 166 92, 168 112, 158 130 C 166 142, 164 158, 152 170 C 156 176, 152 182, 144 182 C 138 176, 142 168, 138 160 C 148 148, 148 132, 138 118 C 146 106, 144 92, 134 84 C 140 80, 146 80, 150 82 Z" fill="url(#avHair)"/>` +
                        `<ellipse cx="145" cy="85" rx="5" ry="3.5" fill="#fff" opacity=".18"/>`,
                },
                head: {
                    origin: [100, 140],
                    art: `<circle cx="100" cy="90" r="45" fill="url(#avS)"/>
      <path d="M55 92c0-30 20-50 45-50s45 20 45 50c0-10-7-17-12-19 2 6 2 11 0 15-4-13-14-22-33-22s-29 9-33 22c-2-4-2-9 0-15-5 2-12 9-12 19z" fill="url(#avHair)"/>
      <circle cx="100" cy="90" r="45" fill="url(#avCo)"/>
      <circle cx="72" cy="64" r="8" fill="#ffcf4d"/><circle cx="72" cy="64" r="3.5" fill="#fff2c4"/>
      ${e}
      ${b}
      <ellipse cx="76" cy="104" rx="7" ry="4.6" fill="#fb7aa8" opacity=".7"/><ellipse cx="124" cy="104" rx="7" ry="4.6" fill="#fb7aa8" opacity=".7"/>
      <path d="M97 96 q3 4 6 0" stroke="#c98a6a" stroke-width="1.4" stroke-linecap="round" fill="none"/>
      <g id="mouthG"></g>`,
                },
            },
            mouth: { cx: 100, cy: 112, color: '#b03a4a' },
        };
    },
};
export const pashmak = {
    slug: 'pashmak', name: 'Pashmak', role: 'Stories',
    eyes: { x: [80, 116], y: 76, r: 11 }, lidColor: '#c9d5e4', browColor: '#5a6b80',
    gaits: [],
    posture: {
        sad: { spine: 4, sink: 4, ears: 34, tail: 18 },
        sleepy: { spine: 2, sink: 7, ears: 20 },
        excited: { spine: -2, ears: -24, tail: -32 },
        surprised: { spine: -3, ears: -22, headDrop: -2 },
        proud: { spine: -4, sink: -3, headDrop: -2 },
    },
    body3d: {
        layers: {
            tail: {
                pivot: [146, 154, -14],
                parts: [{ shape: 'sphere', at: [164, 132, -16], size: [12, 27, 12], rot: [0, 0, 40], color: '#c1cddc' }],
            },
            torso: {
                pivot: [98, 176, 0],
                parts: [
                    { shape: 'sphere', at: [98, 142, 0], size: [45, 36, 34], color: '#c1cddc' },
                    { shape: 'sphere', at: [98, 152, 18], size: [28, 20, 15], color: '#f6f9fc' },
                ],
            },
            earL: {
                pivot: [77, 45, -2],
                parts: [
                    { shape: 'cone', at: [69, 33, -4], size: [15, 40, 8], rot: [0, 0, -22], color: '#c9d5e4' },
                    { shape: 'cone', at: [71, 36, 2], size: [8, 26, 3], rot: [0, 0, -22], color: '#f37cb9', noOutline: true },
                ],
            },
            earR: {
                pivot: [119, 45, -2],
                parts: [
                    { shape: 'cone', at: [127, 33, -4], size: [15, 40, 8], rot: [0, 0, 22], color: '#c9d5e4' },
                    { shape: 'cone', at: [125, 36, 2], size: [8, 26, 3], rot: [0, 0, 22], color: '#f37cb9', noOutline: true },
                ],
            },
            head: {
                pivot: [98, 114, 0],
                parts: [
                    { shape: 'sphere', at: [98, 80, 0], size: [43, 41, 38], color: '#c9d5e4' },
                    { shape: 'cone', at: [56, 88, 6], size: [9, 22, 8], rot: [0, 0, -120], color: '#c9d5e4' },
                    { shape: 'cone', at: [140, 88, 6], size: [9, 22, 8], rot: [0, 0, 120], color: '#c9d5e4' },
                    { shape: 'sphere', at: [98, 94, 26], size: [22, 15, 13], color: '#f6f9fc' },
                    { shape: 'sphere', at: [99, 92, 38], size: [6, 4, 3], color: '#ff6f9d' },
                    { shape: 'sphere', at: [74, 90, 30], size: [6.5, 4.2, 1.2], rot: [0, -38, 0], color: '#fb6f92', flat: true, opacity: 0.4, noOutline: true },
                    { shape: 'sphere', at: [122, 90, 30], size: [6.5, 4.2, 1.2], rot: [0, 38, 0], color: '#fb6f92', flat: true, opacity: 0.4, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [98, 80, 0],
            eyes: { z: 34, iris: '#3f8f78' },
            brows: { y: 60, z: 29 },
            mouth: { x: 99, y: 104, z: 37, color: '#3a4a5e' },
        },
        shadow: 50,
    },
    render({ emotion, intensity }) {
        const e = eyes(80, 116, 76, 11, 'pkIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(80, 116, 60, emotion.brow, '#5a6b80');
        return {
            grads: `
      <radialGradient id="pkH" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#fbfdff"/><stop offset=".55" stop-color="#c9d5e4"/><stop offset="1" stop-color="#8ea0b6"/></radialGradient>
      <radialGradient id="pkB" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#e6edf5"/><stop offset=".6" stop-color="#c1cddc"/><stop offset="1" stop-color="#8b9db3"/></radialGradient>
      <linearGradient id="pkC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#eaf0f7"/></linearGradient>
      <radialGradient id="pkEar" cx="50%" cy="24%" r="82%"><stop offset="0" stop-color="#ffb0da"/><stop offset="1" stop-color="#e94f9e"/></radialGradient>
      <radialGradient id="pkIris" cx="36%" cy="26%" r="80%"><stop offset="0" stop-color="#8fd6c0"/><stop offset=".55" stop-color="#3f8f78"/><stop offset="1" stop-color="#1e4a3c"/></radialGradient>
      <radialGradient id="pkCo" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a4a5e" stop-opacity=".18"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="98" cy="188" rx="50" ry="8" fill="#000" opacity=".10"/>` },
                tail: {
                    origin: [146, 154],
                    art: `<path d="M150 156c30-2 44-28 33-50-10 20-24 27-44 30z" fill="url(#pkB)"/>`,
                },
                torso: {
                    origin: [98, 176],
                    art: `<ellipse cx="98" cy="142" rx="45" ry="36" fill="url(#pkB)"/><ellipse cx="98" cy="152" rx="28" ry="20" fill="url(#pkC)"/><ellipse cx="98" cy="142" rx="45" ry="36" fill="url(#pkCo)"/>`,
                },
                earL: {
                    origin: [77, 45],
                    art: `<path d="M62 52 L54 12 L92 38 Z" fill="url(#pkH)"/><path d="M66 46 L61 22 L84 40 Z" fill="url(#pkEar)"/>`,
                },
                earR: {
                    origin: [119, 45],
                    art: `<path d="M134 52 L142 12 L104 38 Z" fill="url(#pkH)"/><path d="M130 46 L135 22 L112 40 Z" fill="url(#pkEar)"/>`,
                },
                head: {
                    origin: [98, 114],
                    art: `<circle cx="98" cy="80" r="43" fill="url(#pkH)"/>
      <path d="M58 80 q-11 4 -10 15 q9 -8 17 -9z" fill="url(#pkH)"/><path d="M138 80 q11 4 10 15 q-9 -8 -17 -9z" fill="url(#pkH)"/>
      <path d="M60 92 q-11 2 -12 12 q9 -6 17 -7z" fill="url(#pkH)"/><path d="M136 92 q11 2 12 12 q-9 -6 -17 -7z" fill="url(#pkH)"/>
      <circle cx="98" cy="80" r="43" fill="url(#pkCo)"/>
      <ellipse cx="98" cy="94" rx="22" ry="15" fill="url(#pkC)"/>
      <ellipse cx="74" cy="90" rx="6.5" ry="4.2" fill="#fb6f92" opacity=".32"/><ellipse cx="122" cy="90" rx="6.5" ry="4.2" fill="#fb6f92" opacity=".32"/>
      ${e}
      ${b}
      <path d="M93 90 L105 90 L99 96 Z" fill="#ff6f9d"/><ellipse cx="97" cy="91.5" rx="1.4" ry="1" fill="#fff" opacity=".6"/>
      <path d="M99 96 v5" stroke="#5a6b80" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
      <g id="mouthG"></g>
      <path d="M56 90 L30 85 M56 96 L31 98" stroke="#e6edf5" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M140 90 L166 85 M140 96 L165 98" stroke="#e6edf5" stroke-width="1.8" stroke-linecap="round"/>`,
                },
            },
            mouth: { cx: 99, cy: 104, color: '#3a4a5e' },
        };
    },
};
export const laki = {
    slug: 'laki', name: 'Laki', role: 'Review',
    eyes: { x: [90, 110], y: 48, r: 9 }, lidColor: '#84e6a0', browColor: '#188a3e',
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
    gestureFallback: ['nod', 'nuzzle', 'sneeze', 'cheer', 'highfive', 'stretch', 'peek'],
    body3d: {
        layers: {
            farArm: { pivot: [60, 150, -16], parts: [{ shape: 'sphere', at: [52, 156, -16], size: [13, 10, 10], color: '#6ad98c' }] },
            farLeg: { pivot: [82, 160, 12], parts: [{ shape: 'sphere', at: [74, 166, 12], size: [13, 10, 10], color: '#6ad98c' }] },
            torso: { pivot: [100, 142, 0], parts: [] },
            nearLeg: { pivot: [118, 160, 12], parts: [{ shape: 'sphere', at: [126, 166, 12], size: [13, 10, 10], color: '#84e6a0' }] },
            nearArm: { pivot: [140, 150, -16], parts: [{ shape: 'sphere', at: [148, 156, -16], size: [13, 10, 10], color: '#84e6a0' }] },
            head: {
                pivot: [100, 78, 10],
                parts: [
                    { shape: 'sphere', at: [100, 52, 14], size: [30, 30, 26], color: '#84e6a0' },
                    { shape: 'sphere', at: [82, 58, 35], size: [5, 3.4, 1.2], rot: [0, -34, 0], color: '#fb6f92', flat: true, opacity: 0.55, noOutline: true },
                    { shape: 'sphere', at: [118, 58, 35], size: [5, 3.4, 1.2], rot: [0, 34, 0], color: '#fb6f92', flat: true, opacity: 0.55, noOutline: true },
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
            center: [100, 52, 14],
            eyes: { z: 38, iris: '#0e3a1f' },
            brows: { y: 36, z: 34 },
            mouth: { x: 100, y: 63, z: 38, color: '#0f5a29' },
        },
        shadow: 70,
    },
    render({ emotion, intensity }) {
        const e = eyes(90, 110, 48, 9, 'lkIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(90, 110, 36, emotion.brow, '#188a3e');
        return {
            grads: `
      <radialGradient id="lkSh" cx="42%" cy="22%" r="84%"><stop offset="0" stop-color="#7ff0a3"/><stop offset=".55" stop-color="#1fa94f"/><stop offset="1" stop-color="#137a37"/></radialGradient>
      <radialGradient id="lkShIn" cx="42%" cy="22%" r="82%"><stop offset="0" stop-color="#b6f7cc"/><stop offset="1" stop-color="#5fd884"/></radialGradient>
      <radialGradient id="lkH" cx="40%" cy="28%" r="80%"><stop offset="0" stop-color="#c9f7d6"/><stop offset=".6" stop-color="#84e6a0"/><stop offset="1" stop-color="#41c46e"/></radialGradient>
      <radialGradient id="lkIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#2e6b3d"/><stop offset="1" stop-color="#0e3a1f"/></radialGradient>
      <radialGradient id="lkCo" cx="50%" cy="34%" r="64%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0e5a2c" stop-opacity=".2"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="182" rx="70" ry="8" fill="#000" opacity=".11"/>` },
                farArm: { origin: [60, 150], art: `<ellipse cx="52" cy="156" rx="13" ry="10" fill="url(#lkH)"/>` },
                nearArm: { origin: [140, 150], art: `<ellipse cx="148" cy="156" rx="13" ry="10" fill="url(#lkH)"/>` },
                farLeg: { origin: [82, 160], art: `<ellipse cx="74" cy="166" rx="13" ry="10" fill="url(#lkH)"/>` },
                nearLeg: { origin: [118, 160], art: `<ellipse cx="126" cy="166" rx="13" ry="10" fill="url(#lkH)"/>` },
                torso: { origin: [100, 142], art: '' },
                head: {
                    origin: [100, 78],
                    art: `<circle cx="100" cy="52" r="30" fill="url(#lkH)"/><circle cx="100" cy="52" r="30" fill="url(#lkCo)"/>
      ${e}
      ${b}
      <ellipse cx="82" cy="58" rx="5" ry="3.4" fill="#fb6f92" opacity=".55"/><ellipse cx="118" cy="58" rx="5" ry="3.4" fill="#fb6f92" opacity=".55"/>
      <g id="mouthG"></g>`,
                },
                torsoFront: {
                    origin: [100, 142],
                    art: `<path d="M38 142c0-40 28-66 62-66s62 26 62 66z" fill="url(#lkSh)"/>
      <path d="M52 142c0-30 20-52 48-52s48 22 48 52z" fill="url(#lkShIn)"/>
      <path d="M100 90v52 M68 104l18 38 M132 104l-18 38 M62 124h76" stroke="#0f6b30" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 104c14-10 66-10 80 0" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round" fill="none"/>`,
                },
            },
            mouth: { cx: 100, cy: 63, color: '#0f5a29' },
        };
    },
};
export const tondpa = {
    motion: { secondary: { layers: { earL: { limit: 9 }, earR: { limit: 9 } } } },
    slug: 'tondpa', name: 'Tondpa', role: 'Games',
    eyes: { x: [84, 116], y: 82, r: 11 }, lidColor: '#e4eaf1', browColor: '#8a93a8',
    gaits: [],
    posture: {
        sad: { spine: 4, sink: 5, ears: 44, headDrop: 2 },
        sleepy: { spine: 3, sink: 6, ears: 28, headTilt: 12, headDrop: 2 },
        excited: { spine: -3, sink: -2, ears: -4, headDrop: -2 },
        surprised: { spine: -4, ears: -10, headDrop: -3 },
        thinking: { spine: 1, ears: 14, headTilt: 10 },
        proud: { headDrop: -2, sink: -5, ears: -8 },
        happy: { spine: -2, headDrop: -1, ears: -3, tail: -14, arms: -4 },
        encouraging: { spine: -3, headDrop: -2, ears: -3, tail: -18, arms: -8 },
    },
    body3d: {
        layers: {
            torso: {
                pivot: [100, 176, 0],
                parts: [
                    { shape: 'sphere', at: [100, 150, 0], size: [40, 34, 32], color: '#e4eaf1' },
                    { shape: 'sphere', at: [100, 158, 16], size: [24, 20, 14], color: '#fdfdff' },
                    { shape: 'sphere', at: [80, 178, 10], size: [13, 8, 12], color: '#e4eaf1' },
                    { shape: 'sphere', at: [120, 178, 10], size: [13, 8, 12], color: '#e4eaf1' },
                ],
            },
            earL: {
                pivot: [84, 58, -4],
                parts: [
                    { shape: 'capsule', at: [84, 34, -4], size: [7, 36, 5], rot: [0, 0, -4], color: '#e4eaf1' },
                    { shape: 'capsule', at: [84, 37, 0], size: [3.5, 28, 1.5], rot: [0, 0, -4], color: '#f78cbf', noOutline: true },
                ],
            },
            earR: {
                pivot: [116, 58, -4],
                parts: [
                    { shape: 'capsule', at: [116, 34, -4], size: [7, 36, 5], rot: [0, 0, 4], color: '#e4eaf1' },
                    { shape: 'capsule', at: [116, 37, 0], size: [3.5, 28, 1.5], rot: [0, 0, 4], color: '#f78cbf', noOutline: true },
                ],
            },
            head: {
                pivot: [100, 121, 0],
                parts: [
                    { shape: 'sphere', at: [100, 86, 0], size: [41, 41, 37], color: '#e4eaf1' },
                    { shape: 'sphere', at: [66, 96, 6], size: [13, 13, 11], color: '#e4eaf1' },
                    { shape: 'sphere', at: [134, 96, 6], size: [13, 13, 11], color: '#e4eaf1' },
                    { shape: 'sphere', at: [100, 98, 32], size: [6, 3.5, 3], color: '#ff6f9d' },
                    { shape: 'sphere', at: [74, 98, 30], size: [6.5, 4.2, 1.2], rot: [0, -36, 0], color: '#fb6f92', flat: true, opacity: 0.6, noOutline: true },
                    { shape: 'sphere', at: [126, 98, 30], size: [6.5, 4.2, 1.2], rot: [0, 36, 0], color: '#fb6f92', flat: true, opacity: 0.6, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 86, 0],
            eyes: { z: 34, iris: '#3f4a68' },
            brows: { y: 66, z: 29 },
            mouth: { x: 100, y: 110, z: 30, color: '#a01a52' },
        },
        shadow: 48,
    },
    render({ emotion, intensity }) {
        const e = eyes(84, 116, 82, 11, 'tpIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(84, 116, 66, emotion.brow, '#8a93a8');
        return {
            grads: `
      <radialGradient id="tpB" cx="42%" cy="26%" r="82%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e4eaf1"/><stop offset="1" stop-color="#c2cddb"/></radialGradient>
      <radialGradient id="tpEar" cx="50%" cy="22%" r="82%"><stop offset="0" stop-color="#ffd0e6"/><stop offset="1" stop-color="#f78cbf"/></radialGradient>
      <radialGradient id="tpIris" cx="36%" cy="26%" r="80%"><stop offset="0" stop-color="#7a86a8"/><stop offset=".55" stop-color="#3f4a68"/><stop offset="1" stop-color="#1c2338"/></radialGradient>
      <radialGradient id="tpCo" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a4560" stop-opacity=".15"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="48" ry="8" fill="#000" opacity=".10"/>` },
                torso: {
                    origin: [100, 176],
                    art: `<ellipse cx="100" cy="150" rx="40" ry="34" fill="url(#tpB)"/>` +
                        `<ellipse cx="100" cy="158" rx="24" ry="20" fill="#fdfdff"/>` +
                        `<ellipse cx="100" cy="150" rx="40" ry="34" fill="url(#tpCo)"/>` +
                        `<ellipse cx="80" cy="178" rx="13" ry="8" fill="url(#tpB)"/>` +
                        `<ellipse cx="120" cy="178" rx="13" ry="8" fill="url(#tpB)"/>`,
                },
                earL: {
                    origin: [84, 58],
                    art: `<path d="M78 60 C70 20 78 8 84 8 C92 8 92 30 90 58 Z" fill="url(#tpB)"/>` +
                        `<path d="M80 56 C74 26 80 16 84 16 C89 16 89 34 87 55 Z" fill="url(#tpEar)"/>`,
                },
                earR: {
                    origin: [116, 58],
                    art: `<path d="M122 60 C130 20 122 8 116 8 C108 8 108 30 110 58 Z" fill="url(#tpB)"/>` +
                        `<path d="M120 56 C126 26 120 16 116 16 C111 16 111 34 113 55 Z" fill="url(#tpEar)"/>`,
                },
                head: {
                    origin: [100, 121],
                    art: `<circle cx="100" cy="86" r="41" fill="url(#tpB)"/>` +
                        `<circle cx="66" cy="96" r="13" fill="url(#tpB)"/>` +
                        `<circle cx="134" cy="96" r="13" fill="url(#tpB)"/>` +
                        `<circle cx="100" cy="86" r="41" fill="url(#tpCo)"/>` +
                        e + b +
                        `<ellipse cx="74" cy="98" rx="6.5" ry="4.2" fill="#fb6f92" opacity=".6"/>` +
                        `<ellipse cx="126" cy="98" rx="6.5" ry="4.2" fill="#fb6f92" opacity=".6"/>` +
                        `<path d="M94 96 L106 96 L100 102 Z" fill="#ff6f9d"/>` +
                        `<ellipse cx="98" cy="97.5" rx="1.4" ry="1" fill="#fff" opacity=".6"/>` +
                        `<path d="M100 102 v5" stroke="#c04a72" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>` +
                        `<g id="mouthG"></g>`,
                },
            },
            mouth: { cx: 100, cy: 110, color: '#a01a52' },
        };
    },
};
export const boomi = {
    slug: 'boomi', name: 'Boomi', role: 'Letters',
    eyes: { x: [80, 120], y: 84, r: 15 }, lidColor: '#d4ddff', browColor: '#4a4bb0',
    gaits: ['fly', 'walk'],
    posture: {
        sad: { spine: 4, sink: 2, ears: 30 },
        sleepy: { spine: 2, sink: 5, ears: 18 },
        excited: { ears: -24 },
        happy: { ears: -12 },
        thinking: { headTilt: 10, ears: 6 },
    },
    body3d: {
        layers: {
            farArm: {
                pivot: [56, 108, -8],
                depth: 10,
                art: `<path d="M60 102 C42 100 28 118 30 137 C31 145 34 151 38 156 Q40 150 45 151 Q46 159 53 160 Q53 153 59 153 C63 143 67 126 66 114 C66 107 64 103 60 102z" fill="#3a30b0"/>` +
                    `<path d="M54 112 Q40 122 37 142 M59 122 Q50 133 49 147" fill="none" stroke="#6a70e0" stroke-width="3" stroke-linecap="round"/>`,
                parts: [{ shape: 'capsule', at: [50, 130, -8], size: [13, 44, 10], rot: [0, 0, 15], color: '#3a30b0' }],
            },
            farLeg: {
                pivot: [84, 176, 4],
                parts: [{ shape: 'capsule', at: [84, 182, 4], size: [2, 8, 2], color: '#e08a00' }],
            },
            torso: {
                pivot: [100, 172, 0],
                parts: [
                    { shape: 'sphere', at: [100, 118, 0], size: [50, 58, 42], color: '#5f68e6' },
                    { shape: 'sphere', at: [100, 130, 18], size: [31, 40, 26], color: '#d4dbf8' },
                    { shape: 'sphere', at: [80, 84, 26], size: [26, 26, 8], color: '#eef1ff' },
                    { shape: 'sphere', at: [120, 84, 26], size: [26, 26, 8], color: '#eef1ff' },
                ],
            },
            nearLeg: {
                pivot: [116, 176, 6],
                parts: [{ shape: 'capsule', at: [116, 182, 6], size: [2, 8, 2], color: '#e08a00' }],
            },
            nearArm: {
                pivot: [144, 108, 14],
                depth: 10,
                art: `<path d="M140 102 C158 100 172 118 170 137 C169 145 166 151 162 156 Q160 150 155 151 Q154 159 147 160 Q147 153 141 153 C137 143 133 126 134 114 C134 107 136 103 140 102z" fill="#3a30b0"/>` +
                    `<path d="M146 112 Q160 122 163 142 M141 122 Q150 133 151 147" fill="none" stroke="#6a70e0" stroke-width="3" stroke-linecap="round"/>`,
                parts: [{ shape: 'capsule', at: [150, 130, 14], size: [13, 44, 10], rot: [0, 0, -15], color: '#3a30b0' }],
            },
            earL: {
                pivot: [66, 58, -4],
                parts: [{ shape: 'cone', at: [62, 50, -4], size: [12, 37, 8], rot: [0, 0, -34], color: '#5f68e6' }],
            },
            earR: {
                pivot: [134, 58, -4],
                parts: [{ shape: 'cone', at: [138, 50, -4], size: [12, 37, 8], rot: [0, 0, 34], color: '#5f68e6' }],
            },
        },
        face: {
            layer: 'torso',
            center: [100, 118, 0],
            eyes: { z: 34, iris: '#8a4e14' },
            brows: { y: 58, z: 12 },
            mouth: { x: 100, y: 104, z: 41, color: '#f19100' },
        },
        shadow: 50,
    },
    render({ emotion, intensity }) {
        const e = eyes(80, 120, 84, 15, 'bmIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(80, 120, 58, emotion.brow, '#4a4bb0');
        const talon = (x) => `<path d="M${x} 176 l-7 10 M${x} 176 v12 M${x} 176 l7 10" stroke="#e08a00" stroke-width="4" stroke-linecap="round"/>`;
        return {
            grads: `
      <radialGradient id="bmB" cx="42%" cy="24%" r="84%"><stop offset="0" stop-color="#9aa4fb"/><stop offset=".55" stop-color="#5f68e6"/><stop offset="1" stop-color="#3a30b0"/></radialGradient>
      <linearGradient id="bmBe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ecff"/><stop offset="1" stop-color="#c3ccf8"/></linearGradient>
      <radialGradient id="bmD" cx="42%" cy="30%" r="74%"><stop offset="0" stop-color="#fbfcff"/><stop offset="1" stop-color="#d4ddff"/></radialGradient>
      <radialGradient id="bmIris" cx="38%" cy="28%" r="74%"><stop offset="0" stop-color="#c9822e"/><stop offset=".5" stop-color="#8a4e14"/><stop offset="1" stop-color="#2a1a0a"/></radialGradient>
      <linearGradient id="bmBk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd15a"/><stop offset="1" stop-color="#f19100"/></linearGradient>
      <radialGradient id="bmCo" cx="50%" cy="32%" r="66%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#241a80" stop-opacity=".2"/></radialGradient>`,
            art: '',
            layers: {
                shadow: {
                    art: `<ellipse cx="100" cy="186" rx="50" ry="8" fill="#000" opacity=".11"/>`,
                },
                farArm: {
                    origin: [56, 108],
                    art: `<path d="M50 104 q-12 30 8 52 q-16 -8 -20 -30 q-2 -16 12 -22z" fill="#3a30b0"/>`,
                },
                farLeg: { origin: [84, 176], art: talon(84) },
                torso: {
                    origin: [100, 172],
                    art: `<ellipse cx="100" cy="118" rx="50" ry="58" fill="url(#bmB)"/>` +
                        `<ellipse cx="100" cy="130" rx="31" ry="40" fill="url(#bmBe)"/>` +
                        `<ellipse cx="100" cy="118" rx="50" ry="58" fill="url(#bmCo)"/>` +
                        `<circle cx="80" cy="84" r="26" fill="url(#bmD)"/><circle cx="120" cy="84" r="26" fill="url(#bmD)"/>` +
                        `<circle cx="80" cy="84" r="26" fill="none" stroke="#b9c4f5" stroke-width="1.5"/>` +
                        `<circle cx="120" cy="84" r="26" fill="none" stroke="#b9c4f5" stroke-width="1.5"/>` +
                        e + b +
                        `<g id="mouthG"></g>`,
                },
                nearLeg: { origin: [116, 176], art: talon(116) },
                nearArm: {
                    origin: [144, 108],
                    art: `<path d="M150 104 q12 30 -8 52 q16 -8 20 -30 q2 -16 -12 -22z" fill="#3a30b0"/>`,
                },
                earL: { origin: [66, 58], art: `<path d="M58 66 L48 30 L80 56 Z" fill="url(#bmB)"/>` },
                earR: { origin: [134, 58], art: `<path d="M142 66 L152 30 L120 56 Z" fill="url(#bmB)"/>` },
            },
            mouth: { cx: 100, cy: 104, color: '#f19100', beak: true },
        };
    },
};
export const khersi = {
    slug: 'khersi', name: 'Khersi', role: 'Math',
    eyes: { x: [84, 116], y: 80, r: 10.5 }, lidColor: '#c79f63', browColor: '#6a4526',
    gaits: [],
    posture: {
        sad: { spine: 10, sink: 5, ears: 22, headDrop: 4 },
        sleepy: { spine: 5, sink: 7, ears: 14, headTilt: 13, headDrop: 3 },
        excited: { spine: -5, sink: -3, ears: -16, headDrop: -3 },
        surprised: { spine: -8, sink: -3, ears: -20, headDrop: -4 },
        thinking: { spine: 3, headTilt: 14, ears: 6 },
        love: { spine: -1, headTilt: 10, ears: -8 },
    },
    body3d: {
        layers: {
            torso: {
                pivot: [100, 176, 0],
                parts: [
                    { shape: 'sphere', at: [100, 150, 0], size: [44, 36, 34], color: '#b08863' },
                    { shape: 'sphere', at: [100, 158, 18], size: [25, 22, 14], color: '#dcc7a0' },
                    { shape: 'sphere', at: [78, 178, 10], size: [13, 8, 12], color: '#b08863' },
                    { shape: 'sphere', at: [122, 178, 10], size: [13, 8, 12], color: '#b08863' },
                ],
            },
            earL: {
                pivot: [72, 57, -6],
                parts: [
                    { shape: 'sphere', at: [66, 50, -6], size: [18, 18, 8], color: '#a6741c' },
                    { shape: 'sphere', at: [66, 50, -1], size: [10, 10, 3], color: '#d9ac74', noOutline: true },
                ],
            },
            earR: {
                pivot: [128, 57, -6],
                parts: [
                    { shape: 'sphere', at: [134, 50, -6], size: [18, 18, 8], color: '#a6741c' },
                    { shape: 'sphere', at: [134, 50, -1], size: [10, 10, 3], color: '#d9ac74', noOutline: true },
                ],
            },
            head: {
                pivot: [100, 121, 0],
                parts: [
                    { shape: 'sphere', at: [100, 86, 0], size: [43, 43, 38], color: '#c79f63' },
                    { shape: 'sphere', at: [100, 104, 26], size: [25, 18, 14], color: '#efe0c4' },
                    { shape: 'sphere', at: [100, 98, 38], size: [7.5, 5.4, 4], color: '#3b2314' },
                    { shape: 'sphere', at: [74, 98, 31], size: [7, 4.6, 1.2], rot: [0, -36, 0], color: '#f0a0a0', flat: true, opacity: 0.6, noOutline: true },
                    { shape: 'sphere', at: [126, 98, 31], size: [7, 4.6, 1.2], rot: [0, 36, 0], color: '#f0a0a0', flat: true, opacity: 0.6, noOutline: true },
                ],
            },
        },
        face: {
            layer: 'head',
            center: [100, 86, 0],
            eyes: { z: 35, iris: '#4a2e18' },
            brows: { y: 64, z: 29 },
            mouth: { x: 100, y: 116, z: 36, color: '#5a3a1e' },
        },
        shadow: 50,
    },
    render({ emotion, intensity }) {
        const e = eyes(84, 116, 80, 10.5, 'khIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes);
        const b = brows(84, 116, 64, emotion.brow, '#6a4526');
        return {
            grads: `
      <radialGradient id="khHh" cx="40%" cy="26%" r="80%"><stop offset="0" stop-color="#e6cea2"/><stop offset=".55" stop-color="#c79f63"/><stop offset="1" stop-color="#a07c46"/></radialGradient>
      <radialGradient id="khB" cx="42%" cy="28%" r="82%"><stop offset="0" stop-color="#c99f6f"/><stop offset=".6" stop-color="#b08863"/><stop offset="1" stop-color="#8a6644"/></radialGradient>
      <radialGradient id="khM" cx="42%" cy="28%" r="78%"><stop offset="0" stop-color="#f7ead2"/><stop offset="1" stop-color="#e6d0af"/></radialGradient>
      <radialGradient id="khEar" cx="50%" cy="28%" r="82%"><stop offset="0" stop-color="#b98322"/><stop offset="1" stop-color="#8a5f14"/></radialGradient>
      <radialGradient id="khIris" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#7a4e2c"/><stop offset=".6" stop-color="#4a2e18"/><stop offset="1" stop-color="#241207"/></radialGradient>
      <radialGradient id="khCo" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#5a3a1e" stop-opacity=".18"/></radialGradient>`,
            art: '',
            layers: {
                shadow: { art: `<ellipse cx="100" cy="188" rx="50" ry="8" fill="#000" opacity=".11"/>` },
                torso: {
                    origin: [100, 176],
                    art: `<ellipse cx="100" cy="150" rx="44" ry="36" fill="url(#khB)"/>` +
                        `<ellipse cx="100" cy="158" rx="25" ry="22" fill="#dcc7a0"/>` +
                        `<ellipse cx="100" cy="150" rx="44" ry="36" fill="url(#khCo)"/>` +
                        `<ellipse cx="78" cy="178" rx="13" ry="8" fill="url(#khB)"/>` +
                        `<ellipse cx="122" cy="178" rx="13" ry="8" fill="url(#khB)"/>`,
                },
                earL: {
                    origin: [72, 57],
                    art: `<circle cx="66" cy="50" r="18" fill="url(#khEar)"/>` +
                        `<circle cx="66" cy="50" r="10" fill="#d9ac74"/>`,
                },
                earR: {
                    origin: [128, 57],
                    art: `<circle cx="134" cy="50" r="18" fill="url(#khEar)"/>` +
                        `<circle cx="134" cy="50" r="10" fill="#d9ac74"/>`,
                },
                head: {
                    origin: [100, 121],
                    art: `<circle cx="100" cy="86" r="43" fill="url(#khHh)"/>` +
                        `<circle cx="100" cy="86" r="43" fill="url(#khCo)"/>` +
                        `<ellipse cx="100" cy="104" rx="25" ry="18" fill="url(#khM)"/>` +
                        e + b +
                        `<ellipse cx="74" cy="98" rx="7" ry="4.6" fill="#f0a0a0" opacity=".6"/>` +
                        `<ellipse cx="126" cy="98" rx="7" ry="4.6" fill="#f0a0a0" opacity=".6"/>` +
                        `<ellipse cx="100" cy="98" rx="7.5" ry="5.4" fill="#3b2314"/>` +
                        `<ellipse cx="97.4" cy="96" rx="1.9" ry="1.4" fill="#fff" opacity=".5"/>` +
                        `<path d="M100 104 v6" stroke="#6a4526" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>` +
                        `<g id="mouthG"></g>`,
                },
            },
            mouth: { cx: 100, cy: 116, color: '#5a3a1e' },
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
    roozi, ava, pashmak, laki, tondpa, boomi, khersi, simorgh, charkhi, robo,
};
export const CHARACTER_SLUGS = /* @__PURE__ */ Object.keys(CHARACTERS);
