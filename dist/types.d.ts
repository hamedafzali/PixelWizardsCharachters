/**
* PixelWizardsCharachters — core types.
 *
 * A character is a puppet. An {@link ActorFrame} is one moment of performance:
 * a connected AI emits a stream of frames while a story plays, and the rig
 * performs them. Every visible behaviour is one field on the frame — nothing
 * is hidden in call sites, so the whole performance is data.
 */
import type { GaitName } from './locomotion.js';
import type { MotionOverrides } from './motion.js';
import type { Body3DSpec } from './body3d.js';
import type { Pose } from './timing.js';
export type EmotionName = 'neutral' | 'happy' | 'excited' | 'thinking' | 'encouraging' | 'sad' | 'surprised' | 'sleepy' | 'love' | 'confused' | 'proud' | 'shy';
/**
 * Viseme groups (phoneme families that share a mouth shape).
 *
 * Five shapes, not the eleven this library shipped before. `e`, `i`, `o`,
 * `f`, `sh` and `s` were each measurably indistinguishable from a survivor at
 * a child's viewing size once `rest`/`mbp` — the one pair that was a genuine
 * defect, not a design choice — got its own fix; see `VISEMES` in
 * `visemes.ts` for the measurements and the merge each dropped name took.
 */
export type VisemeName = 'rest' | 'aa' | 'mbp' | 'u' | 'l'
/** drawn by a character with `mouths: 'full'`; others show a neighbour */
 | 'e' | 'i' | 'o' | 'fv' | 's' | 'sh';
/**
 * The two channels with no lookup table behind them.
 *
 * Emotions, visemes and gestures each have a registry the runtime can ask "do
 * you have this?". Locomotion and facing had only a type, which is gone by the
 * time a driver's JSON arrives — so an unknown value used to sail through and
 * quietly do nothing, which is worse than a crash: there is no signal at all.
 * These arrays are what `sanitizeFrame` asks instead, and the types are derived
 * *from* them so the list and the union cannot drift apart.
 */
export declare const LOCOMOTIONS: readonly ["idle", "walk", "fly", "roll"];
/** The valid values for `ActorFrame.facing`. */
export declare const FACINGS: readonly ["left", "right"];
export type Locomotion = typeof LOCOMOTIONS[number];
export type Gesture = 'wave' | 'jump' | 'spin' | 'nod' | 'shake' | 'shrug' | 'point' | 'clap' | 'bounce' | 'nuzzle' | 'cheer' | 'highfive' | 'hug' | 'stretch' | 'bow' | 'dance' | 'wiggle' | 'giggle' | 'peek' | 'stomp' | 'tilt' | 'sneeze';
/**
 * How one `playGesture` call ended, as its `onEnd` reports it:
 *
 * - `done` — it played to the end;
 * - `blocked` — this situation refuses it (see `onGestureBlocked`);
 * - `skipped` — nothing played: an unknown name, reduced motion, nothing on
 *   this character to move, or no rig mounted yet;
 * - `interrupted` — cut short by a restart of the same gesture, another
 *   gesture taking its parts, or a character switch.
 */
export type GestureEnd = 'done' | 'blocked' | 'skipped' | 'interrupted';
export interface PlayGestureOptions {
    /**
     * Called once when the gesture ends, however it ends. Right away when it
     * cannot start; never if the rig is destroyed first.
     */
    onEnd?: (how: GestureEnd) => void;
}
export type Facing = typeof FACINGS[number];
/** The valid values for `turnTo()`. */
export declare const HEADINGS: readonly ["left", "right", "front"];
/**
 * Which way a character is turned, as seen on screen: `turnTo()`. Not
 * `ActorFrame.facing`, which mirrors the picture and leaves it front on.
 */
