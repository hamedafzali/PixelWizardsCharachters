# PixelWizardsCharachters

A framework-agnostic library of animated, **actable** children's characters.

<p align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/gallery.gif" alt="All ten characters turning in 3D" width="680"></p>

A character is a puppet. An `ActorFrame` is one moment of performance — emotion,
Persian and English lip-sync, gaze, brows, gestures and locomotion. You emit frames; the rig
performs them. The frame is plain data, whether it comes from an AI, a timeline
or UI sliders. On top of it, a [`Performer`](#performing-states-and-reactions)
gives a character looping states, reactions and idle life.

Zero runtime dependencies. Ships ESM + TypeScript types. React is optional.

## Install

```bash
npm install pixel-wizards-charachters
```

## Quick start

### React

```tsx
import { CharacterActor } from 'pixel-wizards-charachters/react'

<CharacterActor
  character="roozi"
  frame={{ emotion: 'happy', intensity: 0.8, gaze: { x: 0.3, y: -0.2 } }}
  size={180}
/>
```

Every `ActorRig` option is a prop: `onFrame`, `onSettled`, `onGestureBlocked`,
`onInvalidFrame`, `reducedMotion`, `motion`, `micro`, `interpolation`, as well as
`emotions`, `size` and `blink`. Callbacks, `emotions` and `motion` change live;
pass a new function and the next frame calls it. `character`, `size`, `blink`,
`reducedMotion`, `micro` and `interpolation` rebuild the rig, which carries on
with the current `frame`. `micro` and `interpolation` are compared by value.
`emotions` and `motion` are compared by identity, so memoize them.

For speech and gestures, use `useActor()`. Its calls mutate the DOM directly and
never trigger a React re-render:

```tsx
import { CharacterActor, useActor } from 'pixel-wizards-charachters/react'

export function Greeter() {
  const actor = useActor()
  const greet = () => {
    actor.speak('Hello my friend') // a SpeechHandle, or undefined before mount
    actor.playGesture('wave', { onEnd: (how) => console.log(how) }) // 'done', 'interrupted', …
  }
  return (
    <>
      <CharacterActor character="roozi" rigRef={actor.rigRef} />
      <button onClick={greet}>Say hello</button>
    </>
  )
}
```

`actor.rig` is the mounted `ActorRig` (or `null`), and the component re-renders
when it changes. `rigRef` also still takes a plain ref object or a callback ref.

**Server rendering.** Until the rig mounts — on the server, and on the client's
first paint — `<CharacterActor>` holds the static SVG of its `frame` (see
[Static SVG](#static-svg-ssr-thumbnails-tests)). A settled rig matches that
render part for part, so hydration is clean and the hand-over does not jump.
`ssr={false}` renders an empty `<div>` there instead.

An unknown `character` renders nothing, and outside production builds it logs a
console warning once per name.

### Vanilla DOM

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const el = document.getElementById('actor')! // any element of your page
const rig = new ActorRig(CHARACTERS.pashmak!, { size: 200 }).mount(el)
rig.apply({ emotion: 'excited', locomotion: 'walk', speed: 1.4 })
rig.speak('Pashmak is here')
```

### Static SVG (SSR, thumbnails, tests)

```ts
import { renderActorSVG, CHARACTERS, defaultFrame } from 'pixel-wizards-charachters'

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
import { renderActorSVG, CHARACTERS, defaultFrame } from 'pixel-wizards-charachters'

renderActorSVG(CHARACTERS.laki!, defaultFrame('laki'), 200, undefined, { motion: { depth: { travel: 9 } } })
```

The art refers to its gradients and clip paths by id. If one page holds two
static renders of a character, give each its own suffix, or hiding one (a
closed menu, `display: none`) can blank parts of the other:

```ts
import { renderActorSVG, CHARACTERS, defaultFrame } from 'pixel-wizards-charachters'

renderActorSVG(CHARACTERS.laki!, defaultFrame('laki'), 200, undefined, { idSuffix: 'menu' })
```

It stays deterministic, so use the same suffix on the server and the client.
`<CharacterActor>`, `<CharacterPicker>`, `createCharacterPicker` and a mounted
rig do this for you.

The React and vanilla pickers move with the arrow keys, Home and End. `label`
names the group for screen readers (default `'character'`).

## The characters

```ts
import { CHARACTERS, CHARACTER_SLUGS } from 'pixel-wizards-charachters'
```

<table>
<tr><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-roozi.gif" alt="Roozi turning in 3D" width="130"><br><code>roozi</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-ava.gif" alt="Ava turning in 3D" width="130"><br><code>ava</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-pashmak.gif" alt="Pashmak turning in 3D" width="130"><br><code>pashmak</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-laki.gif" alt="Laki turning in 3D" width="130"><br><code>laki</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-tondpa.gif" alt="Tondpa turning in 3D" width="130"><br><code>tondpa</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-boomi.gif" alt="Boomi turning in 3D" width="130"><br><code>boomi</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-khersi.gif" alt="Khersi turning in 3D" width="130"><br><code>khersi</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-simorgh.gif" alt="Simorgh turning in 3D" width="130"><br><code>simorgh</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-charkhi.gif" alt="Charkhi turning in 3D" width="130"><br><code>charkhi</code></td><td align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/turntable-robo.gif" alt="Robo turning in 3D" width="130"><br><code>robo</code></td></tr>
</table>

Five categories: animals (`roozi`, `pashmak`, `laki`, `tondpa`, `boomi`,
`khersi`), a fantasy creature (`simorgh`), a human kid (`ava`), vehicles
with faces (`charkhi`), and robots (`robo`). See "Roster categories" in `CONTRIBUTING.md` for what
each category needs from the rig, and what — so far — it hasn't.

## Smaller bundles: `/core`

`pixel-wizards-charachters`, `/react` and `/three` register the whole roster,
so an app that imports from them carries all ten characters' art. To ship only
some, import the renderer from `/core` and the characters from `/characters`,
and your bundler drops the rest:

```ts
import { ActorRig, registerCharacters } from 'pixel-wizards-charachters/core'
import { roozi, ava } from 'pixel-wizards-charachters/characters'

registerCharacters(roozi, ava) // lets apply({ character }) switch between them
const rig = new ActorRig(roozi).mount(document.getElementById('actor')!)
rig.apply({ character: 'ava' })
```

In 3D the same pair is `/three/core`:

```ts
import { ThreeActor } from 'pixel-wizards-charachters/three/core'
import { robo } from 'pixel-wizards-charachters/characters'

new ThreeActor(robo, { size: 300 }).mount(document.getElementById('actor')!)
```

| entry | what is in it |
| --- | --- |
| `/core` | `ActorRig`, `renderActorSVG`, `drawMouth`, `textToVisemes`, `VISEMES`, `defaultFrame`, `registerCharacters`, `RIG_CSS`, `artKeyOf` |
| `/characters` | each character by name (`roozi`, `ava`, `pashmak`, `laki`, `tondpa`, `boomi`, `khersi`, `simorgh`, `charkhi`, `robo`), and `CHARACTERS`, `CHARACTER_SLUGS` |
| `/three/core` | `ThreeActor`, `ActorModel`, `registerCharacters` |

`registerCharacters(...specs)` takes your own `CharacterSpec`s too. A later
spec with the same `slug` replaces the earlier one. You need it only for
switching by name: the constructor and `setCharacter` take the spec itself.
Types for speech and the other helpers are imported from the main entry with
`import type`, which adds nothing to a bundle. There is no `/core` form of the
React components.

## The contract: `ActorFrame`

```ts
import type { EmotionName, VisemeName, Gesture } from 'pixel-wizards-charachters'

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
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
rig.apply({ emotion: 'sad' })
```

A frame that names a different registered character switches to it, so
`rig.apply({ character: 'ava' })` and `rig.setCharacter(CHARACTERS.ava!)` do the
same thing. The built-in roster is registered unless you import from
[`/core`](#smaller-bundles-core). An unknown name is reported through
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

## Faces

Each emotion has its own face. A speaking character keeps the mouth corners of
its emotion, and a beaked one makes the same expressions with its beak.

| emotion | mouth | eyes | mark | also |
| --- | --- | --- | --- | --- |
| `neutral` | soft, a little open | open | | |
| `happy` | big smile | joyful | | |
| `excited` | grin | stars | sparkles | |
| `thinking` | to one side | open | dots | looks up and aside |
| `encouraging` | big smile | wink | cheer bursts | |
| `sad` | frown | drooping lids | tear | looks down |
| `surprised` | round | wide | | |
| `sleepy` | yawn | heavy lids | zzz | |
| `love` | big smile | hearts | blush | |
| `confused` | wavy | open | question mark | looks up and aside |
| `proud` | smirk | contented | sparkle | chin up |
| `shy` | tiny | low lids | blush | looks down |

The look of an emotion is its `EmotionSpec` (`mouth`, `eyes`, `mark`, `brow`,
`squint`, `wide`, `gaze`), which the `emotions` option retunes per character.

## Gestures

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
rig.playGesture('clap')
// or as part of a frame:
rig.apply({ gesture: 'clap' })
```

Through the frame, a gesture starts when the value you send **changes**. A
driver that sends its whole frame every tick, `gesture: 'clap'` included,
claps once, not after every clap. To repeat the same gesture, send `null` in
between or call `playGesture`, which plays every time it is called. A frame
that leaves `gesture` out changes nothing.

Where the hands meet (`clap`, `hug`), the SVG rig moves the arm groups to the
front of `.lyr-torso` while the gesture runs and puts them back when it ends.

`playGesture` takes an `onEnd` callback, called once however the gesture ends:

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
rig.playGesture('wave', { onEnd: (how) => { /* 'done' | 'blocked' | 'skipped' | 'interrupted' */ } })
```

`blocked` and `skipped` (an unknown name, reduced motion, nothing to move) are
reported right away. `interrupted` means a restart, another gesture taking its
parts, or a character switch cut it short.

`stopGesture()` ends every gesture now playing, one sent through the frame too:
each `onEnd` is told `'interrupted'`, `gesture` becomes `null` and the parts ease
to rest in about 0.2 s (at once when paused or under reduced motion). With
nothing playing it does nothing.

A destroyed rig calls nothing, also when `destroy()` is made inside one of its
own callbacks. The one exception is a line being spoken: it ends `'stopped'`, so
its `onEnd` is called and `done` resolves.

Not every gesture fits every situation, and the library resolves that for you in
one of two ways:

- **It substitutes.** A character with no arms still waves — with its whole
  body. Same if a walk cycle currently owns the arms.
- **It refuses.** You cannot jump while flying. Nothing plays, and the optional
  `onGestureBlocked` callback tells you why.

### Room to move

The tall characters nearly fill their 200×200 box, so anything that rises, like
`jump`, `bounce`, `stretch`, a `correct` reaction or the `speaking` state, goes
above it. A 2D rig draws there (its `svg` has `overflow: visible`), and a
`ThreeActor`'s canvas is larger than its box for the same reason, so nothing is
cut and the character keeps its size. Leave about a quarter of the height free
above it, or it passes over what is there, and do not put `overflow: hidden`
close around it. With `overflow: false` a `ThreeActor` keeps to its box and cuts.

`jump`, `bounce`, `clap`, `dance`, `peek` and `stomp` need footing (`idle` or `walk`); everything else
also plays while flying or rolling. To check before offering a button:

```ts
import { planGesture, GESTURE_DURING } from 'pixel-wizards-charachters'
```

## Performing: states and reactions

A `Performer` plays what a lesson or a chat needs on top of the frame: a state
that loops while something goes on, a one-shot reaction to what just happened,
and small idle movements when nothing does. It works over `ActorRig`,
`ThreeActor` or `ActorModel`, runs on the renderer's own clock, and is exported
from the main entry (not from `/core`).

```ts
import { ActorRig, CHARACTERS, Performer } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
const show = new Performer(rig, { seed: 7 })

show.setState('listening')
show.react('correct', { size: 'big', onEnd: (how) => console.log(how) })
show.pause()
show.resume()
show.setState('idle')
show.destroy() // before, or along with, rig.destroy()
```

**States** loop until you set another one: `listening`, `thinking`, `speaking`,
`waiting`, `sleeping`, and `'idle'` to leave. Changes crossfade. `speaking` is
body language only; drive the mouth with `speak()`.

**Reactions** play once over the current state, which carries on afterwards.
`react('correct', { size })` takes `'small'` (a nod), `'medium'` (the default) or
`'big'` (the whole body); `react('tryAgain')` is the gentle answer to a miss.
Each of the built-in characters has its own manner.

**The queue** holds one reaction.

| while a reaction plays, you ask for | what happens |
| --- | --- |
| one that ranks higher (only a big `correct` does) or a different one of equal rank | it replaces the first, which ends `'interrupted'` |
| one that ranks lower | it waits its turn |
| the same one again in its first 60% | it is `'dropped'`, so a button pressed repeatedly does not stutter |
| the same one later | it waits its turn |
| another while one already waits | the newest waits; the older one is `'dropped'` |
| `playGesture`, or one that replaces the current reaction, while one waits | the waiting one is `'dropped'` |

`onEnd` is called once with a `PerformEnd`: `'done'`, `'interrupted'` or
`'dropped'`. `'dropped'` can be reported from inside the `react` call.

**Callbacks.** The performer finishes updating itself before it calls you, so
`onEnd` may call anything on it, `destroy()` included. One `onEnd` never runs
inside another: those caused by a call you make from a callback run when that
callback returns. An exception thrown by a callback is reported as an uncaught
error and the animation carries on.

Every request the performer has taken gets exactly one `onEnd`. That holds when
an `onEnd` destroys the performer while `react()` or `playGesture()` is replacing
a reaction: the new request is then reported `'interrupted'`. Requests made after
`destroy()` are ignored, and their `onEnd` is not called. A destroyed rig or
actor still calls nothing, so a gesture that is playing when you destroy the
renderer itself is never reported: call `show.stop()` first if you need it.

**Unknown names** do not throw. `setState`, `react` or a reaction `size` that
the performer does not have is reported to the `onInvalidFrame` option of
`new Performer` (`channel` is `'state'`, `'reaction'` or `'size'`). The state is
kept, an unknown reaction ends `'dropped'`, and an unknown size plays as
`'medium'`.

**Interruption.** A new state never cuts a reaction. `show.playGesture()` does:
the performance steps out of the way, plays the library gesture, and comes back.
Call it on the performer and not on the renderer while a performer is attached,
so the two do not move the same parts. While a character walks, flies or rolls,
the locomotion keeps its arms and legs.

**Face.** A state or reaction sets `emotion`, `intensity`, `gaze` and
`browRaise`, and puts back the face from before it started when it ends (or the
one you gave `setFace`). A frame you send meanwhile overrides the state's face until the performer next
changes it, and is lost when the old face comes back, so leave those four fields
out while one plays. Pass `face: false` to keep
the face entirely yours.

**Idle life and seeding.** In `'idle'`, the character makes a small movement
every 3 to 7 seconds, bigger ones after 15, and dozes off after 45. Anything
the app does with the character wakes it: speaking, a gesture, walking,
changing its frame, or a call on the performer. Call `wake()` when the person
does something else. Set the times with
`idle: { second, sleep }`, or turn it off with `idle: false`. `seed` (default 1)
makes idle choices and blinks repeatable: two performers with one seed, given
the same calls, move alike, which keeps a 2D and a 3D view in step.

**Pause.** `pause()` freezes the whole character: loops and reactions, blinks,
idle motion, springs, gestures and the mouth. `resume()` carries on from there.
Speech holds its place; a `speak()` made while paused interrupts the held one
and waits for `resume()`.
**It does not pause your sound.** With `speak(text, { audio })` the mouth is held
while the audio plays on, so pause the audio element yourself. If the audio ends
meanwhile, the end is reported at `resume()`. The renderers have `pause()` and
`resume()` of their own, which the performer calls.

**Stopping.** `show.stop()` ends the reaction, the gesture, the idle movement and
the state, and leaves the character `'idle'` with your own face; a paused one is
at rest at once. Each request still waiting is told once, `'interrupted'`, or
`'dropped'` if it never began. No exit movement plays, and speech carries on
(stop it through its handle). A gesture you ask for from one of those callbacks
plays. A renderer of your own needs a `stopGesture()` for its gestures to stop.

`show.setFace({ emotion, intensity, gaze, browRaise, yaw })` sets your own face:
it shows at once, also during a state or a reaction, and is what comes back
afterwards. Channels you leave out keep their value. `show.face` reads it, also
while another face is showing.

**Renderer changes and destroy.** When a `ThreeActor` changes renderer, the
state, the queue and the pause carry over. Speech and a running gesture end
`'interrupted'`. Destroying the actor does **not** destroy the performer, and
pending reactions are only reported when it is destroyed: call
`show.destroy()`. That reports a running reaction `'interrupted'` and a waiting
one `'dropped'`, puts the face back, and afterwards the performer calls nothing
of its own. A gesture the renderer is already playing is still the renderer's to
report.

**Room to move.** Jumps, stretches and hops go past the box; see
[Room to move](#room-to-move).

In React, attach it from a callback ref:

```tsx
import { useEffect, useRef, useState } from 'react'
import { Performer, type ActorRig } from 'pixel-wizards-charachters'
import { CharacterActor } from 'pixel-wizards-charachters/react'

export function Tutor() {
  const [rig, setRig] = useState<ActorRig | null>(null)
  const show = useRef<Performer | null>(null)
  useEffect(() => {
    if (!rig) return
    const performer = new Performer(rig)
    show.current = performer
    return () => performer.destroy()
  }, [rig])
  return (
    <button onClick={() => show.current?.react('correct')}>
      <CharacterActor character="roozi" rigRef={setRig} />
    </button>
  )
}
```

## Effects

Hearts, stars, confetti, sleep Zzz, tears and a soft cartoon fire, over any
mounted `ActorRig` or `ThreeActor`. They are a separate entry.

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'
import { effect } from 'pixel-wizards-charachters/effects'

const rig = new ActorRig(CHARACTERS.roozi).mount(document.body)
const hearts = effect(rig, 'hearts')
hearts.done.then((how) => console.log(how))
const sleeping = effect(rig, 'zzz') // runs until stop()
sleeping.stop()
```

| effect | lasts | under reduced motion |
| --- | --- | --- |
| `hearts` | 2 s | still picture |
| `stars` | 1.4 s | still picture |
| `confetti` | 2.4 s | nothing |
| `zzz` | until `stop()` | still picture |
| `tears` | until `stop()` | still picture |
| `fire` | 1.85 s | nothing |

For `fire` the character breathes in, opens its mouth while the flame burns and
then goes back to the face it had. Speech keeps the mouth while a line is being
said.

`duration` (seconds) and `seed` are options. `done` resolves `'done'`,
`'stopped'`, `'interrupted'` (the same effect started again on that actor),
`'destroyed'` or `'skipped'` (not mounted, or left out under reduced motion).
An effect holds while the actor is paused and stays through a lost 3D context.

Each is an SVG layer over the actor, and may reach outside its box, so leave
room or expect it to overlap what is next to it. `zzz`, `tears` and `stars`
hide the emotion's own mark of the same kind while they play. Fire always goes
sideways, never toward the viewer, and nothing flashes: every repeating change
is slower than three a second. An effect starts no expression or gesture of
its own, so set those yourself.

## Let an AI direct the characters

`pixel-wizards-charachters/ai` turns what a model says into what the characters
do, inside limits you set. It is a separate entry point, so apps that do not use
it load none of it. It never calls a model or the network: you do, and hand it
what comes back. It treats all of that as untrusted.

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'
import { Director, promptGuide, SCENES } from 'pixel-wizards-charachters/ai'

const mount = (id: string) => document.getElementById(id)!
const director = new Director({
  cast: {
    // the names the model uses; the first is the default
    roozi: { actor: new ActorRig(CHARACTERS.roozi!).mount(mount('left')), about: 'a curious young fox' },
    ava: { actor: new ActorRig(CHARACTERS.ava!).mount(mount('right')) },
  },
  limits: { gestures: ['wave', 'nod', 'clap', 'bounce'], maxSpeech: 300 },
  onResult: (r) => console.log(r.status, r.do, r.who, r.reason),
})

const tools = director.tools('anthropic') // give these to the model
const system = promptGuide(director)      // and this
console.log(tools.length, system)

// a tool call, or the same thing as plain JSON
await director.callTool('character_say', { text: 'Hi! [[wave]] Shall we count?' })
await director.run({ do: 'react', reaction: 'correct', size: 'big' })

// text that is still streaming: cues act where they stand
const line = director.live({ who: 'ava' })
for (const chunk of ['Look, five st', 'ars! [[cl', 'ap]] Well done.']) console.log(line.push(chunk))
line.end()
await line.done

await director.play(SCENES.goodnight({ a: 'roozi', b: 'ava' })).done
```

### Commands

| `do` | Fields | Ends |
|---|---|---|
| `say` | `text`, `who?` | when the line has been spoken |
| `state` | `state`, `who?` | at once |
| `react` | `reaction`, `size?`, `who?` | when the reaction ends |
| `gesture` | `gesture`, `who?` | when the movement ends |
| `emote` | `emotion`, `intensity?`, `who?` | at once; the face stays (a scene gives it back) |
| `look` | `at`, `who?` | at once; the gaze stays (a scene gives it back); `at` is `child`, `left`, `right`, `up`, `down`, a character, or your own `targets` |
| `turnTo` | `heading`, `who?` | at once; it stays turned (a scene turns it back); `heading` is `left`, `right` or `front`. Seen in 3D only |
| `effect` | `effect`, `who?` | when the [effect](#effects) ends; `zzz` and `tears` after 5 s |
| `wait` | `seconds` | after the time, at most `maxWait` |
| `scene` | `name` | when a scene from `scenes` ends |
| `stop` | | at once; everything ends and every face goes back to neutral |

Every command resolves to `{ status, do, who, reason }`, and never rejects.
`status` is `done`, `interrupted` (something took its place, or `stop`),
`dropped` (the character could not do it just then) or `rejected` (unknown, not
allowed, too long, too fast). `reason` is a short sentence a model can act on.
`director.describe()` is a compact picture of the stage, what may be asked, and
the last five results.

### Cues in streamed text

`[[wave]]` `[[happy]]` `[[happy:0.5]]` `[[look:ava]]` `[[effect:stars]]`
`[[turn:left]]` `[[wait:2]]` `[[state:thinking]]` `[[react:correct:big]]`, and `[[@ava]]` to hand
the voice over. A cue never appears in the text `push` and `end` return, and is
never spoken. Single brackets are ordinary text, so is `[[1, 2]]`, and `\[[`
writes two brackets. A cue may be cut across chunks. An unfinished or unknown
one is removed and reported as `rejected`.

**Stop.** `stop` (the command, a tool call or `director.stop()`) ends speech,
scenes, waits and effects, drops what is queued, settles a moving gesture to
rest and returns every character to idle with a neutral face looking ahead. A
character the model turned faces the way it did before.
Wire it to the Stop button your app or a parent presses.

**Timing.** A cue runs when the words before it have been spoken. With the
built-in letter-timed mouth that is between the right two words. With your own
voice there are two ways, chosen per cast member:

```ts
import { ActorRig, CHARACTERS, type WordTiming } from 'pixel-wizards-charachters'
import { Director } from 'pixel-wizards-charachters/ai'

// yours: a text-to-speech call that also says when each word starts and ends
declare function tts(text: string): Promise<{ audio: HTMLAudioElement; words: WordTiming[] }>

new Director({
  cast: {
    roozi: {
      actor: new ActorRig(CHARACTERS.roozi!),
      wholeLine: true,
      async voice(text) {
        const { audio, words } = await tts(text)
        await audio.play()
        return { audio, words } // seconds from the start of this clip
      },
    },
  },
})
```

- With `wholeLine: true`, `voice` gets the whole line, so a cue in mid-sentence
  does not cut the audio; it fires as its word arrives. The line is cut only at
  a `wait` or a change of speaker, and a live line also at the end of each
  sentence. Without `words`, cue times are estimated from the clip's length.
- Without `wholeLine`, `voice` gets one piece per cue and sentence, and you
  return one clip for it (`{ audio }` or `{ duration }`). No timings are needed,
  but a voice may be heard to break where a cue stands.

### Limits and safety

`limits` sets the allowed commands, states, reactions, gestures, emotions and
effects, `rate` (default 60 per 10 s; `stop` is free), `maxSpeech` (400),
`maxStream` (2000), `maxQueue` (8) and `maxWait` (10). The same lists shape the
tools and the prompt. Text is only ever handed to `speak`; show it with
`textContent`, not as HTML.

The limits bound what a model can make the characters do, not what it says.
Filtering the words, and what a child's words are sent to, are your app's job.

Scenes are data (`{ seq: [...] }`, `{ all: [...] }`, or a command). `SCENES` has
`greeting`, `quiz`, `story`, `lessonComplete` and `goodnight`; each takes
`{ a, b? }` and your own lines. `play` obeys the allow lists but not the rate
limit, and returns `{ stop, done }`. When a scene ends or is stopped, faces,
gazes and headings it changed go back to what they were, unless something later changed them
again; put `keep: true` on a step to leave its face, gaze or heading. A model starting a
scene by name is one command against the rate limit, and only one such scene
runs at a time. `director.pause()`, `resume()` and `stop()`
cover the whole stage; pause your own audio with them.

`effect` plays the library's [effects](#effects) (`hearts`, `stars`, `confetti`,
`zzz`, `tears`, `fire`) on any `ActorRig` or `ThreeActor`. Leave some out with
`limits.effects`, for instance for a young audience
`['hearts', 'stars', 'confetti', 'zzz']`. A cast member may bring its own
`effects` (anything with `names` and `play(name)` returning `{ stop, done }`),
or `false` for none.

`turnTo` uses [turning](#turning-sideways-and-walking-across). It has **no
visible effect in 2D**: an `ActorRig`, or a `ThreeActor` on its SVG fallback,
records the heading and draws the same picture, and the command still ends
`done`. A cast with no character that can turn is not offered it.

The names a model may use are the library's own lists (states, reactions,
gestures, emotions, effects, headings), so what a later version adds is offered
without a change on your side unless `limits` narrows it. Any character can be
cast; `describe()` lists under `cannot` the gestures a body has nothing to move
for.

### With Claude

Keep the call on your server, so no key reaches the page. The page gets the text
and tool calls, runs `line.push(text)` and `director.callTool(name, input)`, and
sends each result back.

```js
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// `system` and `tools` are your server's own copies of promptGuide(director) and
// director.tools('anthropic'), never something the page sends.
// `play.text` and `play.tool` reach the page.
export async function direct({ system, tools, messages }, play) {
  for (let turn = 0; turn < 8; turn++) {
    const stream = client.beta.messages.stream({
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      tools: tools.map((t) => ({ ...t, eager_input_streaming: true })),
      messages,
    })
    stream.on('text', (text) => play.text(text))
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') return play.refused()
    messages.push({ role: 'assistant', content: message.content })
    if (message.stop_reason !== 'tool_use') return messages

    const results = []
    for (const block of message.content) {
      if (block.type !== 'tool_use') continue
      // `callTool` checks every field, so a cut-off input is rejected, not run.
      const result = await play.tool(block.name, block.input)
      results.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: JSON.stringify(result),
        is_error: result.status === 'rejected',
      })
    }
    messages.push({ role: 'user', content: results })
  }
  return messages
}
```

Sign in with `ant auth login` (see the
[ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)),
or set `ANTHROPIC_API_KEY` on your server.
Claude Opus 5.6 requires 30-day data retention on your organization. `fallbacks`
lets another model answer a request this one declines.

Other providers: `director.tools(format)` also gives `'openai'`, `'openai-chat'`,
`'gemini'`, `'gemini-generate'` and plain `'json-schema'`.

`examples/ai.html` runs all of this offline with a scripted model, one character
in 2D and one in 3D (`ENTRY=/examples/ai.html npm run demo`).

## Petting

A tap is an event; petting is not. Its meaning comes from *where* the hand is,
how long it stays and how far it has travelled, so it needs somewhere to
accumulate — which is what `PetDriver` is.

```ts
import { ActorRig, PetDriver, CHARACTERS, defaultFrame } from 'pixel-wizards-charachters'

const el = document.getElementById('actor')!
const rig = new ActorRig(CHARACTERS.roozi!).mount(el)
const pet = new PetDriver(CHARACTERS.roozi!)
let frame = defaultFrame('roozi')

// Pointer → the 200×200 art space PetDriver works in. Mirror x when the
// character faces left: the art is flipped, its zones are not.
function toArtSpace(e: PointerEvent, facing: 'left' | 'right'): [number, number] {
  const r = el.querySelector('svg')!.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width) * 200
  const y = ((e.clientY - r.top) / r.height) * 200
  return [facing === 'left' ? 200 - x : x, y]
}

el.addEventListener('pointermove', (e) => pet.stroke(...toArtSpace(e, frame.facing)))
el.addEventListener('pointerleave', () => pet.release())

// once per frame, with the seconds since the last one, merged onto the frame you
// were sending anyway:
function update(dt: number) {
  const out = pet.tick(dt)
  if (out.emotion) frame = { ...frame, emotion: out.emotion, intensity: out.intensity }
  if (out.gaze) frame = { ...frame, gaze: out.gaze }
  rig.apply(frame)
  // playGesture plays it every time. Through the frame, the same gesture twice
  // in a row would play once.
  if (out.gesture) rig.playGesture(out.gesture)
}
```

The driver owns the zone under the hand, the affection accumulated and its
decay, and what that looks like. Hit-testing against the DOM, pointer capture,
sound, and whether petting earns a reward are app policy and stay in the app.

**Affection accrues from travel, not from time held.** A finger parked on a
character is not stroking it. Per-sample travel is clamped at both ends, so a
jitter registers nothing and a flung swipe does not fill the bar.

**Zones come from the drawing.** `petZones(spec)` reads the head centre from
`eyes` and the back/tail centres from the `torso`/`tail` layer origins, so they
cannot drift from the art. A character with no layers gets its head zone only.
`zoneAt(spec, x, y)` resolves by nearest centre within `PET_REACH`, and returns
`null` for a miss.

| zone | reaction |
| --- | --- |
| `head` | `love`, greeting `nuzzle` |
| `back` | `happy`, greeting `nuzzle` |
| `tail` | `surprised`, resolving to `excited` past the delight threshold — a tail grab startles before it plays |

`nuzzle` is a normal gesture and follows the usual rules: characters without a
`head` layer lean with the whole body instead, and Laki opts out because the
measured travel would press its mouth into its own shell rim.

## Persian and English lip-sync

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
rig.speak('Hello my friend')   // drives the mouth, then returns to rest
rig.speak('Hello', 70)         // ms per shape
```

`textToVisemes(text)` maps a Persian or English string to a viseme sequence. It is a
deliberate *group* mapping (grapheme family → mouth shape) — readable,
kid-friendly lip-sync without a full G2P pass. `PMAP` exposes the letter→viseme
table; `VISEMES` the shape specs with English labels.

**English is approximate.** Latin letters are mapped one shape per written
letter, ignoring case (`a e i` → `aa`, `o u w` → `u`, `m b p` → `mbp`, `f v` →
`rest`, other letters → `l`). It is a letter map, not a phonetic one: silent
letters still move the mouth and `th` or `sh` are read as two letters.

**Five shapes** — `rest` `aa` `mbp` `u` `l` — not more. Cut down from an
original eleven by measuring, on both a lips and a beak character, which
shapes were actually distinguishable at a child's viewing size; the six
dropped (`e` `i` `o` `f` `sh` `s`) each route to their nearest measured
survivor. Full method and distances are in the `VISEMES` doc comment in
`src/visemes.ts`.

**Timing is one viseme per written letter, and that is a measured decision,
not a placeholder.** Persian omits short vowels in writing, so a letter isn't
a syllable — against a 30-item hand-marked corpus
(`tools/baselines/speech.json`, `npm run speech-gap`) this carries an 18.4%
mean per-word timing error. Before building syllable-based timing to fix that,
six lexicon-free syllable estimators were tried against the same corpus
(`npm run syllable-probe`), including proper CV-chunking with Persian's real
phonotactics. None beat letter count where it counts — the best only won on
the mean by clipping outliers, and letter count stayed closer on 19 of 30
words. That isn't bad luck: *dust* "friend" (1 syllable) and *daram* "I have"
(2) share the identical consonant/vowel skeleton, as do *aftab*/*afarin*
("sunlight"/"well done") and *esm*/*ast* ("name"/"is"), so no rule reading only
the written string can tell them apart. That needs a lexicon, which is a
different feature, not a tuning knob here.

## Speech: handles, audio clocks and timed cues

`speak(input, options)` on `ActorRig`, `ThreeActor` and `ActorModel` returns a
`SpeechHandle`. The library moves the mouth; it does not make or play sound.

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)

const line = rig.speak('Hello', { onEnd: (how) => console.log(how) })
line.done.then((how) => {
  if (how === 'done') rig.speak('my friend') // chain only on 'done'
})
line.stop() // ends it as 'stopped'
```

It ends once, as one of three `SpeechEnd` values. `onEnd` is called with it and
`done` resolves with it; `done` never rejects.

| end | when |
| --- | --- |
| `'done'` | the speech reached its end, or the media element ended |
| `'stopped'` | `stop()`, `destroy()`, or an error on the media element |
| `'interrupted'` | another `speak()` on the same actor, or a `ThreeActor` changing renderer (WebGL context lost or restored, a second `mount()`) |

Check the value before chaining. A destroyed actor, or a `ThreeActor` that is
not mounted yet, says nothing: it does not call `onEnd`, and `done` resolves
`'stopped'` on a later task.

`SpeakOptions` (a number in its place is `perViseme`):

| option | meaning |
| --- | --- |
| `audio` | the clock to follow: a media element, or `{ context, startTime }` |
| `perViseme` | ms per letter for text, when no duration is known. Default 85 |
| `duration` | seconds of speech; text is spread across it |
| `onEnd` | called once with the `SpeechEnd` |

**Clocks.** The mouth shape is read from the current time of the clock, so it
does not drift. With no `audio`, the clock is elapsed time. You start and stop
the sound yourself.

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.ava!).mount(document.getElementById('actor')!)

// An <audio> or <video> element (or anything with a `currentTime`): the mouth
// rests while it is paused, and the speech is done when it ends.
export function sayElement(text: string, audio: HTMLAudioElement) {
  void audio.play()
  return rig.speak(text, { audio })
}

// Web Audio: the time in the context at which the buffer starts. Give the
// duration, so that the speech ends with the sound.
export function sayBuffer(text: string, context: AudioContext, buffer: AudioBuffer) {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  const startTime = context.currentTime
  source.start(startTime)
  return rig.speak(text, { audio: { context, startTime }, duration: buffer.duration })
}
```

**Timed cues.** For accurate lip-sync, pass `VisemeCue`s
(`{ t, viseme, open? }`, `t` in seconds from the start of the audio) in place of
text. Four functions make them from what speech services report:

| function | input |
| --- | --- |
| `cuesFromWords(words)` | `{ word, start, end }[]`, in seconds (`WordTiming`) |
| `cuesFromCharacters(alignment)` | the ElevenLabs `alignment` object of a with-timestamps response |
| `cuesFromAzure(events)` | Azure Speech viseme events, `{ audioOffset, visemeId }[]` |
| `cuesFromPolly(marks)` | Amazon Polly speech marks, as the line-delimited text or parsed objects |

```ts
import { ActorRig, CHARACTERS, cuesFromWords } from 'pixel-wizards-charachters'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
const cues = cuesFromWords([
  { word: 'Hello', start: 0.0, end: 0.4 },
  { word: 'friend', start: 0.5, end: 0.9 },
])
rig.speak(cues, { audio: new Audio('hello-friend.mp3') })
```

In React, `useActor().speak` takes the same arguments and returns `undefined`
before the rig mounts.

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
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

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
import { ActorRig, CHARACTERS, type CharacterSpec } from 'pixel-wizards-charachters'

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

## 3D: the three.js renderer

`pixel-wizards-charachters/three` draws a character as a real 3D model with
three.js. It takes the same `ActorFrame` as the SVG rig, and posture, gaits,
gestures, visemes and motion settings all come from the same tables, so a
driver can switch renderers without changing anything it sends.

three.js is an optional peer dependency. Only code that imports this path
needs it:

```bash
npm install three
```

<p align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/2d-vs-3d.png" alt="Each character as the SVG drawing (top) and turned in 3D (bottom)" width="880"></p>
<p align="center"><sub>Top: the SVG rig. Bottom: the same spec in 3D, turned three-quarters.</sub></p>

```ts
import { CHARACTERS } from 'pixel-wizards-charachters'
import { ThreeActor } from 'pixel-wizards-charachters/three'

const el = document.getElementById('actor')!
const actor = new ThreeActor(CHARACTERS.roozi!, { size: 300 }).mount(el)
actor.apply({ emotion: 'happy', yaw: 0.6, gaze: { x: 0.4, y: 0 } })
actor.speak('Hello!')
```

`ThreeActor` has the same methods as `ActorRig`: `apply`, `finish`,
`playGesture`, `speak`, `blink`, `pause`, `resume`, `setMotion`, `setCharacter`
and `destroy`.

**No WebGL, no crash.** Where no WebGL context can be created (older devices,
a blocked GPU, headless browsers), `mount` puts the SVG `ActorRig` in the same
host instead, and every call goes to it. `actor.backend` says which one is
drawing (`'webgl'` or `'svg'`), and `onFallback(error)` is called when it
falls back. Pass `fallback: false` to have `mount` throw instead, with nothing
left in the host, if your app has its own fallback.

**A lost context.** A browser can take a WebGL context back after `mount`: a
GPU reset, a phone reclaiming a tab in the background, or too many contexts on
the page. `onFallback(error)` is called at each such loss, with either setting.

- With `fallback` on (the default), the SVG rig covers for the hidden canvas
  and takes every call; `backend` reads `'svg'` and `actor` reads `null`. If
  the browser restores the context, the actor returns to 3D on the current
  frame, and `actor` is a new `ActorModel`. A gesture or speech cut off by
  either switch ends as interrupted.
- With `fallback: false`, the actor keeps its canvas, blank until the browser
  restores it, and `backend` stays `'webgl'`.

A loss is not necessarily final, so destroying the actor inside `onFallback`
gives up the restore.

**How many at once.** Each 3D actor holds one WebGL context, and browsers keep
only a limited number per page (about 16 on desktop Chrome, possibly fewer on
phones). Keep about 8 live 3D actors, and draw the rest with `ActorRig`.
`destroy()` releases the context. An actor whose context the browser took for
another one does not get it back.

Everything a character does lives in `ActorModel`, which needs no DOM or WebGL.
You can add `model.object` to your own scene and call `model.tick(dt)` from your
own loop.

What is different in 3D:

- **The turn is real.** `yaw` rotates the body, and the head turns toward the
  gaze and tips with `gaze.y`. The engine's 2D stand-ins for a turn (the head
  slide and the layer parallax) are switched off, and its springs drive the
  rotation instead. Each character can set its turn ranges in
  `body3d.turn` (default `{ body: 38, head: 18, pitch: 14 }` degrees).
