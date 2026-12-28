# Changelog

## Unreleased

**Wheels that turn**

- In 3D, Charkhi's and Robo's wheels turn while they roll, the way they head.
  Robo's front and side wheels gained three small bolts each, so that it shows.
  They are still under reduced motion, and the 2D drawing is as it was.
- A sculpt mesh takes an optional `axle`.

**Faces stay clear in 3D**

- A new optional character field, `meetDrop`, lowers where hands or wings close
  in a `clap` or `hug`. Roozi, Dino, Nilu, Khersi, Boomi and Simorgh use it.
- A character turned to `left` waves with its far arm held further from its head.
- Turned `left` or `right`, a `cheer` holds the arm on the viewer's side out and
  back, so that it no longer covers an eye.
- Charkhi's antenna clap stays above the sculpted roof in 3D, through a new
  optional `body3d.gestureArms`. The 2D clap is as it was.

**No more one-frame jumps**

- The plain walk eases into and out of its stride, in 2D and 3D.
- In 2D a gesture leaves the mood's posture and returns to it, instead of
  dropping it for a frame. A sad arm no longer twitches.
- Charkhi claps by tapping his antennas together. `gestureArms` also takes
  `rig-body`, `lyr-earL` and `lyr-earR` for a character without arms.

**Wave, clap and follow-through**

- `wave` holds the hand up beside the head, so it no longer looks like
  `point`, and `point` is level.
- Ears and tails trail `wave`, `clap`, `cheer` and `highfive`. Ear motion in a
  gesture now adds to the mood's posture instead of replacing it.
- In 3D a new optional character field, `clapDrop`, lowers where the hands meet.
  Roozi and Nilu use it so their hands no longer cover the face.

**The 3D walk steps forward**

- In 3D a walking character's legs and arms swing forward and back, toward
  where it heads, instead of sideways. The stride shows after
  `turnTo('left')` or `turnTo('right')`. Seen from the front the legs no
  longer splay or cross, and each foot lifts as it comes forward. The SVG
  walk is unchanged.

**Gestures that read**

- `clap`, `wave`, `nod`, `point`, `highfive`, `shrug`, `hug`, `bow` and `cheer`
  have larger, clearer poses on every character. `clap` is three quick claps,
  `cheer` raises the arms in a V and `highfive` lifts the palm to head height.
  In 3D `point` and `shrug` hold their pose longer. Ears follow the head in `nod`,
  `shrug` and `bow`, and `bow` dips the head instead of tipping the body.
- Where hands meet (`clap`, `hug`), the SVG rig paints the arms in front for as
  long as the gesture runs, then puts them back.
- Turned left in 3D, a one-armed gesture uses the other arm, the one nearer
  the viewer.
- Laki's `clap` and `hug` move its body: its flippers cannot be seen to meet.

**AI direction**

- `pixel-wizards-charachters/ai`, a separate entry point for letting a model
  direct the characters: `Director` (plain JSON commands and tool calls, with a
  result for each), tool definitions for Claude, OpenAI, Gemini and plain JSON
  Schema, inline cues in streaming text, cancellable scenes with five ready-made
  ones, app limits, the six effects and `turnTo` (seen in 3D only) as commands, and
  `promptGuide`. `stop` returns every character to rest and a neutral face; scenes give back the faces they change; a voice with word
  timings can speak whole lines. It makes no network calls, and nothing
  else imports it. `examples/ai.html` shows it offline.

**Smaller package**

- Comments are no longer in the shipped `.js` files (`npm run build` removes
  them). The `.d.ts` files keep them, so editor help is unchanged. Nothing is
  minified or renamed. Migration: line numbers in a stack trace refer to the
  shipped file, so they differ from those of the TypeScript source.
- The package no longer ships `src/` or source maps (`.js.map`, `.d.ts.map`).
  Stepping into the library in a debugger now shows the compiled JavaScript,
  which keeps its names, and "go to definition" opens the `.d.ts`.
  Migration: if your build or debugger read the library's TypeScript sources,
  take them from the repository at the matching version.

**Nothing cut off the top**

- A 2D rig now draws outside its box (`.ca-svg` has `overflow: visible`), also
  without a `Performer`, so `jump`, `bounce` and `stretch` no longer lose a tall
  character's head. Sizes and movements are unchanged. See
  [Room to move](README.md#room-to-move).

**`peek` keeps the face**

- `peek` dips and looks round one side and then the other instead of squashing
  flat, in 2D and 3D. It now moves the head as well as the body (a character
  without a head layer gets the body part alone), and lasts 1.7 s instead of
  1.5 s. Laki's head would dip into the shell, so `peek` joins his
  `gestureFallback` and `planGesture` reports `fallback` for him.
- A `ThreeActor`'s canvas reaches a little further past its box (50 art units
  above and 35 to each side, from 44 and 32) so that a taller jump fits. The box,
  and the character's size in it, are unchanged.

**Fire is breathed, not pasted on**

- The character takes a small breath, opens its mouth while the flame burns and
  closes it again on the face that was there. `fire` now lasts 1.85 s instead of
  1.6 s. Under reduced motion fire is still left out altogether.
- A character can say where its flame starts with `.fxAnchor[data-fx="fire"]`
  in its art.
- A tear shrinks away instead of turning grey as it fades.

**Redrawn characters**

- Pashmak, Khersi, Boomi and Tondpa are redrawn, with outlines, arms or wings
  that join the body, and a distinct silhouette each. Slugs, layer names and
  `ca-` classes are kept, and each has moved to its own file under
  `src/characters/`. **Screenshot and markup snapshots change.**
- Pashmak, Khersi and Tondpa gain a `walk` gait.
- Pashmak, Khersi and Tondpa now have arm and leg layers, so gestures that used
  the whole-body fallback move their limbs.
- Boomi has a head layer of its own, so `nod`, `shake`, `nuzzle`, `tilt`,
  `sneeze` and the head posture of an emotion turn its head.
- Several pivots and eye and mouth positions of these four have moved. An app
  that places things over them should check them.
- Tondpa has longer arms (arm pivots `[77, 130]` and `[123, 130]`), and Tondpa
  and Khersi wave beside the face, not across it.
- Simorgh is redrawn in the same style and has moved to its own file. Its wings
  and tail are opaque, layered feathers, its wing pivots are now `[69, 128]` and
  `[131, 128]`, its eyes are larger, and it has its own wing poses for `clap`,
  `hug`, `wave`, `cheer`, `stretch` and `highfive`.
- Charkhi and Robo are redrawn in the same style and have moved to their own
  files. Charkhi keeps its shape, face and antennas. Robo has jointed arms with
  metal claws, and its own `clap` and `hug` poses. No pivot of either has moved.
- Tondpa has a sculpted 3D body: one silver white fur with a lighter belly, hollow pink-fronted ears
  with the near one folded, a cotton tail, short front paws and long hind feet.
  Its 3D paws sit a little further back; no pivot has moved.
- Simorgh has a sculpted 3D body with feathered wings, crest and tail.
- Robo has a sculpted 3D body: a rounded head with a glass screen, jointed arms
  with pale claws, a tread base on wheels and a hatch on the back. Its 3D arm
  pivots move to the middle of the body (`z` 0). Sculpted shapes gain a hard,
  round-cornered part (`corner`, `edge`, `yaw`).