export type Heading = typeof HEADINGS[number];
/** One moment of performance. This is the AI ⇄ rig contract. */
export interface ActorFrame {
    /** character slug, e.g. "roozi" */
    character: string;
    emotion: EmotionName;
    /** emotion strength, 0..1 — scales brows, squint, widen and body tempo */
    intensity: number;
    /** current viseme; `rest` when not speaking */
    viseme: VisemeName;
    /** explicit mouth openness 0..1; when > 0 it overrides the viseme's openness */
    mouthOpen: number;
    /** where the eyes look, each axis -1..1 (0,0 = at the child) */
    gaze: {
        x: number;
        y: number;
    };
    /** independent brow raise, 0..1 */
    browRaise: number;
    locomotion: Locomotion;
    /** motion tempo multiplier, ~0.5..2 */
    speed: number;
    facing: Facing;
    /** one-shot action; null when none is playing */
    gesture: Gesture | null;
    /**
     * Body turn toward (+) or away from (−) the facing direction, -1..1 — the
     * 2.5D channel. Layers slide by their depth, the face slides across the head
     * and the shading moves against it; see `DepthSettings`. Optional so frames
     * written before it existed stay valid; absent means 0.
     */
    yaw?: number;
}
/** A sensible resting frame for `character`: neutral, idle, facing right, saying nothing. */
export declare function defaultFrame(character: string): ActorFrame;
/** Brow shape key — a small vocabulary of eyebrow poses. */
export type BrowKey = 'idle' | 'happy' | 'excited' | 'thinking' | 'encouraging' | 'sad' | 'surprised' | 'sleepy' | 'confused' | 'proud' | 'shy';
/** The mouth an emotion rests on, and whose corners speech keeps. */
export type MouthName = 'soft' | 'big' | 'frown' | 'o' | 'grin' | 'smirk' | 'wavy' | 'tiny' | 'yawn' | 'side';
/** Eyelid / eye shape. */
export type EyeStyle = 'open' | 'joy' | 'content' | 'wink' | 'heart' | 'wide' | 'star' | 'heavy' | 'sad' | 'half' | 'low' | 'side';
/** A small cartoon mark beside the face. */
export type FaceMark = 'none' | 'tear' | 'question' | 'zzz' | 'sparkle' | 'blush' | 'dots' | 'cheer';
export interface EmotionSpec {
    /** lower-lid rise, 0..1 (a happy/sleepy squint) */
    squint: number;
    /** eye widen, 0..1 (surprise/excite) */
    wide: number;
    /** resting mouth; speech keeps its corners */
    mouth: MouthName;
    eyes?: EyeStyle;
    mark?: FaceMark;
    brow: BrowKey;
    /**
     * Where the emotion *itself* points the eyes, each axis -1..1, **added** to
     * the frame's `gaze` rather than replacing it.
     *
     * This is the difference between looking away and being told to look away.
     * `shy` looks down and off; `proud` lifts the chin and looks slightly past you;
     * `confused` looks up and to one side, which is the single most legible cue for
     * "working something out". A driver that says nothing about gaze still gets
     * the right eyes, and one that sets `gaze` explicitly still wins on top.
     *
     * Kept small — beyond about 0.4 the iris hits the sclera edge and the eye
     * reads as pointing at nothing.
     */
    gaze?: {
        x: number;
        y: number;
    };
}
/**
 * Per-emotion tuning: override any channel of any emotion preset. A partial
 * spec merges onto the built-in {@link EmotionSpec}, so an editor can save just
 * the fields it changed. Consumed by the rig / renderer / React binding.
 */
export type EmotionOverrides = Partial<Record<EmotionName, Partial<EmotionSpec>>>;
export interface VisemeSpec {
    /** openness 0..1 */
    o: number;
    /** width multiplier */
    w?: number;
    /** roundness (>1 narrows and rounds, e.g. "oo") */
    r?: number;
    /** fully closed (m/b/p) */
    closed?: boolean;
    /** lower-lip tuck (f/v) */
    tuck?: boolean;
    /** show tongue (l/n/t/d/r) */
    tongue?: boolean;
    /** human-readable label */
    label: string;
    /** the shape a character without `mouths: 'full'` draws in its place */
    as?: 'rest' | 'aa' | 'mbp' | 'u' | 'l';
    /** which of the full set this is, for the teeth and lips it draws */
    form?: 'e' | 'i' | 'o' | 'fv' | 's' | 'sh';
}
/**
 * Rig layers, in paint order (back to front). A character supplies art for the
 * layers it has; missing layers are simply not emitted, so a character with no
 * arms yet costs nothing. `near` is the side toward the viewer at the default
 * `facing: 'right'` — the facing flip mirrors the whole tree, so near/far stay
 * correct without per-character work.
 *
 * ## Authoring rules
 *
 * **A layer exists only if the character really has that joint.** Posture and
 * the gait tables send the *same* numbers to every character — `headDrop: 5`,
 * `ears: 34` — so the pivot is what decides whether those numbers read as a nod
 * or a bow. Inventing a pivot for a joint the drawing does not have makes the
 * same posture mean something different on every character, and posture stops
 * being portable.
 *
 * In particular, for `head`, the operative question is: **is there a determinate
 * line where the head meets the body?** A drawn neck is the obvious yes. A
 * collar, a hairline or a jaw sitting on a distinct body form is also a yes —
 * the pivot is *measured off the drawing* rather than invented, which is the
 * whole point of the rule. If the character is one continuous form from base to
 * crown, the answer is no and there is **no `head` layer**: an owl, a blob or a
 * ball draws its face straight onto `torso`, and `headTilt`/`headDrop` then land
 * on nothing — exactly as `tail` droop already does for a character with no
 * tail. That is the correct outcome, not a gap to paper over. (Ears hang off the
 * torso in that case; see `buildLayers`.)
 *
 * The failure this rules out is a pivot chosen because the layer list wanted
 * one. `boomi` has no such line and so has no `head`; `ava` has no neck but a
 * definite collar at y≈140, so she does.
 *
 * `torsoFront` is the escape hatch for the opposite case: a head that belongs
 * *behind* the body. It is torso art that paints after the head — a shell rim, a
 * collar, a scarf — and it is nested inside `torso`, so it leans with the spine.
 * Laki's shell lives there. Note what it costs: once the head tucks under
 * something, `headDrop` is bounded on both sides (too much buries the mouth,
 * too little detaches the head), so a character using it wants that window
 * measured and tested rather than guessed.
 *
 * The same test applies to every other layer: no tail, no `tail`; wings map to
 * `farArm`/`nearArm` because that is the joint the rig swings, but only if they
 * actually swing.
 */
