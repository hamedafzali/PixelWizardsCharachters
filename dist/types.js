export const LOCOMOTIONS = ['idle', 'walk', 'fly', 'roll'];
export const FACINGS = ['left', 'right'];
export const HEADINGS = ['left', 'right', 'front'];
export function defaultFrame(character) {
    return {
        character,
        emotion: 'neutral',
        intensity: 0.7,
        viseme: 'rest',
        mouthOpen: 0,
        gaze: { x: 0, y: 0 },
        browRaise: 0,
        locomotion: 'idle',
        speed: 1,
        facing: 'right',
        gesture: null,
        yaw: 0,
    };
}
export const LAYER_ORDER = [
    'shadow', 'accBack', 'tail', 'farArm', 'farLeg', 'torso',
    'nearLeg', 'nearArm', 'earL', 'earR', 'head', 'torsoFront', 'accFront',
];
