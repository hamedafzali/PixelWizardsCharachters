# React

`actorpals/react` needs React 18 or later. The components mutate the DOM
directly, so lip-sync, gaze and gestures never re-render your tree.

```bash
npm install actorpals react react-dom
```

## `CharacterActor`

```tsx
import { CharacterActor } from 'actorpals/react'

export function Buddy() {
  return (
    <CharacterActor
      character="roozi"
      frame={{ emotion: 'happy', intensity: 0.8, gaze: { x: 0.3, y: -0.2 } }}
      size={180}
    />
  )
}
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
import { CharacterActor, useActor } from 'actorpals/react'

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
[Static SVG](getting-started.md#static-svg-ssr-thumbnails-tests)). A settled rig matches that
render part for part, so hydration is clean and the hand-over does not jump.
`ssr={false}` renders an empty `<div>` there instead.

An unknown `character` renders nothing, and outside production builds it logs a
console warning once per name.

## Give it a name

The drawing has no role or label of its own. Wrap it:

```tsx
import { CharacterActor } from 'actorpals/react'

export function Labelled() {
  return (
    <div role="img" aria-label="Ava, listening">
      <CharacterActor character="ava" frame={{ emotion: 'neutral' }} />
    </div>
  )
}
```

## A performer in React

```tsx
import { useEffect, useRef, useState } from 'react'
import { Performer, type ActorRig } from 'actorpals'
import { CharacterActor } from 'actorpals/react'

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

See [States and reactions](states-and-reactions.md) for what a performer does.

## `CharacterPicker`

```tsx
import { useState } from 'react'
import { CharacterActor, CharacterPicker } from 'actorpals/react'

export function Chooser() {
  const [slug, setSlug] = useState('roozi')
  return (
    <>
      <CharacterActor character={slug} />
      <CharacterPicker value={slug} onChange={setSlug} label="Choose a buddy" />
    </>
  )
}
```

The React and vanilla pickers move with the arrow keys, Home and End. `label`
names the group for screen readers (default `'character'`).

## 3D in React

There is no 3D component. Mount a `ThreeActor` in an effect and destroy it on
cleanup:

```tsx
import { useEffect, useRef } from 'react'
import { CHARACTERS } from 'actorpals'
import { ThreeActor } from 'actorpals/three'

export function Buddy3D() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const actor = new ThreeActor(CHARACTERS.roozi!, { size: 260 }).mount(host.current!)
    actor.apply({ emotion: 'happy' })
    return () => actor.destroy()
  }, [])
  return <div ref={host} role="img" aria-label="Roozi" />
}
```
