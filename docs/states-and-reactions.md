# States and reactions

What a lesson or a chat needs on top of the frame: emotions with their own
faces, one-shot gestures, looping states, graded reactions and idle life.

## Performing: states and reactions

A `Performer` plays what a lesson or a chat needs on top of the frame: a state
that loops while something goes on, a one-shot reaction to what just happened,
and small idle movements when nothing does. It works over `ActorRig`,
`ThreeActor` or `ActorModel`, runs on the renderer's own clock, and is exported
from the main entry (not from `/core`).

```ts
import { ActorRig, CHARACTERS, Performer } from 'actorpals'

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
one you gave `setFace`). A
frame you send meanwhile overrides the state's face until the performer next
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

**Actor first, performer second.** A gesture asked for with
`show.playGesture()` that is still running when you destroy its actor, and only
then the performer, gets no `onEnd` at all: a destroyed actor calls nothing, and
the performer leaves a running gesture for the actor to report. `show.destroy()`
does report `'interrupted'` for one that had not started yet (it starts a moment
after the call). To be told in every case, call `show.stop()` before you destroy
anything, or destroy the performer first and keep the actor until the gesture
has ended.

**Destroying from a callback.** After `destroy()` on the actor, also from inside
one of its own callbacks, that actor calls nothing more: no `onSettled`, no
`onEnd` for another gesture that was playing, no further `onInvalidFrame`. A
line being spoken is the exception and ends `'stopped'`.

**Room to move.** Jumps, stretches and hops go past the box; see
[Room to move](#room-to-move).

In React, attach a performer from a callback ref: see [React](react.md#a-performer-in-react).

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
import { ActorRig, CHARACTERS } from 'actorpals'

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
import { ActorRig, CHARACTERS } from 'actorpals'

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

`jump`, `bounce`, `clap`, `dance`, `peek` and `stomp` need footing (`idle` or `walk`); everything else
also plays while flying or rolling. To check before offering a button:

```ts
import { planGesture, GESTURE_DURING } from 'actorpals'
```

## Room to move

The tall characters nearly fill their 200×200 box, so anything that rises, like
`jump`, `bounce`, `stretch`, a `correct` reaction or the `speaking` state, goes
above it. A 2D rig draws there (its `svg` has `overflow: visible`), and a
`ThreeActor`'s canvas is larger than its box for the same reason, so nothing is
cut and the character keeps its size. Leave about a quarter of the height free
above it, or it passes over what is there, and do not put `overflow: hidden`
close around it. With `overflow: false` a `ThreeActor` keeps to its box and cuts.

A `ThreeActor`'s canvas also reaches past the sides of its box. Near the edge of
a phone screen that can make the page scroll sideways. Put `overflow-x: clip` on
an element around it that is as wide as the page: unlike `hidden`, it does not
cut what rises above.

## Effects and AI control

Hearts, stars, confetti and the other [effects](effects.md) play over an actor
from their own entry, and [a model can direct the characters](ai.md) through
another.

## Petting

A tap is an event; petting is not. Its meaning comes from *where* the hand is,
how long it stays and how far it has travelled, so it needs somewhere to
accumulate — which is what `PetDriver` is.

```ts
import { ActorRig, PetDriver, CHARACTERS, defaultFrame } from 'actorpals'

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