- **A character needs a `body3d`.** This is its shape as data: primitive parts
  per layer, placed in the same 200×200 art space as the SVG and pivoting at the
  same points. Eye position, size and colours come from the 2D spec. See
  `src/body3d.ts`. A character without one is refused with an error that names
  it. Every bundled character has one. A layer can set `depth` (how thick its
  skin solid is) and `back` (extra art for its sides and back only).
- **Gestures add to the pose.** In SVG a CSS gesture animation replaces the
  layer's other transforms while it plays. In 3D it is composed with posture
  and gait.
- **It wears the 2D art.** In the browser, each layer's own SVG art is
  rasterised and inflated into a rounded solid at that layer's `body3d` depth.
  Face on, the 3D character looks like the drawing, gradients and all. Turned
  or orbited, it reads as one body, with the outline's colour on its sides
  and back. The eyes, brows and mouth stay live 3D parts, styled like the 2D face.
  A beak mouth becomes two mandibles that open as far as the 2D beak does.
  No setup is needed per character, because it reads the same `render()`
  output the SVG rig paints. Pass `skin: false` to see the bare `body3d`
  primitives, or `skin: { resolution, puff, gap }` to tune it. Headless
  (`ActorModel` alone) keeps the primitives.

Reduced motion behaves as it does in SVG. Everything lands at once, and there is
no breathing, mood motion, gesture or blink.

