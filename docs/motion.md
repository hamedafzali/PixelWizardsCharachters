# Motion and tuning

## Frames are eased, not snapped

`apply()` sets a goal; the rig travels toward it with a per-channel duration,
delay and curve. So the DOM does not necessarily match `frame` the instant
`apply()` returns — which is what makes the motion read as performance rather
than as a state change.

| channel | duration | delay | curve |
|---|---|---|---|
| `viseme` | 0 | 0 | snap — a blended viseme is mush |
| `mouthOpen` | 40ms | 0 | easeOut |
| `gazeX` / `gazeY` | 90ms | 18ms | easeOutQuint — ballistic, like a real saccade |
| `emotion` | 0 | 0 | snap |
| `intensity` | 260ms | 20ms | easeInOut — the emotion arrives, then deepens |
| `browRaise` | 300ms | 90ms | easeOutBack — trails and overshoots, so it reads as a reaction |
| `speed` | 400ms | 0 | easeInOut |
| `yaw` | 320ms | 30ms | easeInOut |
| `locomotion` | 0 | 60ms | snap, after a beat |
| `facing` / `gesture` / `character` | 0 | 0 | snap |

Override any of it:

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

new ActorRig(CHARACTERS.roozi!, { interpolation: { gazeX: { duration: 200 } } })
```

`rig.goal` is what you last asked for, `rig.frame` is what is on screen, and
`rig.settling` is true while they differ. `rig.finish()` lands everything at
once — as does `prefers-reduced-motion`, automatically.

## Motion: springs, attention, weight, depth

On top of the poses, every rig runs one shared **motion engine**
(`MotionEngine`, in `src/motion.ts`). It has four drivers, and each one is
configured by settings. None of them has code for a particular character.

| driver | what it does |
| --- | --- |
| `secondary` | Ears and tail are springs that chase their pose, so they lag a head turn and overshoot a little when it stops. Per layer: `spring {freq, damping}`, `inertia`, `lift`, `drag`, `limit` (the largest lag allowed, in degrees). |
| `attention` | The head turns toward the gaze, a little behind the eyes (`turn`, `pitch`, `tilt`, `torsoFollow`, `spring`). A big look also triggers a blink (`blink: {threshold, cooldown}`, or `false` to turn it off). |
| `body` | The body leans while moving (`lean.walk/roll/fly`, scaled by `speed`) and rocks back when it stops. A change of emotion pops the body by that emotion's `energy`, and landing from flight squashes it (`pop`, `land`, `popSpring`). Area is kept: as the body stretches taller it gets narrower. |
| `depth` | `ActorFrame.yaw` slides each layer by its `depth` (far layers one way, near layers the other) and moves the face and the gradient shading. Together these fake a three-quarter view. A sideways look also turns the head a little (`follow`). |

Settings resolve in three layers. `DEFAULT_MOTION` comes first, then the
character's `CharacterSpec.motion`, then `RigOptions.motion`, and later layers
win. Any driver, layer or blink can be `false` to turn it off. An object given
after a `false` starts again from the defaults.

```ts
import { ActorRig, CHARACTERS, type CharacterSpec } from 'actorpals'

// on a character spec: stiffer, shorter-swinging antennae
const stiff: CharacterSpec = {
  ...CHARACTERS.robo!,
  motion: { secondary: { layers: { earL: { spring: { freq: 5, damping: 0.3 }, limit: 10 } } } },
}

// per rig, at runtime
const rig = new ActorRig(stiff).mount(document.getElementById('actor')!)
rig.setMotion({ depth: false, attention: { turn: 5 } })
console.log(rig.motion) // the resolved settings
```

When the character is at rest (gaze 0, idle, yaw 0) the engine adds nothing.
Wherever the rig has to hold still, the springs land at once with no wobble:
reduced motion, `finish()`, `pinGaitPhase()` and `scrubGesture()`.
