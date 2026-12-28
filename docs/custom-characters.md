# Custom characters

A character is data plus one function: a `CharacterSpec`. Every renderer, picker
and performer takes your spec the same way it takes a built-in one.

## A first character

The art is SVG markup in a 200×200 space. The rig needs three hooks in it, and
silently leaves a face part out when one is missing:

| hook | what to put there |
| --- | --- |
| eyes | the string from `eyes(x1, x2, y, r, irisGradientId, squint, wide, style)` |
| brows | the string from `brows(x1, x2, y, browKey, color)` |
| mouth | exactly `<g id="mouthG"></g>`; the renderer fills it |

`eyes` in the spec must match the positions you pass to `eyes()`: blink and gaze
use them.

```ts
import { ActorRig, registerCharacters, eyes, brows, type CharacterSpec } from 'actorpals'

const pip: CharacterSpec = {
  slug: 'pip',
  name: 'Pip',
  eyes: { x: [84, 116], y: 90, r: 10 },
  lidColor: '#8fd6c8',
  browColor: '#1f5c52',
  render({ emotion, intensity }) {
    const body =
      '<ellipse cx="100" cy="112" rx="66" ry="70" fill="url(#pipBody)"/>' +
      eyes(84, 116, 90, 10, 'pipIris', emotion.squint * intensity, emotion.wide * intensity, emotion.eyes) +
      brows(84, 116, 72, emotion.brow, '#1f5c52') +
      '<g id="mouthG"></g>'
    return {
      grads:
        '<radialGradient id="pipBody" cx="40%" cy="35%" r="70%">' +
        '<stop offset="0" stop-color="#b8efe4"/><stop offset="1" stop-color="#5cbfae"/></radialGradient>' +
        '<radialGradient id="pipIris"><stop offset="0" stop-color="#4a3626"/><stop offset="1" stop-color="#120b07"/></radialGradient>',
      art: body,
      // One joint: the whole body, turning about its base.
      layers: { torso: { art: body, origin: [100, 182] } },
      mouth: { cx: 100, cy: 124, color: '#1f5c52' },
    }
  },
}

registerCharacters(pip) // only needed to switch to it by name
const rig = new ActorRig(pip, { size: 200 }).mount(document.getElementById('actor')!)
rig.apply({ emotion: 'happy' })
rig.speak('Hello my friend')
```

## Layers

`art` alone draws a character that moves as one piece. Returning `layers` makes
it articulated: posture, gaits and gestures then rotate each layer about its
`origin`. The layers, back to front, are `shadow`, `accBack`, `tail`, `farArm`,
`farLeg`, `torso`, `nearLeg`, `nearArm`, `earL`, `earR`, `head`, `torsoFront`,
`accFront`.

Declare a layer only if the drawing really has that joint. A blob with no neck
has no `head`: its face sits on `torso`.

Other optional fields of the spec:

| field | what it does |
| --- | --- |
| `posture` | how each emotion bends the body |
| `gaits` | which of `walk`, `fly`, `roll` move your limbs; without it locomotion is a whole-body bob |
| `gestureFallback` | gestures to perform with the whole body because a limb cannot travel that far |
| `motion` | spring, attention and depth settings; see [Motion](motion.md) |
| `body3d` | the 3D shape; needed for `ThreeActor` |
| `mouths` | `'full'` draws all eleven [mouth shapes](speech.md#mouth-shapes) on a lips mouth; without it the six extra names draw as the nearest of the five basic ones |
| `walkStyle` | `'weighted'` walks one foot at a time, with weight; today only Roozi has it |
| `armReach` | scales the shared 2D arm poses |
| `gestureArms` | this character's own arm poses for a gesture, see [below](#gestures-and-faces) |
| `clapDrop` | 3D only: how far below the usual the hands meet in a `clap`, in art units |
| `meetDrop` | 3D only: how much lower hands or wings close in a `clap` or `hug`, in art units |

The full rules for authoring layers are in
[DESIGN.md](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/DESIGN.md).

## Gestures and faces

A character with a long muzzle or beak may find that hands meeting in front of
it cover the mouth. `meetDrop` lowers where hands or wings close in a `clap` or
`hug`, so that they stay under the mouth; it counts for broad wings too.
`clapDrop` lowers where the hands meet in a `clap`, for a character whose muzzle
or beak they would otherwise cover. Both are in art units and change 3D only.

`gestureArms` replaces the shared 2D arm poses for the gestures you name, and is
not scaled by `armReach`. It takes `lyr-nearArm` and `lyr-farArm`; a character
without arms can give `rig-body`, `lyr-earL` and `lyr-earR` instead, and those
play in 3D too. Only the poses change, the timing stays the library's.

`body3d.gestureArms` has the same shape and replaces `gestureArms` on the 3D
model, for a part whose sculpt leaves it less room than the drawing does. It
applies only to gestures the character acts out itself (not the ones in
`gestureFallback`).

In a sculpted `body3d`, a mesh can take `axle: { at: [x, y, z], along: 'x' }`
(or `'z'`): a point on a wheel's axle and the axis it runs along. The mesh turns
about it while the character rolls, and is still under reduced motion.

A character can say where its `fire` [effect](effects.md) starts with an element
matching `.fxAnchor[data-fx="fire"]` in its art.

## 3D

`ThreeActor` refuses a spec without `body3d`. It describes the body as simple
solids per layer, in the same 200×200 space (x right, y down, z toward the
viewer), and says where the face sits on their surface. In the browser your 2D
art is wrapped onto those solids.

```ts
import { type CharacterSpec } from 'actorpals'
import { ThreeActor } from 'actorpals/three'

// Add a body to any spec that has a `torso` layer and none yet.
export function in3D(spec: CharacterSpec, host: HTMLElement) {
  return new ThreeActor({
    ...spec,
    body3d: {
      layers: {
        torso: {
          pivot: [100, 182, 0],
          parts: [{ shape: 'sphere', at: [100, 112, 0], size: [66, 70, 56], color: '#8fd6c8' }],
        },
      },
      face: {
        layer: 'torso',
        center: [100, 112, 0],
        eyes: { z: 52, iris: '#3a2a1e' },
        brows: { y: 72, z: 45 },
        mouth: { x: 100, y: 124, z: 55, color: '#1f5c52' },
      },
    },
  }, { size: 300 }).mount(host)
}
```