### Turning sideways and walking across

```ts
import { CHARACTERS } from 'pixel-wizards-charachters'
import { ThreeActor, walkGroundSpeed } from 'pixel-wizards-charachters/three'

const actor = new ThreeActor(CHARACTERS.roozi!, { size: 300 })
  .mount(document.getElementById('actor')!)
actor.turnTo('right')                 // 'left' | 'right' | 'front', as seen on screen
actor.apply({ locomotion: 'walk' })
const pixelsPerSecond = walkGroundSpeed(300, 1)   // (actor size, frame speed)
```

`turnTo` eases the body 45 degrees round in 0.4 s, or at once under reduced
motion or while paused, and it stays there until the next call. `heading` says
where it points. `yaw`, gaze, gestures and speech carry on from the turned
pose. It is not `ActorFrame.facing`, which mirrors the picture and leaves it
front on. There is no side drawing, so on `ActorRig` (and the SVG fallback)
`turnTo` changes nothing on screen.

Moving the actor across the page is your app's job. For a character with a
weighted walk (today Roozi), move it `walkGroundSpeed(size, speed)` CSS pixels
a second and its planted foot stays put. The walk takes about a quarter of a
second to reach full stride.

To see both renderers side by side, driven by one frame:

```bash
npm install && npm run demo:3d
```

