/**
* PixelWizardsCharachters — a framework-agnostic library of animated, "actable"
 * children's characters.
 *
 * A character is a puppet; an {@link ActorFrame} is one moment of performance.
 * A connected AI (or a timeline, or UI controls) emits frames and the rig
 * performs them: emotion, Persian and English viseme lip-sync, gaze, brows, gestures and
 * locomotion. See the README for the full contract.
 */

export type {
  ActorFrame,
  EmotionName,
  VisemeName,
  Locomotion,
  Gesture,
  GestureEnd,
  PlayGestureOptions,
  Facing,
  Heading,
  BrowKey,
  EmotionSpec,
  EmotionOverrides,
  VisemeSpec,
  CharacterSpec,
  LayerName,
  RigLayer,
  RigLayers,
  PostureSpec,
  PostureMap,
} from './types.js'
export { defaultFrame, LAYER_ORDER, LOCOMOTIONS, FACINGS, HEADINGS } from './types.js'

export { EMOTIONS, EMOTION_LABELS, resolveEmotion } from './emotions.js'
export { POSTURES, resolvePosture, posturePoses } from './posture.js'
export { buildAction, actionStops, ensureAction, poseToTransform, composePoses } from './timing.js'
export type { Pose, TimedAction } from './timing.js'
export {
  sampleAction, sampleActionFrames, frameCount,
  parseEasing, easeBezier, EASING_KEYWORDS,
} from './sample.js'
export type { Bezier } from './sample.js'
export { FrameInterpolator, EASINGS, DEFAULT_PROFILE } from './interpolate.js'
export type {
  Easing, EasingName, ChannelName, ChannelSpec,
  NumericChannel, DiscreteChannel, InterpolationProfile,
} from './interpolate.js'
export { IdleMicroMotion, blinkStyle, BLINK_STYLES } from './micro.js'
export { PetDriver, petZones, zoneAt, PET_REACH } from './pet.js'
export type { PetZone, PetZoneName, PetConfig, PetOutput } from './pet.js'
export type { MicroConfig, MicroOutput, BlinkStyle } from './micro.js'
export {
  GESTURES, GESTURE_NAMES, GESTURE_DURING, planGesture,
  gestureLayers, gaitDrivenLayers, conflictsWithGait, locoTargetLayer,
} from './gestures.js'
export type { GestureDef, GesturePart, GesturePlan } from './gestures.js'
export { VISEMES, PMAP, textToVisemes, type VisemeOptions } from './visemes.js'
export type { VisemeCue, MediaClock, ContextClock, SpeakOptions, SpeechHandle, SpeechEnd } from './speech.js'
export { cuesFromWords, cuesFromCharacters, cuesFromAzure, cuesFromPolly, type WordTiming } from './speech-adapters.js'
export { sanitizeFrame } from './validate.js'
export type { FrameIssue, OnInvalidFrame } from './validate.js'
export { eyes, brows, eyeWidenScale, eyeWidenTransform, eyeLidRy } from './draw.js'
import './builtins.js'
export { CHARACTERS, CHARACTER_SLUGS, DINO_FIRE_ANCHOR } from './characters/index.js'
export { registerCharacters } from './registry.js'

export { renderActorSVG, drawMouth } from './render.js'
export type { RenderOptions } from './render.js'
export { characterRoster, createCharacterPicker } from './picker.js'
export type { RosterEntry, RosterOptions, PickerOptions, CharacterPickerHandle } from './picker.js'
export {
  MotionEngine, Spring, DEFAULT_MOTION, resolveMotion, parentOf,
} from './motion.js'
export type {
  MotionSettings, MotionOverrides, SpringSpec, SecondarySettings, SecondaryLayerSettings,
  AttentionSettings, BodySettings, DepthSettings, MotionTarget, MotionInput, MotionOutput,
} from './motion.js'
export { DEFAULT_TURN3D, BROW_LINES } from './body3d.js'
export type { Body3DSpec, Layer3D, Part3D, Shape3D, Face3D, Turn3D, Tone3D } from './body3d.js'
export { ActorRig, RIG_CSS, artKeyOf } from './rig.js'
export type { RigOptions } from './rig.js'
export {
  LocomotionDriver, GAITS, LOCO_TARGETS, LOCO_FALLBACK_POSES, LOCO_FALLBACK_DUR, WALK_PHASES, FLY_PHASES, ROLL_PHASES, WING_FOLD_SX,
  samplePhase, wrapPhase, canDrive, drivesGait, walkGroundSpeed, WALK_GROUND_SPEED,
  type GaitName, type LocoTarget, type Gait, type PhaseKey,
} from './locomotion.js'
export { Performer, seeded, sampleTrack } from './perform.js'
export type { PerformerOptions, PerformEnd, AppFace, ReactOptions, Performable, PoseSource, PoseContext } from './perform.js'
export { STATES, FIDGETS, PERSONALITIES, DEFAULT_PERSONALITY, reactionClip, stateLoop, SIGNATURES } from './clips.js'
export type {
  Clip, Key, Channel, StateDef, StateName, ReactionName, ReactionSize, Personality, CorrectStyle, TryAgainStyle, Fidget,
} from './clips.js'
