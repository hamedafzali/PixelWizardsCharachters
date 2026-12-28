# Speech

`speak()` moves a character's mouth. It makes and plays no sound: your app plays
the audio, and tells the character either the text or the timings.

## Persian and English lip-sync

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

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

## Mouth shapes

**Five basic shapes**, `rest` `aa` `mbp` `u` `l`, and **six more**, `e` `i` `o`
`fv` `s` `sh`. A character with `mouths: 'full'` and a lips mouth draws all
eleven, each with its own teeth and lips: Roozi, Ava, Kian, Nova and Dino. Every
other character, and every beak, draws each extra name as the nearest basic one
(`e`, `i` and `s` as `l`; `o` and `sh` as `u`; `fv` as `rest`), so you can send
any of the eleven to any character.

`speak()` with text picks the set that suits the character. `textToVisemes(text)`
returns the five basic shapes and `textToVisemes(text, { full: true })` all
eleven. The basic five were cut down from an earlier eleven by measuring which
shapes were distinguishable at a child's viewing size; the method and distances
are in the `VISEMES` doc comment in `src/visemes.ts`.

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

## Handles, audio clocks and timed cues

`speak(input, options)` on `ActorRig`, `ThreeActor` and `ActorModel` returns a
`SpeechHandle`. The library moves the mouth; it does not make or play sound.

```ts
import { ActorRig, CHARACTERS } from 'actorpals'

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
import { ActorRig, CHARACTERS } from 'actorpals'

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
import { ActorRig, CHARACTERS, cuesFromWords } from 'actorpals'

const rig = new ActorRig(CHARACTERS.roozi!).mount(document.getElementById('actor')!)
const cues = cuesFromWords([
  { word: 'Hello', start: 0.0, end: 0.4 },
  { word: 'friend', start: 0.5, end: 0.9 },
])
rig.speak(cues, { audio: new Audio('hello-friend.mp3') })
```

In React, `useActor().speak` takes the same arguments and returns `undefined`
before the rig mounts.
