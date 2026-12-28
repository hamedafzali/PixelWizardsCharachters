import type { SculptLayer, Tone3D } from '../body3d.js';
/** The drawing's silver shadow, held pale so the back does not go grey; the glint has no tint. */
export declare const TONDPA_TONE: Tone3D;
export declare const TONDPA_SCULPT: Partial<Record<'head' | 'torso' | 'tail' | 'earL' | 'earR' | 'nearArm' | 'farArm' | 'nearLeg' | 'farLeg', SculptLayer>>;
