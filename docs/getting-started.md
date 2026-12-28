# Getting started

A character is a puppet. An `ActorFrame` is one moment of performance: emotion,
lip-sync, gaze, brows, gestures and locomotion. You emit frames; the renderer
performs them. The frame is plain data, whether it comes from your lesson logic,
a model, a timeline or UI sliders.

A model can drive the cast through [AI control](ai.md), within limits you set,
and [effects](effects.md) add hearts, confetti and more.

## Install

```bash
npm install actorpals
```

The package has no runtime dependencies. React (18 or later) and three.js
(0.160 or later) are optional peers: install them only if you use
`actorpals/react` or `actorpals/three`. It ships ES modules only, and needs
Node 18 or later where it is imported on a server.

## Quick start: plain HTML

No bundler needed. Save this next to `node_modules` and serve the folder over
HTTP (browsers do not load modules from `file://`), for example with
`npx serve`.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>A buddy</title>
<div id="buddy" role="img" aria-label="Roozi"></div>
<button id="cheer">Cheer</button>
<script type="module">
  import { ActorRig, CHARACTERS } from './node_modules/actorpals/dist/index.js'

  const rig = new ActorRig(CHARACTERS.roozi, { size: 200 }).mount(document.getElementById('buddy'))
  rig.apply({ emotion: 'happy' })
  document.getElementById('cheer').onclick = () => rig.playGesture('cheer')
</script>
</html>
```

With a bundler, the same in TypeScript:

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

const el = document.getElementById('actor')! // any element of your page
const rig = new ActorRig(CHARACTERS.pashmak!, { size: 200 }).mount(el)
rig.apply({ emotion: 'excited', locomotion: 'walk', speed: 1.4 })
rig.speak('Pashmak is here')
```

## Quick start: React

```tsx
import { CharacterActor } from 'actorpals/react'

export function Buddy() {
  return (
    <div role="img" aria-label="Roozi, happy">
      <CharacterActor character="roozi" frame={{ emotion: 'happy' }} size={180} />
    </div>
  )
}
```

More in [React](react.md).

## Quick start: 3D

```bash
npm install actorpals three
```

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>A buddy in 3D</title>
<script type="importmap">
  { "imports": { "three": "./node_modules/three/build/three.module.js" } }
</script>
<div id="buddy" role="img" aria-label="Roozi"></div>
<script type="module">
  import { CHARACTERS } from './node_modules/actorpals/dist/index.js'
  import { ThreeActor } from './node_modules/actorpals/dist/three/index.js'

  const actor = new ThreeActor(CHARACTERS.roozi, { size: 300 }).mount(document.getElementById('buddy'))
  actor.apply({ emotion: 'happy', yaw: 0.6 })
</script>
</html>
```

With a bundler, import from `actorpals` and `actorpals/three`. More in [3D](3d.md).

## The characters

```ts
import { CHARACTERS, CHARACTER_SLUGS } from 'actorpals'
```

<p align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/cast.png" alt="The 15 characters in 3D, each with its name" width="846"></p>

There are 15 characters:

| slug | name | role |
| --- | --- | --- |
| `roozi` | Roozi | Words |
| `ava` | Ava | Conversation |
| `pashmak` | Pashmak | Stories |
| `laki` | Laki | Review |
| `tondpa` | Tondpa | Games |
| `boomi` | Boomi | Letters |
| `khersi` | Khersi | Math |
| `simorgh` | Simorgh | Guide |
| `charkhi` | Charkhi | Roads |
| `robo` | Robo | Questions |
| `kian` | Kian | Explorer |
| `nova` | Nova | Science |
| `dino` | Dino | Science |
| `nilu` | Nilu | Music |
| `fili` | Fili | Memory |

The cast spans animals (`roozi`, `pashmak`, `laki`, `tondpa`, `boomi`,
`khersi`, `dino`, `nilu` a penguin, `fili` an elephant), a fantasy creature
(`simorgh`), human kids (`ava`, `kian`, `nova`), vehicles with faces
(`charkhi`), and robots (`robo`). See "Roster categories" in
[CONTRIBUTING.md](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/CONTRIBUTING.md) for what
each category needs from the rig.

## A picker

`createCharacterPicker` draws the whole cast as a radio group, so a child (or
you) can choose.

```ts
import { ActorRig, CHARACTERS, createCharacterPicker } from 'actorpals'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
createCharacterPicker(document.getElementById('picker')!, {
  value: 'roozi',
  onSelect: (slug) => rig.apply({ character: slug }),
})
```

The React and vanilla pickers move with the arrow keys, Home and End. `label`
names the group for screen readers (default `'character'`).

## The contract: `ActorFrame`

```ts
import type { EmotionName, VisemeName, Gesture } from 'actorpals'

