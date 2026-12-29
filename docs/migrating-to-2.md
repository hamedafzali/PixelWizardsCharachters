# Migrating from 1.7.1 to 2.0

Three things change: the licence, the package name, and how some things look and
behave. **2.0 is free for noncommercial use only; commercial use needs a paid
licence** (see [Licence](https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/README.md#licence)). 1.x stays under MIT. The
entry points, character slugs, `ca-` CSS classes, `ActorFrame` fields, and the
emotion, gesture and viseme names of 1.7.1 all keep working. No export of 1.7.1
was removed. If you installed 1.7.0 from npm, the same applies: 1.7.1 was never
published there, and only made redrawing faster.

## 1. Change the package name

The package formerly called `pixel-wizards-charachters` is now `actorpals`.

```bash
npm uninstall pixel-wizards-charachters
npm install actorpals
```

Then change the import specifiers, and nothing else:

| before | after |
| --- | --- |
| `pixel-wizards-charachters` | `actorpals` |
| `pixel-wizards-charachters/react` | `actorpals/react` |
| `pixel-wizards-charachters/three` | `actorpals/three` |

1.7.1 had these three entry points. The others are new in 2.0.

On a Unix-like shell, from your source folder:

```bash
grep -rl "pixel-wizards-charachters" src | xargs perl -pi -e 's/pixel-wizards-charachters(?=[\/\x27"])/actorpals/g'
```

### If you cannot change the imports yet

The old name has a 2.0.0 that only re-exports `actorpals`, entry by entry, types
included:

```bash
npm install pixel-wizards-charachters@^2
```

It is a new major version on purpose: a range such as `^1.7.1` stays on 1.x, so
nothing changes for you until you ask. Both names lead to the same code,
so you can move your imports over a few at a time, as long as your lockfile
holds a single copy of `actorpals`.

## 2. Check these behaviour changes

| what changed | what to do |
| --- | --- |
| **Faces.** Every emotion now has its own mouth, eyes and, for some, a mark. `sad` no longer smiles. `EmotionSpec.mouth` is now drawn, and most presets have new `mouth`, `squint` or `wide` values. | Look at each emotion you use. If you pass `emotions` overrides, or draw your own character, check them again. Update screenshot snapshots. |
| **Display strings are English.** `name` and `role` in the roster, `EMOTION_LABELS` and the `VISEMES` labels were Persian. | If you show them to users, keep your own copies keyed by slug or id; the old values are [below](#the-persian-names). |
| **A gesture in the frame starts when its value changes.** Sending `gesture: 'wave'` in every frame now waves once. | Send `gesture: null` in between, or call `playGesture`, which plays every time. |
| **More gestures.** The `Gesture` type has new members. | A `switch` or `Record<Gesture, …>` that must be exhaustive will not type-check until you add them, or make it `Partial`. |
| **`<CharacterActor>` renders the character before it mounts**, on the server too, and mounts already on its `frame`. | Pass `ssr={false}` for the old empty `<div>`. Update markup snapshots. |
| **`renderActorSVG` draws the frame's gaze, brows, yaw, posture and lean**, which it used to leave out. | Update snapshots of static renders. For the old picture, pass `defaultFrame(slug)`. |
| **`speak()` follows a clock and returns a `SpeechHandle`**, where it returned nothing. A number as the second argument is still milliseconds per shape. | Nothing, unless your own types say it returns `void` from a value you inspect. |
| **English text moves the mouth.** Latin letters were skipped before, including inside Persian text. | Nothing, unless you relied on a still mouth. |
| **Characters are redrawn.** Most drawings and 3D models differ from 1.7.1: new shapes, outlines, arm and leg layers, sculpted bodies. Several pivots and eye and mouth positions moved. | Update screenshot and markup snapshots. Check anything you place over a character by coordinates. |
| **The cast has 15 characters.** `CHARACTER_SLUGS`, `CHARACTERS` and the pickers include `kian`, `nova`, `dino`, `nilu` and `fili`. | If your app lists the whole cast, check the layout, or filter the list to the slugs you want. |
| **More mouth shapes.** `VisemeName` gained `e`, `i`, `o`, `fv`, `s` and `sh`. Roozi, Ava, Kian, Nova and Dino draw them when they speak text. | A `switch` or `Record<VisemeName, …>` that must be exhaustive needs the new names. |
| **A 2D rig draws outside its box** (`.ca-svg` has `overflow: visible`), and a `ThreeActor`'s canvas is larger than its box. | Leave room above the character. See [Room to move](states-and-reactions.md#room-to-move). |
| **Gestures and walking move differently.** Several gestures have larger poses (such as `wave`, `clap`, `nod`, `point` and `shrug`), and the 3D walk steps forward and back instead of sideways. | Update snapshots and any timing that assumed the old length. |
| **The package ships no `src/` and no source maps**, and the shipped `.js` files have no comments. The `.d.ts` files keep theirs. | Line numbers in stack traces refer to the shipped files. If a build or debugger read the TypeScript sources, take them from the repository at the matching version. |
| **`destroy()` inside a callback ends that renderer's callbacks.** A line being spoken is the exception and ends `'stopped'`. | Do not rely on a second callback after you destroy. |

## The Persian names

```ts
export const persian = {
  roozi: { name: 'روزی', role: 'واژه‌ها' },
  ava: { name: 'آوا', role: 'هم‌صحبت' },
  pashmak: { name: 'پشمک', role: 'قصه‌ها' },
  laki: { name: 'لاکی', role: 'مرور' },
  tondpa: { name: 'تندپا', role: 'بازی‌ها' },
  boomi: { name: 'بومی', role: 'حروف' },
  khersi: { name: 'خرسی', role: 'ریاضی' },
  simorgh: { name: 'سیمرغ', role: 'راهنما' },
  charkhi: { name: 'چرخی', role: 'جاده‌ها' },
  robo: { name: 'ربو', role: 'پرسش‌ها' },
}

export const persianEmotions = {
  neutral: 'آرام',
  happy: 'خوشحال',
  excited: 'هیجان',
  thinking: 'کنجکاو',
  encouraging: 'تشویق',
  sad: 'ناراحت',
  surprised: 'شگفت',
  sleepy: 'خواب‌آلود',
  love: 'عاشق',
  confused: 'گیج',
  proud: 'سربلند',
  shy: 'خجالتی',
}
```

## What is new

`Performer` (states and reactions), [effects](effects.md),
[AI direction](ai.md), five more characters, speech handles and timed cues, more
mouth shapes, twelve more gestures, `turnTo()` in 3D, `pause()` and `resume()`,
the `/core`, `/characters` and `/three/core` entries, `useActor()` and more. The [changelog](../CHANGELOG.md) lists it all.
