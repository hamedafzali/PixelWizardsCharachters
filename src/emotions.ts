import type { EmotionName, EmotionSpec, EmotionOverrides } from './types.js'

/**
 * Emotion presets. Each maps to concrete pose channels — a squint, an eye
 * widen, a resting mouth and a brow shape. `intensity` (on the frame) scales
 * squint/widen and the body-motion tempo, so the same emotion reads from a
 * faint smile to a beaming grin.
 */
export const EMOTIONS: Record<EmotionName, EmotionSpec> = {
  neutral: { squint: 0, wide: 0, mouth: 'soft', eyes: 'open', brow: 'idle' },
  happy: { squint: 0.4, wide: 0, mouth: 'big', eyes: 'joy', brow: 'happy' },
  excited: { squint: 0, wide: 1, mouth: 'grin', eyes: 'star', mark: 'sparkle', brow: 'excited' },
  thinking: { squint: 0, wide: 0.25, mouth: 'side', mark: 'dots', brow: 'thinking', gaze: { x: 0.34, y: -0.36 } },
  encouraging: { squint: 0.15, wide: 0.3, mouth: 'big', eyes: 'wink', mark: 'cheer', brow: 'encouraging' },
  sad: { squint: 0, wide: 0, mouth: 'frown', eyes: 'sad', mark: 'tear', brow: 'sad', gaze: { x: 0, y: 0.2 } },
  surprised: { squint: 0, wide: 1, mouth: 'o', eyes: 'wide', brow: 'surprised' },
  sleepy: { squint: 0.15, wide: 0, mouth: 'yawn', eyes: 'heavy', mark: 'zzz', brow: 'sleepy' },
  love: { squint: 0.4, wide: 0.2, mouth: 'big', eyes: 'heart', mark: 'blush', brow: 'happy' },
  // ── added in the emotion-depth pass ─────────────────────────────────────
  // Each is stated as a delta from `neutral` in the port report, and each is
  // held apart from its nearest existing neighbour by a channel that neighbour
  // does not use — see the distinctness test, which fails if any pair drifts
  // together.
  //
  // confused: the eyes go up and off, which is the single most legible "working it
  // out" cue. Tilts the head the *opposite* way from `thinking`, which is the
  // emotion it would otherwise collide with.
  confused: { squint: 0, wide: 0.3, mouth: 'wavy', mark: 'question', brow: 'confused', gaze: { x: 0.28, y: -0.3 } },
  // proud: chin up, chest out, a satisfied narrowing rather than a grin.
  // `happy` is the neighbour here, and the separation is carried by posture.
  proud: { squint: 0.3, wide: 0, mouth: 'smirk', eyes: 'content', mark: 'sparkle', brow: 'proud', gaze: { x: 0, y: -0.18 } },
  // shy: looks down and away. The neighbours are `sad` and `sleepy`, and the
  // thing neither of them does is *avert* — hence the largest gaze offset here.
  shy: { squint: 0.1, wide: 0, mouth: 'tiny', eyes: 'low', mark: 'blush', brow: 'shy', gaze: { x: -0.2, y: 0.45 } },
}

/**
 * Resolve the effective spec for an emotion, merging any per-character
 * overrides onto the built-in preset. Missing/undefined overrides fall through
 * to the preset, so callers can pass a sparse map (only the changed fields).
 */
export function resolveEmotion(name: EmotionName, overrides?: EmotionOverrides): EmotionSpec {
  const base = EMOTIONS[name]
  const o = overrides?.[name]
  return o ? { ...base, ...o } : base
}

/** English display labels for each emotion (for editor UIs). */
export const EMOTION_LABELS: Record<EmotionName, string> = {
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
}
