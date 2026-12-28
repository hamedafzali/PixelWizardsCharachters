# Effects

Hearts, stars, confetti, sleep Zzz, tears and a soft cartoon fire, over any
mounted `ActorRig` or `ThreeActor`. They are a separate entry.

```ts
import { ActorRig, CHARACTERS } from 'actorpals'
import { effect } from 'actorpals/effects'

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