export type LayerName = 'shadow' | 'accBack' | 'tail' | 'farArm' | 'farLeg' | 'torso' | 'nearLeg' | 'nearArm' | 'earL' | 'earR' | 'head' | 'torsoFront' | 'accFront';
/**
 * Paint order for {@link LayerName}.
 *
 * Flat order only — it does not express the *nesting* (`head` inside `torso`,
 * ears inside `head`), which `buildLayers` owns. The two are checked against
 * each other by test rather than derived, because the nesting is what makes
 * transforms compound and a flat list cannot say it.
 */
export declare const LAYER_ORDER: LayerName[];
/** One layer: its markup plus the pivot every transform on it turns around. */
export interface RigLayer {
    art: string;
    /** transform origin in the 200×200 art space; `shadow` may omit it */
    origin?: [number, number];
}
export type RigLayers = Partial<Record<LayerName, RigLayer>>;
/**
 * Secondary silhouette cues — the body-shape half of an emotion.
 *
 * Brows and mouth carry the face; this carries the pose, so `sad` (slumped
 * forward, ears down, tail down) and `sleepy` (sunk, head lolled to one side,
 * ears half-down) read differently at thumbnail size where no face is legible.
 *
 * Deliberately *not* on {@link ActorFrame}: a puppeteer says "be sad", it does
 * not say "droop the ears 22 degrees". This is a per-character visual-design
 * concern, so it lives on the character config and is scaled by the frame's
 * existing `intensity`.
 *
 * All values are at intensity 1 and default to 0 (upright, neutral).
 */