interface ActorFrame {
  character: string          // slug, e.g. "roozi" — switches character; see below
  emotion: EmotionName
  intensity: number          // 0..1 — scales brows, squint/widen and body tempo
  viseme: VisemeName         // the mouth shape; 'rest' when not speaking
  mouthOpen: number          // 0..1 — overrides the viseme's openness when > 0
  gaze: { x: number; y: number } // each -1..1, (0,0) = looking at the child
  browRaise: number          // 0..1 — independent brow lift
  locomotion: 'idle' | 'walk' | 'fly' | 'roll'
  speed: number              // ~0.5..2 motion tempo multiplier
  facing: 'left' | 'right'
  gesture: Gesture | null    // one-shot action
  yaw?: number               // -1..1 turn toward three-quarter view, 0 = front
}
```

`defaultFrame(slug)` gives a sensible resting frame. Partial frames merge onto
the current one, so you only send what changes:

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
rig.apply({ emotion: 'sad' })
```

A frame that names a different registered character switches to it, so
`rig.apply({ character: 'ava' })` and `rig.setCharacter(CHARACTERS.ava!)` do the
same thing. The built-in roster is registered unless you import from
[`/core`](performance.md#smaller-bundles-core). An unknown name is reported through
`onInvalidFrame` and the current character stays. To switch to your own
`CharacterSpec` by name, pass it to `registerCharacters` or add it to
`CHARACTERS`; `setCharacter` takes it either way. In React, use the `character`
prop.

Numbers are checked too: a value that is not a finite number (`intensity:
'high'`, `mouthOpen: NaN`) is reported and the current value kept. A finite
number outside its range is clamped.

**Emotions** — `neutral` `happy` `excited` `thinking` `encouraging` `sad`
`surprised` `sleepy` `love` `confused` `proud` `shy`

**Gestures** — `wave` `jump` `spin` `nod` `shake` `shrug` `point` `clap`
`bounce` `nuzzle` `cheer` `highfive` `hug` `stretch` `bow` `dance` `wiggle`
`giggle` `peek` `stomp` `tilt` `sneeze`

Each emotion poses the whole body, not just the face — spine, head tilt, ear
droop, tail carriage — so it reads at thumbnail size. Blink rate, gaze bias and
idle eye movement all follow from it too, with no extra work from you.

## Options

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

new ActorRig(CHARACTERS.roozi!, {
  size: 200,
  blink: true,
  micro: { amount: 1, saccade: 1 },      // idle breathing and eye movement; 0 disables
  reducedMotion: 'auto',                 // 'auto' | boolean — see accessibility.md
  emotions: { happy: { squint: 0.5 } },  // retune the presets per character
  interpolation: { gazeX: { duration: 200 } },
  motion: { depth: false },              // tune or switch off the motion engine — see motion.md
  onFrame: (f) => (document.title = f.emotion),
  onSettled: (f) => console.log('pose', f),
  onGestureBlocked: (g, reason) => console.log(g, reason),
  onInvalidFrame: (i) => console.warn(i),  // named something that does not exist
})
```

**Bad values do not throw, and do not pass silently.** If a frame names an
`emotion`, `viseme`, `gesture`, `locomotion` or `facing` the library does not
have — `emotion: 'joy'` instead of `'happy'`, or `locomotion: 'run'` — the rig
keeps what the character is already doing and reports it through
`onInvalidFrame` (`{ channel, value, kept }`). An unknown *gesture* is dropped
rather than held, since holding it would replay a movement you never asked for.
`rig.frame` therefore never reports a state the character is not actually in.
This is for the
case the types cannot cover: a model producing frames as JSON, where `as
ActorFrame` at the boundary is a promise the caller cannot keep. Throw from
inside the callback if you would rather fail fast, or call the exported
`sanitizeFrame(frame, current?)` yourself before applying.

**`onFrame` fires every tick of a transition** — roughly 18 times for a 300ms
change at 60fps. That is deliberate: the rendered frame really does change each
tick. Use it for cheap mirroring (a debug readout, a store write), and use
**`onSettled`** for anything expensive — network calls, analytics, persistence,
React `setState`. It fires once, when every channel has arrived.

## Static SVG (SSR, thumbnails, tests)

```ts
import { renderActorSVG, CHARACTERS, defaultFrame } from 'actorpals'

const svg = renderActorSVG(CHARACTERS.laki!, { ...defaultFrame('laki'), emotion: 'sad', gaze: { x: 0.6, y: 0 } }, 200)
```

The static render is what a mounted rig shows once it settles on the same
frame: emotion and posture, mouth, `facing`, gaze (the eyes, and the head
turning after them), `browRaise`, `yaw`, and a locomotion's lean. What only
exists over time is left out: blinks, breathing, the gait cycle, gestures and
the emotion's idle loop.

If the rig that takes over on the client has a `motion` option, pass the same
one so the two match:

```ts
import { renderActorSVG, CHARACTERS, defaultFrame } from 'actorpals'

renderActorSVG(CHARACTERS.laki!, defaultFrame('laki'), 200, undefined, { motion: { depth: { travel: 9 } } })
```

The art refers to its gradients and clip paths by id. If one page holds two
static renders of a character, give each its own suffix, or hiding one (a
closed menu, `display: none`) can blank parts of the other:

```ts
import { renderActorSVG, CHARACTERS, defaultFrame } from 'actorpals'

renderActorSVG(CHARACTERS.laki!, defaultFrame('laki'), 200, undefined, { idSuffix: 'menu' })
```

It stays deterministic, so use the same suffix on the server and the client.
`<CharacterActor>`, `<CharacterPicker>`, `createCharacterPicker` and a mounted
rig do this for you.

## Good to know

- The rig owns its DOM and mutates it imperatively, so lip-sync, gaze and
  gestures never re-render React. A full redraw happens only when the drawn art
  changes (character, emotion or facing).
- Walk and fly are phase-driven for characters with limb layers; the rest keep a
  stylized CSS body-mechanic (bob, lean, wing-flap). Either way you just set
  `locomotion`.
- React is an optional peer dependency, needed only for the
  `actorpals/react` entry point.

## The studio

An interactive studio lives in the repository — the 2D and 3D renderers side by
side, frame parameters as live controls, the performance states, reactions and
pause, text lip-sync, gaze that follows the pointer, and a live JSON view of the
actor contract. `?c=<slug>` opens on a character and `?reduced=1` forces reduced
motion. Petting works on the 2D view only.

Two things in it are worth knowing about:

- **The picker is the library's own**, `createCharacterPicker` — the same roster
  the React `<CharacterPicker>` renders. The studio does not keep a list of
  characters, and neither picker does.
- **The transport scrubs one clip a frame at a time.** Pick a gesture or a gait
  cycle, press ⏸, and step with ◀︎ / ▶︎ or the arrow keys. The ribbon under the
  slider marks the *derived* beats — the anticipation before the action and the
  settle after it, which appear in no `poses` array and are the parts hardest to
  judge at speed. A gesture is held by pausing its real CSS animation on a
  negative delay; a gait is held by pinning the driver's phase. Nothing is
  re-derived for the preview, so what you are stepping through is what ships.
  Gestures a character routes to its whole body, or refuses outright in the
  current locomotion, are labelled as such rather than quietly doing nothing.

The studio is **not** part of the npm package:

```bash
git clone https://github.com/hamedafzali/PixelWizardsCharachters.git
cd PixelWizardsCharachters && npm install && npm run demo
```