- Charkhi has a sculpted 3D body: a domed shell with the face on its windscreen,
  four wheels under mudguards, chrome bumpers, lamps and a rear window. Its 3D
  mouth sits a little higher, so an open mouth stays on the glass.

**Turning sideways**

- `turnTo('left' | 'right' | 'front')` and `heading` on `ThreeActor` and
  `ActorModel`: the body turns 45 degrees, eased. `yaw` is unchanged. On
  `ActorRig` the call is accepted and the picture does not change.
- `walkGroundSpeed(size, speed)` and `WALK_GROUND_SPEED`: how fast to move a
  weighted walk so its feet do not slide.

**New entry points**

- `pixel-wizards-charachters/effects`: `effect(actor, name)` plays `hearts`,
  `stars`, `confetti`, `zzz`, `tears` or `fire` over an `ActorRig` or a
  `ThreeActor`. See [Effects](README.md#effects).
- `pixel-wizards-charachters/core` (the SVG rig) and `/three/core`
  (`ThreeActor`, `ActorModel`) come without the roster, and
  `pixel-wizards-charachters/characters` has each character by name, so an app
  can ship only the ones it uses. `/core` and `/characters` are used together;
  `.`, `./react` and `./three` still register all ten.
- `registerCharacters(...specs)` lets `apply({ character })` switch to your own
  specs by `slug`, as it does to the built-in ones.

**Performance layer**

- `Performer`, over `ActorRig`, `ThreeActor` or `ActorModel`: looping states
  (`listening`, `thinking`, `speaking`, `waiting`, `sleeping`), reactions
  (`correct` in three sizes and `tryAgain`) with a one-place queue and an
  `onEnd` of `'done'`, `'interrupted'` or `'dropped'`, seeded idle movements and
  dozing, and still poses under reduced motion. See
  [Performing](README.md#performing-states-and-reactions).
- `onEnd` callbacks may call anything on the performer. Unknown state, reaction
  and size names are reported to `onInvalidFrame`; `FrameIssue['channel']`
  gains `'state'`, `'reaction'` and `'size'`.
- `stop()`, `setFace()` and `face` on the performer (type `AppFace`), and
  `stopGesture()` on `ActorRig`, `ThreeActor` and `ActorModel`.
- `pause()` and `resume()` on the performer and on `ActorRig`, `ThreeActor` and
  `ActorModel`. They do not pause your app's audio. Destroying an actor does not
  destroy its performer.
- `setPoseSource()` and `refreshPose()` on the three renderers, for a
  performance layer of your own (`PoseSource`).

**Speech**

- `speak()` on `ActorRig`, `ThreeActor` and `ActorModel` returns a
  `SpeechHandle` (`stop()`, and `done`, which resolves `'done'`, `'stopped'` or
  `'interrupted'`). `useActor().speak` returns it too, or `undefined` before
  mount.
- The second argument can be `SpeakOptions`: `audio` (a media element, or
  `{ context, startTime }` for Web Audio), `perViseme`, `duration` and `onEnd`.
  The mouth follows the clock's current time instead of a chain of timers, so
  it cannot drift. A number there is still `perViseme`.
- `speak()` also takes timed `VisemeCue`s, made from speech services by
  `cuesFromWords`, `cuesFromCharacters`, `cuesFromAzure` and `cuesFromPolly`.
  New types `VisemeCue`, `MediaClock`, `ContextClock`, `SpeakOptions`,
  `SpeechHandle`, `SpeechEnd` and `WordTiming`.
- Speech cut off when a `ThreeActor` changes renderer (a lost or restored
  WebGL context, a second `mount()`) ends as `'interrupted'`, after the new
  renderer is in place, so a chained line is heard.
- A destroyed actor, or a `ThreeActor` not yet mounted, speaks nothing: `onEnd`
  is not called and `done` resolves `'stopped'` on a later task.

**Faces**

- **Every emotion now has its own face, and characters look different.** Mouth
  shapes follow the emotion, speaking or not; eyes can be joyful, contented,
  winking, hearts, stars, wide, heavy or lowered; and there are marks (tear,
  question mark, zzz, sparkles, blush, dots, cheer bursts). `sad` no longer
  smiles. See [Faces](README.md#faces). New `EmotionSpec` fields `eyes` and
  `mark`. **Screenshot and markup snapshots change.**
- Brows are redrawn, thicker, in 2D and 3D; the eye ring is darker; and some
  characters' shading and posture are adjusted so that heads, ears and tails
  stay in the frame.

**3D after a lost WebGL context**

- A context the browser takes and later restores no longer ends 3D for good:
  `ThreeActor` shows the SVG rig meanwhile (with `fallback: false` it keeps its
  blank canvas) and returns to 3D on the current frame. `onFallback` is called
  at each loss, with either setting, not only from `mount`.
- A numeric string is accepted as `size` again (`'200'`).

**Changed**

- **Display strings are now English.** The roster's `name` values are `Roozi`,
  `Ava`, `Pashmak`, `Laki`, `Tondpa`, `Boomi`, `Khersi`, `Simorgh`, `Charkhi`
  and `Robo`; `role` is `Words`, `Conversation`, `Stories`, `Review`, `Games`,
  `Letters`, `Math`, `Guide`, `Roads` and `Questions`; and `EMOTION_LABELS` and
  the `VISEMES` labels are English. Slugs, emotion and viseme ids and the API
  are unchanged. **If you showed the Persian names, roles or labels to users,
  keep your own copies of them, keyed by slug or id.** The studio example and
  the documentation are English too.
- **A gesture in the frame starts when the driver's value changes (PW-05).**
  The gesture channel clears itself when a gesture ends, and a new gesture
  started whenever the channel changed. So a driver that kept
  `gesture: 'wave'` in the frame it sent every tick waved again after every
  wave. `ActorRig` and `ActorModel` now compare against the value the driver
  last sent: the wave plays once. To repeat a gesture through the frame, send
  `null` in between, or call `playGesture`, which plays every time. **If you
  re-sent the same gesture on its own to play it again, send `null` first or
  use `playGesture`.**
- **`renderActorSVG` shows the frame's live channels at rest (PW-08).** It
  used to draw the art and nothing the rig writes onto it, so a server render
  looked straight ahead, brows level and spine upright whatever the frame
  said, and the page jumped when the client rig took over. It now bakes in
  gaze (the irises, and the head turning after them), `browRaise`, `yaw` (the
  2.5D slide and the shading), the emotion's posture and a locomotion's lean:
  the SVG matches the rig settled on the same frame, checked hook by hook for
  every character. Out-of-range numbers are held to the rig's ranges too.
  Blinks, breathing, the gait cycle, gestures and the idle loop stay
  rig-only. **Snapshots of static renders change** for any frame with a
  non-neutral emotion, gaze, brows, yaw or locomotion.
- **`<CharacterActor>` server-renders the character (PW-07).** It used to
  render an empty `<div>` until the rig mounted, so a server-rendered page
  showed nothing there and then the character popped in. It now holds the
  static SVG of its `frame` until then, which the rig matches when it takes
  over, and the rig mounts already on that frame instead of easing in from
  neutral. `ssr={false}` restores the empty `<div>`. **Markup snapshots of the
  component change.**
- **`<CharacterActor>` callback props are live (PW-07).** `onFrame` used to be
  the function from the first render, kept until the character, size or
  `blink` changed.

**Added**

- **Examples cover more of the library.** The studio offers every locomotion
  (`roll` was missing), lets you pet the character (`PetDriver`), and shows the
  clicked gesture's timeline rather than the previous one. It also drives the
  performance states, reactions and pause in both views, keeps them side by side
  on narrow screens, and has a favicon.
- **One demo page for 2D and 3D.** The 3D preview (`examples/three.html`) is
  now part of `examples/studio.html`: every control drives both views, the 3D
  one orbits by dragging (with "Reset view"), and `?c=<slug>` still opens on a
  character. Without `three` or WebGL the 2D studio carries on. Frame-by-frame
  is 2D only. `npm run demo:3d` is now an alias of `npm run demo`.
- **English lip-sync.** `textToVisemes`, and so `speak()`, now reads Latin
  letters, ignoring case: `a e i` → `aa`, `o u w` → `u`, `m b p` → `mbp`,
  `f v` → `rest`, other letters → `l`. `PMAP` carries the new lowercase keys.
  It is an approximate map of written letters, not of sounds. Persian output is
  unchanged; Latin letters inside Persian text, previously skipped, now move
  the mouth.
- **Twelve gestures:** `cheer`, `highfive`, `hug`, `stretch`, `bow`, `dance`,
  `wiggle`, `giggle`, `peek`, `stomp`, `tilt` and `sneeze`, on every character
  and in both renderers. `dance`, `peek` and `stomp` need footing (`idle` or
  `walk`). Laki does `cheer`, `highfive`, `stretch` and `sneeze` with its whole
  body. If you switch exhaustively over `Gesture`, add the new names.
- `playGesture(g, { onEnd })` on `ActorRig`, `ActorModel` and `ThreeActor`.
  `onEnd` is called once with `'done'`, `'blocked'`, `'skipped'` or
  `'interrupted'`. New types `GestureEnd` and `PlayGestureOptions`.
- `renderActorSVG(spec, frame, size, emotions, { motion })`: the rig's
  `motion` option, so a static render matches a rig tuned with it. New type
  `RenderOptions`.
- `<CharacterActor>` takes every `ActorRig` option as a prop: `onSettled`,
  `onGestureBlocked`, `onInvalidFrame`, `reducedMotion`, `motion`, `micro` and
  `interpolation`, as well as the existing ones. `emotions` and `motion`
  change live, and the rest rebuild the rig onto the current frame. `rigRef`
  also takes a callback ref.
- `useActor()` in `pixel-wizards-charachters/react`: a handle with `rigRef` to
  pass to `<CharacterActor>`, the mounted `rig`, and `apply`, `speak`,
  `playGesture` (with `onEnd`), `blink` and `finish`, which go to whichever
  rig is mounted. New type `ActorHandle`.
- `<CharacterActor>` with an unknown `character` logs a console warning once
  per name, outside production builds. It used to render nothing silently.

**Fixes**

- `playGesture()` on a destroyed `ThreeActor` or `ActorModel` calls nothing, as
  on a destroyed `ActorRig`. `destroy()` inside a callback while a
  `ThreeActor` changes renderer no longer throws.
- `destroy()` or `dispose()` inside a callback ends that renderer's callbacks:
  no `onSettled`, gesture `onEnd`, second `onInvalidFrame` or pose-source tick
  follows. A line being spoken ends `'stopped'`. `ActorModel.setCharacter()`
  after `dispose()` does nothing.
- `Performer.destroy()` inside a reaction's `onEnd` no longer calls that
  `onEnd` twice or starts what was asked next, and inside its own tick no
  longer throws.
- Restarting a gesture while it played no longer stops the restart early. The
  first run's end timer used to clear the animation partway through the
  second.
- A frame applied before `mount()` now shows on mount. Its posture used to
  stick to the body group for good, and its brows, squint and mood waited for
  the next change.
- An `undefined` or `null` channel value no longer throws or breaks the rig, in
  2D, 3D or React. `speak()` with something that is not text does nothing, and
  a `size` that is not a positive number uses the default.
- `onEnd` now reports `'done'` in real browsers. Chrome rewrites the inline
  `animation` value, so every finished gesture used to report `'interrupted'`
  and keep its animation.
- A gesture carries on where it was through an emotion or facing change.
- A destroyed rig starts no timer or animation frame, and a second `mount()`
  leaves nothing from the first behind, in `ActorRig` and `ThreeActor`.
- **3D actors no longer go blank when the browser runs out of WebGL
  contexts.** `destroy()` releases the context. An actor that loses its context
  falls back to SVG and calls `onFallback`.
- The React `<CharacterPicker>` can be used from the keyboard, and both pickers
  also take Home and End. New `label` option and prop for the group's name.
- Static markup can have unique ids: `renderActorSVG(..., { idSuffix })`, and
  `characterRoster` takes `idSuffix`. `<CharacterActor>` and both pickers set
  it themselves.
- A mounted rig and the vanilla picker work under `style-src 'self'`. See
  [Strict CSP](README.md#strict-csp) for what does not.

## 1.7.1

**Fixes**

- **No full re-render per tick or per stroke (PW-06).** `ActorRig` called
  `spec.render()`, which builds the whole art string, on every animation tick
  just to read the mouth anchor. `PetDriver` did the same on every stroke to
  read two layer origins. The mouth anchor is now read when the art is drawn,
  and the pet zones once per spec. The mouth's DOM is also rewritten only when
  its markup changes. `petZones` still returns a fresh array.

## 1.7.0

**Fixes**

- **Rig styles reach every document and shadow root (PW-03).** The rig
  stylesheet and the gesture keyframes used to be injected into the first
  document only. A rig in an iframe, a popup or any shadow root silently
  stopped blinking, folding its wings and gesturing. Injection is now tracked
  per document and per shadow root, and a removed `<style>` is injected again
  on the next render. `ensureAction` takes a shadow root as well as a document.
- **`ThreeActor` falls back to SVG without WebGL (PW-14).** `mount` used to
  throw `Error creating WebGL context.` with the model half-built. It now
  mounts the SVG `ActorRig` in the same host and sends every call to it.
  This adds:
  - `actor.backend`, which reports `'webgl'` or `'svg'`;
  - the `onFallback(error)` option, called once on fallback;
  - the `fallback: false` option, which restores the throw and leaves the
    host empty.
- **`frame.character` switches the character (PW-01).** It used to be
  ignored, so a driver sending frames as JSON had no way to change characters.
  `apply({ character: 'ava' })` now does what `setCharacter(CHARACTERS.ava)`
  does, in `ActorRig`, `ActorModel` and `ThreeActor`. An unknown name is
  reported through `onInvalidFrame` (new channel `'character'`) and the current
  character stays. A custom spec that is not in `CHARACTERS` is still switched
  to with `setCharacter`.
- **Gestures play while rolling (PW-02).** All ten were refused during `roll`,
  the only gait of Charkhi and Robo. `roll` now follows the `fly` rule: everything
  plays except `jump`, `bounce` and `clap`, which need footing.
- **Bad numbers are reported instead of zeroed (PW-09).** `intensity: 'high'`,
  `mouthOpen: NaN` or `gaze: 'left'` used to become 0 silently, so the
  character went flat. `sanitizeFrame` now reports a value that is not a finite
  number (channels `intensity`, `mouthOpen`, `browRaise`, `speed`, `yaw`,
  `gaze`) and keeps the current value. A finite number out of range is still
  clamped, without a report.
- **`destroy()` cancels every timer (PW-11).** The gesture-end, blink-reopen
  and double-blink timers ran on after it and kept the rig alive until they
  fired.
- **Reduced motion is followed after mount (PW-15).** Under
  `reducedMotion: 'auto'`, `ActorRig` and `ThreeActor` used to read the OS
  setting once. They now follow changes. New: `ActorModel.setReducedMotion(on)`.
- **No duplicate ids (PW-16).** Two rigs of one character put identical eye
  clip-path ids and two `id="mouthG"` in the page. A mounted rig now gives
  every id its own suffix. **If you query the mouth group of a mounted rig,
  use `.mouthG`**: its id is now unique per rig. Static renders keep
  `id="mouthG"` and gain the class.

**Tooling and docs**

- CI on every pull request. It runs typecheck, the test suite on Node 22 and
  24, a check that the committed `dist/` matches a fresh build, and a check of
  what would be published. It also imports the package on Node 18 and 20, and
  runs browser smoke tests in Chromium, Firefox and WebKit.
- The package now ships `src/`, so the source maps resolve to real files.
  That makes it about 93KB larger packed.
- `engines` is now `node >=18`. The yarn `packageManager` field is gone,
  because the repo uses npm (`package-lock.json`).
- Doc fixes:
  - the README now lists `roll` and `nuzzle`;
  - what the static SVG render includes;
  - the PetDriver example now defines `toArtSpace`, mirrors the pointer when
    the character faces left, and plays gestures with `playGesture`;
  - CONTRIBUTING has the current bundle sizes.
- The mutation catalogue's M37 points at `src/locomotion.ts`, where
  `LOCO_FALLBACK_POSES` moved in 1.6.0; it had stopped applying.

## 1.6.0

**A three.js renderer.** `pixel-wizards-charachters/three` draws a character as
a 3D model. It reads the same `ActorFrame`, motion settings, posture, gait
tables and gesture plans as the SVG rig. three.js is an optional peer
dependency, and the core package still has no runtime dependencies.

- `ThreeActor` is the browser part: canvas, camera, lights and the animation
  loop. It has the same methods as `ActorRig`.
- `ActorModel` is the headless part. It needs no DOM or WebGL, and it runs on
  one clock with no timers, so it can be stepped in tests or from your own
  loop.
- `CharacterSpec.body3d` describes a character's 3D shape as data: primitive
  parts per layer, in the SVG's art space and around the SVG's pivots. All
  ten characters have one, and a test checks that each mirrors its 2D layers,
  pivots and face. A layer can also set `depth` (the skin solid's
  half-thickness, for a part deeper than its outline suggests, like Laki's
  shell) and `back` (art painted on its sides and back only, like Ava's hair
  behind her face).
- `yaw` and gaze turn the body and head for real. The motion engine now
  reports its attention and depth spring state (`MotionOutput.look`, `.yaw`),
  and the 3D model switches off the 2D head slide and parallax (`MOTION_3D`).
- New shared exports: `posturePoses` (the SVG rig now uses it too),
  `LOCO_FALLBACK_POSES`, `LOCO_FALLBACK_DUR`, `BROW_LINES` and
  `DEFAULT_TURN3D`. No SVG behaviour changes.
- **The 3D model wears its 2D art.** `skinModel` rasterises each layer's SVG
  art and inflates it into a closed solid: an ellipse in section, deep where
  the shape is wide, its outline real geometry traced on the art's own edge.
  Each solid sits at its layer's `body3d` depth, so the body holds together
  from the side and the back. The 2D paint order becomes a depth-test bias
  that applies only as much as a layer faces the camera. Sides and back
  show the colour at the layer's outline instead of the projected front art.
  The pure parts are exported: `silhouette`, `solidGeometry` and `paintBias`.
  The face rig is restyled to match the drawing: flat
  colours, the iris clipped to the eye white with a stencil, the 2D lid, shade
  and ring, and arched brows. A character whose 2D mouth is a beak
  (Boomi, Simorgh) gets a 3D beak: two mandibles, the lower one opening as far
  as the 2D lens opens for each viseme, with the tongue when the 2D shows it.
  `ThreeActor` applies it by default, and keeps the model hidden until the
  skin is on, so the bare primitives never flash up first
  (`skin: false` turns it off), and the headless model is unchanged.
- The sides and back are cleaner. Stripes, tufts and eye discs that reach
  a layer's outline are no longer dragged round the back as streaks
  (`dropMarks`, exported). A turned surface darkens toward its silhouette, as
  the drawing darkens toward its outline, so a turned arm stays apart from
  the body behind it.
- The README shows every character turning in 3D (`docs/media/`, linked from
  GitHub, not shipped in the package).
- `npm run demo:3d` opens `examples/three.html`, with the SVG and 3D versions
  side by side and a picker for every character (`?c=<slug>` links to one).
- New tests are in `test/three.test.mjs` (29 tests), and mutations M57–M78
  prove each new guard fails when broken.

## 1.5.0

**A motion engine every character shares, tuned by settings.** The new
`MotionEngine` (`src/motion.ts`) adds four drivers on top of the poses:

- spring-driven ears and tails that lag and settle (`secondary`)
- a head that follows the gaze and blinks on big looks (`attention`)
- lean, stop-rock, emotion pop and landing squash (`body`)
- a 2.5D three-quarter turn through the new `ActorFrame.yaw`, with per-layer
  parallax, a face slide and moving gradient shading (`depth`)

The engine has no per-character code. `DEFAULT_MOTION` is overridden by
`CharacterSpec.motion` and then by `RigOptions.motion`. Any part can be
`false`. `rig.setMotion()` and `rig.motion` change and read the settings at
runtime.

When the character is at rest the engine adds nothing, so existing frames
render as before. Reduced motion, `finish()`, `pinGaitPhase()` and
`scrubGesture()` all land the springs at once.

- Charkhi's antennae have a measured lag cap of 10° (the 28° default clips the
  roof), and its roll lean is 2.
- `attention.rise` defaults to 0, because a head that lifts with the gaze was
  measured to open the Tondpa/Khersi neck seams and bury Laki's mouth.
- Gradient ids are now namespaced per rig, so two copies of a character on one
  page no longer share `<defs>`.
- The studio has a yaw slider.
- New tests are in `test/motion.test.mjs`, and mutations M48–M56 prove each
  guard can fail. `tools/baselines/geometry.json` is unchanged.
- Mutations M15 and M26 had stopped matching after earlier refactors, so the
  run marked them invalid. Their patterns are updated, and all 56 now apply
  and are caught.

## 1.4.1

**`pixel-wizards-charachters/react` types now resolve under
`moduleResolution: "node"`.** That setting (the Create React App default)
ignores `exports`, so TypeScript could not find the React entry's types and
the import failed to typecheck even though the bundler loaded it fine. A
`typesVersions` map now points it at `dist/react.d.ts`. No runtime change.

## 1.4.0

**New character: Robo (`robo`)**, a small helper robot and the first member of
a new "robots" category. A boxy head with a glass face screen sits on a drawn
neck, so it has a real `head` layer pivoted at `[100, 102]`, the head box's
bottom edge. Arms are `farArm`/`nearArm` pivoted on the drawn shoulder bolts
(`[60, 122]`, `[140, 122]`), so wave/point/clap/shrug use the arms. Twin
antennas reuse `earL`/`earR`, rooted on the flat top edge of the head
(`[82, 36]`, `[118, 36]`). The wheel housing is static `torso` art, and
`gaits` is `['roll']` only. Its pivots and gesture routing are added to
`tools/baselines/geometry.json`; nothing else in the baseline changed.

## 1.3.1

**`role` reconciled with KoodakBook's actual module hosting.** Pashmak
`Sounds`→`Stories`, Laki `Counting`→`Review`, Tondpa `Colours`→`Games`, Khersi
`Emotions`→`Math`. `role` is descriptive metadata with no consumer in the
library itself and, per a repo grep, none in KoodakBook either — the app's
`kit.tsx` module assignment is the fact that actually matters, so `role` now
just states it instead of disagreeing with it. Charkhi's `Roads` is unchanged;
see the docstring above `CHARACTERS` for why it stays unmapped in `kit.tsx`
on purpose.

## 1.3.0

**Simorgh is layer-rig converted** — the last unlayered character, and the
roster's only remaining CSS-fallback flier. Wings map to `farArm`/`nearArm`
(`bmB`-style pivot at the shoulder line, `cy=132`, measured off the art rather
than the old hardcoded `.wingL`/`.wingR` 50px/150px rule); the three crest
feathers stay inside `head`, painted before the head circle, since there are
three of them and not a mirrored pair; the five tail feathers become their own
`tail` layer, pivoted at `[100, 132]` — not the visual centroid of the fan
(`≈[100, 158]`), which sits inside `pet.test.mjs`'s 40-unit minimum-separation
floor from the torso pivot, but level with the wings, reading the tail as
rooted at the same shoulder line. `gaits: ['fly']` is now declared, so Simorgh is
phase-driven like Boomi instead of running the legacy `caFly` CSS keyframe; it
still has no `farLeg`/`nearLeg`, so `walk` is unchanged and still CSS-fallback.

One real visual change, same as Boomi's conversion: `LAYER_ORDER` paints
`nearArm` after `torso`, so the right wing moves from behind the body to in
front of it.

**A side effect worth knowing about:** `pet.ts`'s `petZones()` reads `back` off
`torso.origin` and `tail` off `tail.origin`, so Simorgh — previously head-only,
the roster's one "no layers at all" case for petting — now exposes all three
pet zones (`head`, `back`, `tail`). Boomi is now the roster's example of the
partial case (a torso/back zone, no tail zone) that the old Simorgh-based test
covered.

`gestureRouting.simorgh.*` moves from `fallback:missing-layer` to native layers
for every gesture (`wave`/`point` → `lyr-nearArm`, `nod`/`shake`/`nuzzle` →
`lyr-head`, `shrug`/`clap` → both arms) — see `tools/baselines/geometry.json`.
No `gestureFallback` was added: the crest feathers move rigidly with the head
layer they're painted inside, so there is no Laki-style shell-clip risk to opt
around.

Six tests that used Simorgh as the canonical example of an unlayered/CSS-fallback
character were retargeted to the character that is now the real example of
each case (Charkhi for "no arm and no head layer at all", Boomi for "a torso zone
with no tail zone") rather than deleted, so each behaviour keeps a real,
passing exerciser. `npm run baseline -- --write` accepted 12 additive changes
(5 new pivots, 7 gesture-routing entries); nothing else moved.

## 1.2.0

**Petting, as a rig capability.** New `PetDriver` (`src/pet.ts`) plus
one new `Gesture`, `nuzzle`. A tap is a discrete event and needs no driver;
petting is a *sustained* input whose meaning is carried by where the hand is,
how long it stays and how far it has travelled. That accumulation is state, and
state that outlives one event belongs beside `IdleMicroMotion` and
`LocomotionDriver` rather than in whichever app mounted the character —
otherwise every app re-derives "how petted is this character right now", and
they disagree.

The driver owns three things and deliberately nothing else: which zone the hand
is in, how much affection has accumulated and how it decays, and what that
looks like (an emotion, a gaze, one-shot gestures). Hit-testing against the DOM,
pointer capture, sound, and whether petting earns a star are app policy and stay
in the app.

**Zones are derived, not authored.** `petZones(spec)` reads the head centre from
`spec.eyes` and the back/tail centres from the `torso`/`tail` layer origins, so
they cannot drift from the drawing the way a hand-copied coordinate would. The
`head` *layer* origin is the neck pivot, several units below the face, so using
it would have put the head zone on the throat — `eyes` is the measurement that
means "face". A character with no layers (Simorgh) gets its head zone only, which
is the honest answer: without layers there is no measured hip or tail to point
at. The one authored number is `PET_REACH` (54), a design parameter rather than
a measurement. Zones overlap at that radius — Charkhi's head and back centres are
44 apart — so `zoneAt` resolves by nearest centre, and the test guards a
minimum *separation* rather than a non-overlap that was never true.

**Affection accrues from travel, not from time held.** A finger parked on a
character is not stroking it, and rewarding the rest would let a child leave one
down and farm adoration. Per-sample travel is clamped at both ends so a jitter
registers nothing and a flung swipe does not fill the bar.

**Zone reactions are a table.** Head reads as affection (`love`), back as
`happy`, and the tail startles before it plays — `surprised`, resolving to
`excited` once past the delight threshold, which is how a child actually plays
with a pet. Ears and tail come free from the existing `POSTURES` map.

**Laki opts out of `nuzzle`,** joining `nod`, and for the same measured reason:
the suite reported -0.10 mouth clearance at t=0.421, so a nuzzling Laki presses
its mouth into its own shell rim. It leans its whole shell into the hand
instead, which is also the better read for a tortoise. Caught by the existing
`rig-cache` guard, not by inspection.

**Reduced motion** is suppressed on the `this.reduced` path, not by `RIG_CSS` —
`animation:none!important` cannot stop a driver that never asked CSS for
anything. The expression still changes, because a character that ignores the
child reads as broken rather than calm; what stops is the motion (no gesture is
emitted, and intensity snaps instead of ramping). Suppression sits at the single
point where `pending` is set: an earlier draft also nulled the gesture on the
way out, which looked like defence-in-depth but was dead code no test could
distinguish — mutation-verifying it is what surfaced that.

Backward compatible: additive `Gesture` value, one new module, one character
opting out of one gesture. No existing `ActorFrame`, `CharacterSpec` or gesture
shape changes.

## 1.1.0

**A `roll` gait for Charkhi.** New `GaitName` value `'roll'` and matching
`LOCOMOTIONS` entry, phase-driven like `walk`/`fly` through the same
`Gait`/`PhaseKey` table (`GAITS.roll`, `ROLL_PHASES`). Charkhi is the only
character to declare it (`gaits: ['roll']`).

This is a suspension bob — `root`/`torso` rocking as the chassis rolls — not
the wheels spinning. `0.8.0`'s entry below answered "does Charkhi need its own
`ActorFrame` field for wheel-spin" with "no, that's a locomotion-table
question," and left it there; this is that locomotion-table question,
answered for the chassis half only. The wheels stay exactly what they were:
two static `<circle>` groups baked into `torso`'s own `art`, painted under
its highlight/shadow gradients, with no independent rotation. Turning those
into a real spinning layer would mean splitting them out of `torso` and
re-deriving that paint order — a separate, larger piece of work, not done
here.

`roll` only requires `root`, which (like `torso`) every character has
structurally — unlike `walk`/`fly`, which need per-character limb layers and
so fall back to a CSS body animation where those are missing. `roll` has no
such fallback (`LOCO_ANIM.roll` is `null`): a character that declares it is
always phase-driven. `rig.ts` gained a `loco-roll` class toggle alongside
the existing `loco-walk`/`loco-fly`, for consumers styling by locomotion.

Backward compatible: additive `GaitName`/`LOCOMOTIONS` values, one character
opting in. No existing `ActorFrame`, `CharacterSpec`, or gait table changes
shape.

## 1.0.0

The registry's published version is `0.4.0`. Everything below shipped since
then — this is a version bump on an already-public package, not a first
release. The `0.4.1` through `0.8.0` entries below have the full detail;
this entry is the summary of that gap.

**Studio tooling.** Three contact-sheet generators (`gestures.mjs`,
`emotions.mjs`, `seams.mjs`) and a numeric baseline file (`geometry.json`,
200 measurements) that render off a real mounted rig rather than restating
its maths, so what's measured is what actually ships. An interactive studio
(`examples/studio.html`) with a shared picker (`characterRoster()` /
`createCharacterPicker()`, plus a React `<CharacterPicker>` twin) and a
frame-by-frame scrubber for gestures and gaits, including the derived
anticipation/settle beats that no `poses` array names.

**Gesture library.** Six new gestures (`nod`, `shake`, `shrug`, `point`,
`clap`, `bounce`), joining the original three, each a list of parts started
in the same tick. Availability now splits into two independent axes —
structural (missing limb, falls back to whole-body) and semantic (makes no
sense in the current locomotion, blocks outright via `onGestureBlocked`) —
with `planGesture()` to ask what would happen before asking for it.

**Emotion depth.** Three new emotions (`confused`, `proud`, `shy`), each
with its own brow shape, gaze bias, blink style and posture, verified for
distinctness against the roster's own closest existing pair rather than a
hand-picked threshold. Per-character emotion overrides (`EmotionOverrides`)
let a character retune a preset without forking it.

**Gaze and eye realism.** Gaze is now three things stacked — driven
`gaze` (always dominant), the emotion's own bias scaled by intensity, and a
procedural idle saccade (damped while walking or flying) — clamped as a
sum. Blink rate and lid weight vary by emotion over the *entire* emotion
set, not a sparse table with a silent default.

**Lip-sync and viseme redesign.** The viseme table shrank from eleven
shapes to five (`rest`, `aa`, `mbp`, `u`, `l`), chosen by measuring
pairwise distinguishability rather than convenience, with every dropped
shape routed to its measured nearest survivor. Letter-per-viseme timing was
tested against six lexicon-free syllable estimators on a hand-marked
corpus and kept — none beat it, because Persian's written form genuinely
cannot distinguish some syllable counts without a lexicon.

**Robustness.** A frame with a bad value (`emotion: 'joy'`, `viseme: 'x'`,
`locomotion: 'run'`) used to either throw from inside a render or fail
silently with no signal at all. It now keeps the character's current state
and reports the rejection via `onInvalidFrame`, with `sanitizeFrame`
exported for callers who want to check first — built for the case a model
is driving the rig directly from generated JSON.

**Accessibility: reduced motion, made actually reduced.** Two features
that held a frame via a paused CSS animation (`scrubGesture()`,
`pinGaitPhase()`'s CSS-fallback branch) were silently defeated by
`RIG_CSS`'s own `prefers-reduced-motion` rule, which cannot tell a
deliberate hold from a running animation — a reviewer on a reduced-motion
browser saw nothing. Both now sample the pose directly and write it to
`transform`, bypassing `animation` entirely. New
`RigOptions.reducedMotion?: boolean | 'auto'` forces the rig independently
of the OS query.

**Charkhi and the roster taxonomy.** The roster's first vehicle and first
addition since the original eight, introducing a new collision class (a
feature pinned at its own root, which can only clip inward toward its
parent rather than pull free of it) and confirming — for this character's
feature set specifically, not as a closed claim about every future vehicle
— that no new `ActorFrame` field was needed. See "Roster categories" in
`CONTRIBUTING.md`.

**Also**: `repository`/`homepage`/`bugs` added to `package.json` so the npm
page links back to source; two broken relative README links fixed;
`CHANGELOG.md` now ships in the tarball; a `LICENSE` file added.

## 0.8.0

**New character**: Charkhi, the roster's first entry since the original eight
and its first vehicle — a new "vehicles with faces" category alongside
animals, the one fantasy creature (Simorgh) and the one human kid (Ava). It has
no `head` layer (one continuous moulded body, the mechanical reading of
Boomi's headless rule), no leg or arm layers (its wheels are static art, not a
joint — `walk`'s oscillating swing table is the wrong motion for something
that should spin), and `gaits: []`. Its twin roof antennas reuse the
`earL`/`earR` slots, pivoting at literal on-curve vertices of the torso's own
path data rather than a computed chord-midpoint — see "Roster categories" and
"Base-pinned features risk clipping inward, not detaching outward" in
`CONTRIBUTING.md`.

That second addition is a new collision class, not just a new character.
Ava's and Khersi's ear/pigtail guards protect against a feature *pulling free*
of its parent, because their pivot sits outside the parent's own silhouette.
Charkhi's antennas are pinned at their own root and cannot detach by
construction — the only failure they can have is the opposite one, the
stalk's curve swinging back far enough to dip *under* the roofline it grows
from. That needed its own probe (`charkhiRoofY`, `charkhiAntennaClip`,
`charkhiAntennaClipOnset` in `tools/lib/probes.mjs`) rather than a reuse of
the existing penetration checks. The clip threshold is measured, not assumed:
swept across the full emotion × intensity grid to a worst-case clearance of
1.302 art units, with the actual clip-onset angle (≈69.7°) found by
bisection rather than guessed, and a mutation (`M47`) that regresses the
guard's own degenerate-sampling floor to confirm the check actually bites.

Charkhi also answered a category-level question raised when the roster taxonomy
was first proposed: whether a vehicle needs its own `ActorFrame` field for
headlight-blink or wheel-spin. For this character, no — a headlight reads as
an `eyes` slot at this art scale, and wheel-spin is a locomotion-table
question rather than a frame field. That is scoped to what Charkhi's own feature
set actually needed, not a closed claim about every future vehicle; see
"Roster categories" in `CONTRIBUTING.md` for the caveat.

## 0.7.0

Reduced motion, made actually reduced. Two features that scrub or hold a frame
via a paused CSS animation — `scrubGesture()`, and `pinGaitPhase()`'s
CSS-fallback branch for unlayered characters like Simorgh — were silently
defeated under `prefers-reduced-motion`: `RIG_CSS`'s
`animation:none!important` cannot distinguish a deliberately paused hold from
a running animation, so it killed both, and a reviewer on a reduced-motion
browser saw nothing rather than the requested frame. Both now sample the pose
directly (`sampleAction`/`samplePhase`) and write it straight to `transform`,
bypassing `animation` entirely — the one path the stylesheet rule cannot veto.

`playGesture()` had the mirror problem: the gesture channel used to hold for
the full nominal duration via `setTimeout` even though the animation it was
waiting on was already invisible. It now resolves the channel at once under
reduced motion, the same way `apply()` snaps every other channel.

**New**: `RigOptions.reducedMotion?: boolean | 'auto'`, default `'auto'`.
`'auto'` reads `prefers-reduced-motion` from the OS exactly as before; `true`/
`false` force the rig into or out of reduced motion regardless of it, for a
consumer app's own accessibility setting or for a test that wants reduced
motion without depending on the environment. `render()` toggles a new
`.ca-reduced` class that is `RIG_CSS`'s manual twin of the `@media` rule, so a
forced override disables CSS-only motion identically to the OS setting.

Test coverage closed three gaps the same audit found: blink was never
independently confirmed to stay unscheduled under reduced motion, the rAF
loop that drives idle micro-motion and phase-driven locomotion was never
confirmed to not start, and the CSS-fallback hold above had no test at all —
the previous scrub tests only checked `animation-play-state`/`animation-delay`,
which would keep passing while a reduced-motion viewer saw nothing. See the
new "Accessibility: reduced motion" section in the README for the full
per-feature policy, and `CONTRIBUTING.md` for why reduced-motion tests use
`RigOptions.reducedMotion` rather than stubbing `window.matchMedia` (one test
is deliberately kept on the real OS query, to prove `'auto'` still works).

Also hardened `tools/lib/mutate.mjs`'s `runTests`: two of the new integration
tests initially skipped their `try/finally` cleanup on assertion failure
(unlike every other test in that file), so a killing mutant left a live timer
or rAF loop running after the test threw, hanging the mutation runner
indefinitely with the mutated file never restored. The tests now match the
file's established cleanup convention, and `runTests` now passes
`--test-timeout=10000` to `node --test` so any future stray handle fails the
run instead of hanging it — checked against the slowest legitimately-passing
test in the whole suite (1.74s), which leaves better than 5x headroom.

44 mutations now cover this reduction (M36–M44); 42 killed, 0 survived (one
pre-existing, unrelated invalid mutation not touched this round).

## 0.6.0

**Breaking**: the Persian viseme table shrinks from eleven shapes to five —
`rest`, `aa`, `mbp`, `u`, `l`. `e`, `i`, `o`, `f`, `sh` and `s` are gone;
`textToVisemes`/`PMAP` now route every letter that used to hit one of them to
its measured nearest survivor (`e`/`i` → `l`, `o`/`sh` → `u`, `f` → `rest`,
`s` → `l`). `viseme: 'o'` (etc.) now falls through `onInvalidFrame` like any
other unknown name instead of being accepted.

This is a legibility choice (max-min dispersion over the full pairwise
distance table, vowels and consonants dispersed separately so no merge
crosses that boundary), not a defect fix — the one genuine defect, `rest` and
`mbp` rendering identically on a beak character, was already fixed
independently and is what stayed pinned through every candidate table this
reduction considered. See the doc comment on `VISEMES` in `src/visemes.ts`
for the full measurement, including the one deliberately non-greedy call
(the letter *sin*, `s`, merges into `l`, not the geometrically closer `rest`, because routing a
real consonant into the silence shape is the exact problem being fixed).

Also fixed: `tools/lib/speech.mjs`'s `mouthShape()` never parsed beak markup
at all (it always fell into the closed-mouth branch and read the wrong
`<path>`), so every prior A3 beak measurement reported `aperture: 0`
regardless of viseme. The lips-side numbers were unaffected except for the
`rest`/`mbp` pair itself, which a separate regex bug (a literal space in
`Q ` never matched) had been silently reporting via a hardcoded fallback.

## 0.5.1

An invalid frame value no longer throws. `rig.apply({ emotion: 'joy' })` used to
fail as `Cannot read properties of undefined (reading 'squint')` from inside a
render — a whole performance lost to one bad word, in a stack trace that never
named it. `viseme` and `gesture` had the same hole, on `apply()` and on
`playGesture()`/`scrubGesture()`.

The rig now **keeps what the character is already doing** and reports the
rejection through a new `onInvalidFrame` option (`{ channel, value, kept }`);
throwing from inside it restores fail-fast. Where there is nothing to keep — the
first frame, or a static `renderActorSVG` — the documented default applies. An
unknown *gesture* is the one exception and drops to `null`, since holding the
previous one would replay a movement the caller never asked for. `sanitizeFrame`
is exported for callers who would rather check before applying; a clean frame
comes back by identity, so `speak()` still allocates nothing per viseme.

`locomotion` and `facing` are covered too, for the opposite reason: they never
threw. `locomotion: 'run'` was accepted, stored, and then matched by nothing —
the character stood still, `rig.frame.locomotion` read back `'run'`, and no
signal of any kind reached the caller. A silent no-op is the worse of the two
failures; a crash at least names a line. Neither had a registry to interrogate,
so `types.ts` now exports `LOCOMOTIONS` and `FACINGS` and derives the unions
*from* those arrays, which makes the runtime list and the type one thing rather
than two that agree today. `rig.frame` no longer reports a state the character
is not in.

This is a robustness fix rather than a feature: the intended caller is a model
emitting frames as JSON, which is exactly the consumer whose `as ActorFrame` at
the boundary is a promise it cannot keep. The numeric channels were measured for
the same failure — `intensity: 'high'`, `mouthOpen: null`, `gaze: null` — and
none of them put a `NaN` into the DOM, so none of them are guarded.

Found by the 0.5.0 tarball smoke test, not by a unit test, and found by accident.
Ten new mutations (M17–M26) cover the ways this guard could have been hollow —
including one that corrects the value but tells nobody, and one that adds a
locomotion no gait implements. An eleventh was written and could not be applied:
deleting a value from `LOCOMOTIONS` does not compile, because the union is
derived from it. That is a stronger guarantee than a passing test, and it is
recorded in the catalogue rather than dropped.

## 0.5.0

Tooling and a studio. The library gained the pieces needed to *look* at what it
already did — and looking found real gaps, which are listed here with the rest.

### Roozi walks with weight

Roozi's `walk` now lifts one foot at a time and keeps the other where it was
put, shifts over the standing foot, turns the shoulders against the hips, lets
head, ears and tail arrive late, and eases in and out. Seen from the side in 3D
it takes real steps; to move him across the screen without the feet sliding,
travel 70 art units a second (0.35 × `size` pixels) at `speed: 1`. New
`CharacterSpec.walkStyle: 'weighted'` asks for it; the other characters walk as
before.

### Sampling an action outside the browser

`sampleAction(action, t)` evaluates the same timeline `buildAction` serialises
into `@keyframes`, including the derived anticipation and settle, so an action
can be measured without a compositor. `sampleActionFrames` and `frameCount`
walk it at a frame rate. `actionStops()` stays the single source of truth: one
equivalence test asserts the sampler and the emitted CSS agree at every stop, so
the two cannot drift into separately-correct answers.

### Contact sheets, and one set of probes underneath them

Three generators — `tools/sheets/gestures.mjs`, `emotions.mjs`, `seams.mjs` —
render every cell off a **real mounted rig** rather than restating the rig's
maths in the tool. That distinction is the whole point: the three per-character
comparison sheets they replace stood up their own renderers and string-injected
recomputed transforms, so they depicted what the author believed the rig wrote.
`tools/lib/probes.mjs` is now the only home for pivot and seam geometry, is
documented as test-load-bearing, and is mutated like `src/`.

### Numeric baselines

`tools/baselines/geometry.json` holds 200 measurements — pivots, seams, rim
solutions, per-gesture worst clearances, gesture routing. `npm run baseline`
names what moved and by how much; `test/baseline.test.mjs` runs the same
comparison so the file cannot go stale. No image diffing: a pixel diff over 600
frames always says "something changed" and never says what.

### The studio: preview, picker, scrub

- `characterRoster()` and `createCharacterPicker()` ship in the package, with a
  React `<CharacterPicker>` twin. Two implementations, one roster, neither
  containing a list of characters — a test enumerates both and asserts they
  agree with `CHARACTER_SLUGS`.
- `rig.scrubGesture(g, t)` holds a gesture at a fraction of its timeline by
  pausing its real animation on a negative delay; `rig.pinGaitPhase(p)` holds a
  gait by pinning the driver's phase (or, for an unlayered character, by pausing
  the CSS cycle). Two mechanisms, because they are not interchangeable, and the
  studio reports which one it used.
- `rig.planFor(g)` is public: ask what would happen before asking for it.
- The studio steps a clip a frame at a time and marks the *derived*
  anticipation and settle windows under the slider — the beats that appear in no
  `poses` array and had never actually been looked at.

### Guards found by the new tooling

Two gaps existed that no threshold test could see, because both stayed inside
their margins while being wrong:

- The seam probe ignored the squash channels. Dropping them moved Laki's mouth
  by less than half a unit against a one-unit floor.
- Every Laki measurement sat within 0.2 units of the shell apex, where the rim
  genuinely is `y=76` — so a probe returning a flat 76 passed everything. The
  rim is now solved from the shipped shell path and compared at 40 samples per
  segment.

Also corrected: a doc comment in the probes claiming a "3.00 → 2.05" clearance
that does not reproduce. The real figures are 4.000 authored, 3.046 derived, and
they now live in the baseline rather than in a comment where a stale number can
hide.

### Verification of the verification

Three times, a check had *looked* clean when it had not run. `npm run mutate`
now refuses to report `killed` unless the file bytes actually changed and a
declared `expect`/`absent` post-condition holds; a crashed suite reports
`crashed`, not a kill. 16 mutations are checked in. `test/studio.test.mjs` boots
`examples/studio.html`'s own module script in jsdom, so a renamed export breaks
the suite rather than only the page. See `CONTRIBUTING.md`.

### Docs

README restructured around using the library; the internals moved to
`DESIGN.md`; `CONTRIBUTING.md` added.

## 0.4.1

Packaging and docs only — no runtime change.

- Added `repository`, `homepage` and `bugs` to `package.json`. Without them the
  npm page had no link back to the source at all, which is the root cause of the
  broken links below.
- Fixed two relative README links. npm resolves relative links against
  `npmjs.com`, so `examples/studio.html` became a 404 at
  `npmjs.com/package/examples/studio.html`. Now absolute GitHub URLs, and the
  studio section says plainly that `examples/` is not part of the package.
- The roster line listed seven characters; there are eight. `simorgh` was
  missing, despite being referenced elsewhere in the README as the unlayered
  fallback case.
- `CHANGELOG.md` now ships in the tarball.

## 0.4.0

### Gesture registry

Moved out of `rig.ts` into `src/gestures.ts`. Six new gestures — `nod`,
`shake`, `shrug`, `point`, `clap`, `bounce` — joining `wave`/`jump`/`spin`, all
inheriting derived anticipation and settle rather than authoring it per
keyframe. A gesture is now a *list* of parts started in the same tick, so a
two-armed clap or shrug cannot drift a frame apart.

Availability is two independent axes, kept apart deliberately:

- **Structural** — the limb is missing, the character opted out, or a driven
  gait owns the layer. Recoverable: the whole-body fallback plays. Derived from
  what a gait `tracks`, not what it `requires`, so a wave during a driven walk
  correctly falls back even though a walk needs only legs.
- **Semantic** — the action makes no sense in that locomotion state (you cannot
  jump off the air). Authored per gesture, and it *blocks*: nothing plays, and
  the new `onGestureBlocked` callback tells the driver rather than leaving the
  channel held.

`planGesture()` answers "what would happen if I asked for this now" without
playing it. New `CharacterSpec.gestureFallback` lets a character send a gesture
to its whole body despite having the limb — Laki's nod would otherwise put its
mouth under the shell rim. Declared rather than inferred, for the same reason
`gaits` is; a test re-derives the list from the shipped keyframes and fails if
it drifts in either direction.

### Emotions: confused, proud, shy

`confused`, `proud` and `shy`, each with its own brow shape, gaze bias, blink
style and posture. Confused is the only asymmetric brow on the roster, which is what
makes it read as confusion rather than surprise.

Distinctness is verified against the shipped roster's **own** minimum pair
separation (happy/love) rather than a threshold picked by hand, so it stays
honest if the existing emotions are retuned.

Two per-character posture overrides were required, and the existing seam guards
found both: Laki's `proud`/`shy` walked out of its measured headDrop window
(the head sits behind its shell, so the window is bounded on both sides), and
Tondpa's `proud` pulled its head off the body seam.

### Gaze and eye realism

Where the eyes point is now three things stacked — the frame's `gaze` (always
dominant), the emotion's own bias scaled by `intensity`, and an idle saccade —
clamped as a sum, so an emphatic driver gaze absorbs the bias instead of
fighting it.

The saccade is procedural: a 0.5–2.6s dwell, then a 35–70ms ease-out dart to a
nearby point, damped while walking or flying. Nothing the driver has to request
per frame. `micro: { saccade: 0 }` pins the eyes without freezing the body.

Blink rate and lid weight vary by emotion — `surprised` fastest and lightest,
`sleepy` slowest and heaviest, `shy` most likely to come in pairs. The table is
now **total** over `EmotionName` rather than sparse over a default, which is how
`surprised` had been silently sitting on the neutral blink since it was added.

### Notes

- `EmotionSpec.mouth` is documented as currently unread — `drawMouth` is driven
  entirely by `viseme` + `mouthOpen`. Wiring it would change the resting face of
  nine shipped emotions, which has not been decided.
- 253 tests (was 216); every new guard mutation-verified.

## 0.3.0

Per-character emotion overrides (`EmotionOverrides`), and the roster conversion
to layered limbs with phase-driven locomotion across all seven layered
characters. Gait eligibility became declared (`CharacterSpec.gaits`) rather than
inferred from limb structure.

## 0.2.0

Simorgh added as a full actor character; kept deliberately unlayered as the
CSS-fallback case.

## 0.1.0

Initial publishable release.