## Options

```ts
import { ActorRig, CHARACTERS } from 'pixel-wizards-charachters'

new ActorRig(CHARACTERS.roozi!, {
  size: 200,
  blink: true,
  micro: { amount: 1, saccade: 1 },      // idle breathing and eye movement; 0 disables
  reducedMotion: 'auto',                 // 'auto' | boolean — see Accessibility below
  emotions: { happy: { squint: 0.5 } },  // retune the presets per character
  interpolation: { gazeX: { duration: 200 } },
  motion: { depth: false },              // tune or switch off the motion engine — see Motion below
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

## Accessibility: reduced motion

`ActorRig` and `ThreeActor` follow `prefers-reduced-motion`, including a change
made while they are mounted: turning it on lands everything at once and stops
the loop and blinks, and turning it off starts them again. `RigOptions.reducedMotion`
(`'auto'` | `boolean`, default `'auto'`) overrides it — `true`/`false` force the
rig into or out of reduced motion regardless of the OS, for a consumer app's
own accessibility setting or for a test that wants reduced motion without
depending on the environment. The option itself is read in `mount()`; changing
it on an already-mounted rig has no effect. `ActorModel` on its own has
`setReducedMotion(on)`.

| under reduced motion | behaviour |
| --- | --- |
| `apply()` transitions | land immediately; `rig.settling` is always `false` |
| blink | never scheduled |
| idle micro-motion (breathing, saccade) | never runs — the tick loop that drives it never starts |
| locomotion (walk/fly) | never animates — phase-driven characters get no per-tick pose, CSS-fallback characters have their body-mechanic animation suppressed by stylesheet. `loco-walk`/`loco-fly` marker classes still toggle, for consumers styling against them |
| mood idle animation, ear/tail/iris/brow CSS transitions | suppressed by stylesheet |
| `playGesture()` | the gesture channel resolves at once, the same as every other channel snapping — no animation plays |
| `PetDriver` | the expression still changes — a character that ignores the child reads as broken, not calm — but no gesture is emitted and `intensity` snaps instead of ramping. Suppressed on the JS path (`PetConfig.reducedMotion`); the stylesheet rule cannot see a driver that never asked CSS for anything |
| `Performer` | a state is its face and one still pose; a reaction is its face and its peak pose, held for its usual length, and `onEnd` still fires, also when reduced motion is switched on or off part way. No entrances, idle movements or dozing |
| motion engine (springs, head follow, lean, yaw) | lands at its target at once; nothing wobbles or lags |
| `scrubGesture()` / `pinGaitPhase()` | still work: rather than pausing a CSS animation stylesheet rules would otherwise hide, both sample the pose directly and write it to `transform`, so a scrubbed frame stays visible |

Two independent things enforce this, on purpose: `RIG_CSS`'s own
`@media (prefers-reduced-motion: reduce)` rule (plus its manual twin, the
`.ca-reduced` class `render()` toggles whenever `RigOptions.reducedMotion`
forces the rig, so a forced override disables CSS-only motion exactly like the
OS setting does) kills every `animation`/`transition` under `.ca-svg`, and a
JS-side check (`this.reduced`) gates blink scheduling, the tick loop, and
`apply()`'s synchronous finish. Anything driven only by the CSS rule needed no
JS check to begin with; anything driven by the tick loop or a `setTimeout`
needed one, or the stylesheet rule would silently hide it while the JS side
kept believing it was still running — which is exactly what used to happen to
a paused scrub hold and a playing gesture, before both were fixed to check
`this.reduced` directly instead of leaning on the stylesheet alone.

## Strict CSP

A mounted `ActorRig` and `createCharacterPicker` work under
`style-src 'self'`: where inline styles are blocked, the library uses
constructed stylesheets and sets styles through the CSSOM. The check for this
tries one `<style>` element per document, so expect one violation report.

A string from `renderActorSVG` or `characterRoster`, and server-rendered
`<CharacterActor>` or `<CharacterPicker>` markup, carries `style` attributes.
The browser blocks those until the client takes over, so allow them in your
policy (`style-src-attr 'unsafe-inline'`) if the first paint must be right.
The 3D skin loads its art from `data:` URLs, so a strict `img-src` needs `data:`;
that case has not been tested.

## Notes

- The rig owns its DOM and mutates it imperatively, so lip-sync, gaze and
  gestures never re-render React. A full redraw happens only when the drawn art
  changes (character, emotion or facing).
- Walk and fly are phase-driven for characters with limb layers; the rest keep a
  stylized CSS body-mechanic (bob, lean, wing-flap). Either way you just set
  `locomotion`.
- React is an optional peer dependency, needed only for the
  `pixel-wizards-charachters/react` entry point.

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

## More

- [Design notes](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/DESIGN.md)
  — the layered rig, phase-driven locomotion, anticipation/settle timing, and
  the authoring rules for adding a character.
- [Changelog](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/CHANGELOG.md)

MIT
