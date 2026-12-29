# actorpals

Animated characters for children's learning apps. Send a small JSON frame and a
character changes mood, looks around, gestures, walks and mouths words, as SVG
or in 3D.

<p align="center"><img src="https://raw.githubusercontent.com/hamedafzali/PixelWizardsCharachters/main/docs/media/hero.gif" alt="All 15 characters in 3D: people, animals, a car and a robot, taking turns to wave, hug, jump and cheer" width="696"></p>

- **The cast is included.** 15 characters drawn in code: no design tool, no asset files.
- **Teaching moments built in.** States, reactions, gestures, [effects](docs/effects.md) and Persian or English lip-sync.
- **AI control, within your limits.** A separate entry [turns a model's output into performance](docs/ai.md); you make the model call.
- **Nothing leaves the page.** No runtime dependencies, accounts or network requests.
- **One frame, two renderers.** The same `ActorFrame` drives SVG and, optionally, three.js.
- **Fits your stack.** ES modules with TypeScript types, optional React, static SVG for server rendering.
- **Follows reduced motion.**

Formerly `pixel-wizards-charachters`. Coming from 1.x? Read the
[migration guide](docs/migrating-to-2.md).

## A character on screen

```bash
npm install actorpals
```

```ts
import { ActorRig, CHARACTERS, Performer } from 'actorpals'

const el = document.getElementById('actor')! // an empty element in your page
el.setAttribute('role', 'img')
el.setAttribute('aria-label', 'Roozi, your reading buddy')

const rig = new ActorRig(CHARACTERS.roozi!, { size: 200 }).mount(el)
rig.apply({ emotion: 'happy' })
rig.speak('Hello my friend') // moves the mouth; your app plays the sound

const show = new Performer(rig)
show.react('correct', { size: 'big' })
```

In React:

```tsx
import { CharacterActor } from 'actorpals/react'

export function Buddy() {
  return <CharacterActor character="roozi" frame={{ emotion: 'happy' }} size={200} />
}
```

No bundler, or want 3D? See [Getting started](docs/getting-started.md).

## Know before you choose it

- **Commercial use is not free.** See [Licence](#licence).
- **Speech is mouth movement only.** You play the audio. Mouth shapes come from
  the written text (Persian or English) or from timings you pass in, not from the
  sound itself. English from text is a rough letter-by-letter approximation.
- **Web only.** No native or game-engine runtime.
- **Accessible names are yours to add.** The drawing has no label of its own.
- **3D costs a WebGL context each**, and browsers limit how many a page can hold.

## Guides

| guide | what is in it |
| --- | --- |
| [Getting started](docs/getting-started.md) | install, plain HTML, React and 3D quick starts, the cast, the `ActorFrame` contract |
| [States and reactions](docs/states-and-reactions.md) | `Performer`, emotions and faces, gestures, petting |
| [Effects](docs/effects.md) | hearts, stars, confetti, sleep Zzz, tears and a cartoon fire |
| [AI control](docs/ai.md) | `Director`, tool calls, cues in streamed text, scenes, limits |
| [Speech](docs/speech.md) | lip-sync, speech handles, audio clocks, timed cues |
| [3D](docs/3d.md) | the three.js renderer and its fallback |
| [React](docs/react.md) | components, hooks, server rendering |
| [Accessibility](docs/accessibility.md) | labels, reduced motion, pause, privacy, strict CSP |
| [Custom characters](docs/custom-characters.md) | draw your own |
| [Performance](docs/performance.md) | smaller bundles, many characters on a page |
| [Motion and tuning](docs/motion.md) | easing and the spring motion engine |
| [Migrating to 2.0](docs/migrating-to-2.md) | from `pixel-wizards-charachters` 1.x |

[Changelog](CHANGELOG.md) · [Design notes](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/DESIGN.md)

## Licence

[PolyForm Noncommercial 1.0.0](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/LICENSE),
for the code and the characters.

- **Free** for noncommercial use: personal and hobby projects, study, schools,
  charities and public institutions.
- **Commercial use needs a paid licence**, for companies and individuals alike.
  To ask for one, [open an issue](https://github.com/hamedafzali/PixelWizardsCharachters/issues).
  Issues are public, so leave out business details.

This is a summary; the licence text is what counts. Versions up to and including
2.0.0-beta.1 were published under MIT and stay under it.
