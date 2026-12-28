# Performance

## Smaller bundles: `/core`

`actorpals`, `/react` and `/three` register the whole roster,
so an app that imports from them carries the whole cast's art. To ship only
some, import the renderer from `/core` and the characters from `/characters`,
and your bundler drops the rest:

```ts
import { ActorRig, registerCharacters } from 'actorpals/core'
import { roozi, ava } from 'actorpals/characters'

registerCharacters(roozi, ava) // lets apply({ character }) switch between them
const rig = new ActorRig(roozi).mount(document.getElementById('actor')!)
rig.apply({ character: 'ava' })
```

In 3D the same pair is `/three/core`:

```ts
import { ThreeActor } from 'actorpals/three/core'
import { robo } from 'actorpals/characters'

new ThreeActor(robo, { size: 300 }).mount(document.getElementById('actor')!)
```

| entry | what is in it |
| --- | --- |
| `/core` | `ActorRig`, `renderActorSVG`, `drawMouth`, `textToVisemes`, `VISEMES`, `defaultFrame`, `registerCharacters`, `RIG_CSS`, `artKeyOf` |
| `/characters` | each character by name (`roozi`, `ava`, `pashmak`, `laki`, `tondpa`, `boomi`, `khersi`, `simorgh`, `charkhi`, `robo`, `kian`, `nova`, `dino`, `nilu`, `fili`), and `CHARACTERS`, `CHARACTER_SLUGS` |
| `/three/core` | `ThreeActor`, `ActorModel`, `registerCharacters` |

`registerCharacters(...specs)` takes your own `CharacterSpec`s too. A later
spec with the same `slug` replaces the earlier one. You need it only for
switching by name: the constructor and `setCharacter` take the spec itself.
Types for speech and the other helpers are imported from the main entry with
`import type`, which adds nothing to a bundle. There is no `/core` form of the
React components.

## Many characters on a page

- Each `ThreeActor` holds one WebGL context, and browsers limit how many a page
  may have. See [How many at once](3d.md).
- Draw thumbnails and lists with `renderActorSVG`, which is a string and runs no
  clock.
- A character that is off screen can be `pause()`d.
- Call `destroy()` when a character leaves the page.

## Callbacks

`onFrame` fires on every tick of a transition. Put anything expensive (network,
persistence, React `setState`) in `onSettled`, which fires once when every
channel has arrived. See [Options](getting-started.md#options).

No frame-rate or memory benchmarks are published. Measure on the devices your
learners use.
