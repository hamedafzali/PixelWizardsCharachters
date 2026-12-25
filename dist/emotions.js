export const EMOTIONS = {
    neutral: { squint: 0, wide: 0, mouth: 'soft', eyes: 'open', brow: 'idle' },
    happy: { squint: 0.4, wide: 0, mouth: 'big', eyes: 'joy', brow: 'happy' },
    excited: { squint: 0, wide: 1, mouth: 'grin', eyes: 'star', mark: 'sparkle', brow: 'excited' },
    thinking: { squint: 0, wide: 0.25, mouth: 'side', mark: 'dots', brow: 'thinking', gaze: { x: 0.34, y: -0.36 } },
    encouraging: { squint: 0.15, wide: 0.3, mouth: 'big', eyes: 'wink', mark: 'cheer', brow: 'encouraging' },
    sad: { squint: 0, wide: 0, mouth: 'frown', eyes: 'sad', mark: 'tear', brow: 'sad', gaze: { x: 0, y: 0.2 } },
    surprised: { squint: 0, wide: 1, mouth: 'o', eyes: 'wide', brow: 'surprised' },
    sleepy: { squint: 0.15, wide: 0, mouth: 'yawn', eyes: 'heavy', mark: 'zzz', brow: 'sleepy' },
    love: { squint: 0.4, wide: 0.2, mouth: 'big', eyes: 'heart', mark: 'blush', brow: 'happy' },
    confused: { squint: 0, wide: 0.3, mouth: 'wavy', mark: 'question', brow: 'confused', gaze: { x: 0.28, y: -0.3 } },
    proud: { squint: 0.3, wide: 0, mouth: 'smirk', eyes: 'content', mark: 'sparkle', brow: 'proud', gaze: { x: 0, y: -0.18 } },
    shy: { squint: 0.1, wide: 0, mouth: 'tiny', eyes: 'low', mark: 'blush', brow: 'shy', gaze: { x: -0.2, y: 0.45 } },
};
export function resolveEmotion(name, overrides) {
    const base = EMOTIONS[name];
    const o = overrides?.[name];
    return o ? { ...base, ...o } : base;
}
export const EMOTION_LABELS = {
    neutral: 'Calm',
    happy: 'Happy',
    excited: 'Excited',
    thinking: 'Curious',
    encouraging: 'Encouraging',
    sad: 'Sad',
    surprised: 'Surprised',
    sleepy: 'Sleepy',
    love: 'In love',
    confused: 'Confused',
    proud: 'Proud',
    shy: 'Shy',
};
