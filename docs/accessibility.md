# Accessibility and privacy

## What you need to add

- **A name.** The SVG and the 3D canvas have no role or label. Put
  `role="img"` and an `aria-label` on the element you mount into, and update the
  label if the mood matters to the lesson.
- **The words.** A moving mouth carries no meaning on its own. Show the text of
  anything the character says, and let the child replay your audio.
- **A pause control** for anything that keeps moving. `pause()` and `resume()`
  freeze the whole character. They do not pause your audio.

```ts
import { ActorRig, CHARACTERS, Performer } from 'actorpals'

const el = document.getElementById('actor')!
el.setAttribute('role', 'img')
el.setAttribute('aria-label', 'Roozi, listening')

const rig = new ActorRig(CHARACTERS.roozi!).mount(el)
const show = new Performer(rig)
show.setState('listening')

document.getElementById('pause')!.addEventListener('click', () => show.pause())
```

The library's pickers are radio groups that move with the arrow keys, Home and
End; `label` names the group.

## Reduced motion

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

## Privacy

The library runs in the page. Its source makes no network requests and uses no
cookies or browser storage; 3D textures are built from inline `data:` URLs.
What your app collects, including audio you play or record, remains your
responsibility. This is a description of the code, not legal advice.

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