export interface PostureSpec {
    /** torso lean at the hips, degrees; + = slumped forward */
    spine?: number;
    /** whole-body sink at the knees, art units; + = lower */
    sink?: number;
    /** head tilt, degrees; + = toward the near side */
    headTilt?: number;
    /** head drop at the neck, art units; + = chin down */
    headDrop?: number;
    /** ear / antenna / tuft angle, degrees; + = droop, − = perk (mirrored per side) */
    ears?: number;
    /** tail angle, degrees; + = down, − = up */
    tail?: number;
    /** arm hang, degrees; + = drawn in and down */
    arms?: number;
}
/** Per-emotion posture. Sparse — unlisted emotions use the neutral pose. */
export type PostureMap = Partial<Record<EmotionName, PostureSpec>>;
/** Static description of a character's art + rig anchors. */
export interface CharacterSpec {
    slug: string;
    name: string;
    role?: string;
    /** eye rig anchors — used by blink and gaze */
    eyes: {
        x: [number, number];
        y: number;
        r: number;
    };
    /**
     * y of the point just above the head, which effects are placed around.
     * Default: 3.6 eye radii above the eyes, which overshoots a short head.
     */
    crown?: number;
    /** eyelid / blink colour (matches the face) */
    lidColor: string;
    /** eyebrow stroke colour */
    browColor: string;
    /** the thin lips round the `u`, `sh` and `fv` shapes of a full mouth set; the muzzle's colour */
    lipColor?: string;
    /**
     * `'full'` draws all eleven mouth shapes, each with its own teeth and lips.
     * Without it the six extra names draw as the nearest of the five basic ones.
     */
    mouths?: 'full';
    /** softer upper lids: share of the usual drop, and lash line width in eye radii */
    lid?: {
        cover: number;
        line: number;
    };
    /**
     * Per-emotion silhouette cues. Optional: a character without it still poses
     * its face, it just holds one body shape.
     */
    posture?: PostureMap;
    /**
     * Gaits this character may be **phase-driven** through, as an explicit
     * opt-in.
     *
     * Structural capability is not intent. `canDrive` only asks whether the
     * required layers exist, so Laki — whose back flippers map onto the arm
     * slots, correctly, for its walk — reads as structurally able to fly. Nothing
     * in the geometry can tell a wing from a flipper, so eligibility is declared
     * rather than inferred.
     *
     * Omitted or empty means **no gait is phase-driven** and every gait takes the
     * CSS fallback. That default is deliberate: a new character opts in once its
     * limbs are known to swing the way a gait assumes, instead of inheriting a
     * wingbeat the moment it happens to grow two arms.
     */
    gaits?: readonly GaitName[];
    /**
     * `'weighted'` walks with lifting, planted feet, a weight shift and
     * follow-through, and eases in and out. Omitted: the plain limb swing.
     */
    walkStyle?: 'weighted';
    /**
     * Gestures this character must perform with its **whole body** rather than
     * with the limb the gesture names.
     *
     * The structural fallback already covers "no such limb". This covers the
     * other case: the limb exists, but the character's art bounds how far it may
     * travel, and the gesture asks for more. Laki's head tucks behind its shell,
     * so a 6.5-unit nod drops the mouth under the rim — the same wall its posture
     * window is measured against, arriving through a gesture instead.
     *
     * Declared rather than inferred, for the reason {@link CharacterSpec.gaits}
     * is: nothing in the geometry distinguishes "this limb cannot travel that far"
     * from "this limb is drawn small". The alternative — scaling every gesture
     * down until it fits the most constrained character on the roster — makes one
     * character's shell everybody's problem.
     */
    gestureFallback?: readonly Gesture[];
    /**
     * 3D only: how far below the usual the hands meet in a `clap`, art units.
     * For a character whose muzzle or beak they would otherwise cover.
     */
    clapDrop?: number;
    /**
     * 3D only: how much lower hands or wings close in a `clap` or `hug`, art
     * units, so that they stay under the mouth. Counts for broad wings too.
     */
    meetDrop?: number;
    /**
     * How far, in degrees, the near arm may swing **up** in gestures and 2D
     * performances. A gesture that asks for more is scaled down to fit, keeping
     * its shape. For a near arm that roots on the face and would cross the eyes,
     * like the elephant's trunk. Omit for no limit.
     */
    armReach?: number;
    /**
     * This character's own 2D arm poses for a gesture, in place of the shared
     * ones (and not scaled by `armReach`: they are authored for this body). Only
     * the poses change; timing stays the library's. 3D has its own tables.
     * A character without arms can give `rig-body`, with `lyr-earL` / `lyr-earR`,
     * to act the gesture out its own way instead of the shared body fallback;
     * those play in 3D too.
     */
    gestureArms?: Partial<Record<Gesture, Partial<Record<'lyr-nearArm' | 'lyr-farArm' | 'lyr-earL' | 'lyr-earR' | 'rig-body', readonly Pose[]>>>>;
    /**
     * Where 2D paint order differs from {@link LAYER_ORDER}. `front` arms paint
     * over the body (the near arm over head and ears too, the far arm over the
     * torso, under the head); a `behind` near leg is tucked under the body, as
     * the far one is.
     */
    stacking?: {
        front?: readonly ('nearArm' | 'farArm')[];
        behind?: readonly 'nearLeg'[];
    };
    /**
     * This character's motion-engine tuning — which layers are soft, how stiff,
     * how far the head turns, how deep each layer sits. Sparse: anything omitted
     * comes from `DEFAULT_MOTION`, and `false` switches a driver off. See
     * `src/motion.ts`. The engine itself has no per-character code; this is the
     * only place a character differs.
     */
    motion?: MotionOverrides;
    /**
     * This character's 3D body for the three.js renderer
     * (`pixel-wizards-charachters/three`), as primitives per layer in the same
     * art space as the SVG. Optional: a character without it is SVG-only. See
     * `src/body3d.ts`.
     */
    body3d?: Body3DSpec;
    /**
     * Produce the SVG fragments for a given emotion pose. `art` must expose the
     * rig hooks: `.iris[data-r]` groups, one `.browsG` group, and `#mouthG`.
     *
     * Returning `layers` opts the character into the articulated rig; the rig
     * then drives limbs by rotating groups instead of re-rendering. `art` stays
     * the fallback for characters not yet converted, so the two coexist.
     */
    render(ctx: {
        emotion: EmotionSpec;
        intensity: number;
    }): {
        grads: string;
        art: string;
        layers?: RigLayers;
        mouth: {
            cx: number;
            cy: number;
            color: string;
            beak?: boolean;
        };
    };
}
/**
 * A pose laid over the drawing while an effect acts: an open mouth and a filled
 * chest. Nothing of it is written to the frame.
 *
 * @internal
 */
export interface ActPose {
    /** how far open the mouth is, 0..1 */
    mouth: number;
    /** how full the chest is, 0..1 */
    inhale: number;
}
