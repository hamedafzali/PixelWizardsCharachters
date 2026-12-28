# Let an AI direct the characters

`actorpals/ai` turns what a model says into what the characters
do, inside limits you set. It is a separate entry point, so apps that do not use
it load none of it. It never calls a model or the network: you do, and hand it
what comes back. It treats all of that as untrusted.

```ts
import { ActorRig, CHARACTERS } from 'actorpals'
import { Director, promptGuide, SCENES } from 'actorpals/ai'

const mount = (id: string) => document.getElementById(id)!
const director = new Director({
  cast: {
    // the names the model uses; the first is the default
    roozi: { actor: new ActorRig(CHARACTERS.roozi!).mount(mount('left')), about: 'a curious young fox' },
    ava: { actor: new ActorRig(CHARACTERS.ava!).mount(mount('right')) },
  },
  limits: { gestures: ['wave', 'nod', 'clap', 'bounce'], maxSpeech: 300 },
  onResult: (r) => console.log(r.status, r.do, r.who, r.reason),
})

const tools = director.tools('anthropic') // give these to the model
const system = promptGuide(director)      // and this
console.log(tools.length, system)

// a tool call, or the same thing as plain JSON
await director.callTool('character_say', { text: 'Hi! [[wave]] Shall we count?' })
await director.run({ do: 'react', reaction: 'correct', size: 'big' })

// text that is still streaming: cues act where they stand
const line = director.live({ who: 'ava' })
for (const chunk of ['Look, five st', 'ars! [[cl', 'ap]] Well done.']) console.log(line.push(chunk))
line.end()
await line.done

await director.play(SCENES.goodnight({ a: 'roozi', b: 'ava' })).done
```

## Commands

| `do` | Fields | Ends |
|---|---|---|
| `say` | `text`, `who?` | when the line has been spoken |
| `state` | `state`, `who?` | at once |
| `react` | `reaction`, `size?`, `who?` | when the reaction ends |
| `gesture` | `gesture`, `who?` | when the movement ends |
| `emote` | `emotion`, `intensity?`, `who?` | at once; the face stays (a scene gives it back) |
| `look` | `at`, `who?` | at once; the gaze stays (a scene gives it back); `at` is `child`, `left`, `right`, `up`, `down`, a character, or your own `targets` |
| `turnTo` | `heading`, `who?` | at once; it stays turned (a scene turns it back); `heading` is `left`, `right` or `front`. Seen in 3D only |
| `effect` | `effect`, `who?` | when the [effect](effects.md) ends; `zzz` and `tears` after 5 s |
| `wait` | `seconds` | after the time, at most `maxWait` |
| `scene` | `name` | when a scene from `scenes` ends |
| `stop` | | at once; everything ends and every face goes back to neutral |

Every command resolves to `{ status, do, who, reason }`, and never rejects.
`status` is `done`, `interrupted` (something took its place, or `stop`),
`dropped` (the character could not do it just then) or `rejected` (unknown, not
allowed, too long, too fast). `reason` is a short sentence a model can act on.
`director.describe()` is a compact picture of the stage, what may be asked, and
the last five results.

## Cues in streamed text

`[[wave]]` `[[happy]]` `[[happy:0.5]]` `[[look:ava]]` `[[effect:stars]]`
`[[turn:left]]` `[[wait:2]]` `[[state:thinking]]` `[[react:correct:big]]`, and `[[@ava]]` to hand
the voice over. A cue never appears in the text `push` and `end` return, and is
never spoken. Single brackets are ordinary text, so is `[[1, 2]]`, and `\[[`
writes two brackets. A cue may be cut across chunks. An unfinished or unknown
one is removed and reported as `rejected`.

**Stop.** `stop` (the command, a tool call or `director.stop()`) ends speech,
scenes, waits and effects, drops what is queued, settles a moving gesture to
rest and returns every character to idle with a neutral face looking ahead. A
character the model turned faces the way it did before.
Wire it to the Stop button your app or a parent presses.

**Timing.** A cue runs when the words before it have been spoken. With the
built-in letter-timed mouth that is between the right two words. With your own
voice there are two ways, chosen per cast member:

```ts
import { ActorRig, CHARACTERS, type WordTiming } from 'actorpals'
import { Director } from 'actorpals/ai'

// yours: a text-to-speech call that also says when each word starts and ends
declare function tts(text: string): Promise<{ audio: HTMLAudioElement; words: WordTiming[] }>

new Director({
  cast: {
    roozi: {
      actor: new ActorRig(CHARACTERS.roozi!),
      wholeLine: true,
      async voice(text) {
        const { audio, words } = await tts(text)
        await audio.play()
        return { audio, words } // seconds from the start of this clip
      },
    },
  },
})
```

- With `wholeLine: true`, `voice` gets the whole line, so a cue in mid-sentence
  does not cut the audio; it fires as its word arrives. The line is cut only at
  a `wait` or a change of speaker, and a live line also at the end of each
  sentence. Without `words`, cue times are estimated from the clip's length.
- Without `wholeLine`, `voice` gets one piece per cue and sentence, and you
  return one clip for it (`{ audio }` or `{ duration }`). No timings are needed,
  but a voice may be heard to break where a cue stands.

## Limits and safety

`limits` sets the allowed commands, states, reactions, gestures, emotions and
effects, `rate` (default 60 per 10 s; `stop` is free), `maxSpeech` (400),
`maxStream` (2000), `maxQueue` (8) and `maxWait` (10). The same lists shape the
tools and the prompt. Text is only ever handed to `speak`; show it with
`textContent`, not as HTML.

The limits bound what a model can make the characters do, not what it says.
Filtering the words, and what a child's words are sent to, are your app's job.

Scenes are data (`{ seq: [...] }`, `{ all: [...] }`, or a command). `SCENES` has
`greeting`, `quiz`, `story`, `lessonComplete` and `goodnight`; each takes
`{ a, b? }` and your own lines. `play` obeys the allow lists but not the rate
limit, and returns `{ stop, done }`. When a scene ends or is stopped, faces,
gazes and headings it changed go back to what they were, unless something later changed them
again; put `keep: true` on a step to leave its face, gaze or heading. A model starting a
scene by name is one command against the rate limit, and only one such scene
runs at a time. `director.pause()`, `resume()` and `stop()`
cover the whole stage; pause your own audio with them.

`effect` plays the library's [effects](effects.md) (`hearts`, `stars`, `confetti`,
`zzz`, `tears`, `fire`) on any `ActorRig` or `ThreeActor`. Leave some out with
`limits.effects`, for instance for a young audience
`['hearts', 'stars', 'confetti', 'zzz']`. A cast member may bring its own
`effects` (anything with `names` and `play(name)` returning `{ stop, done }`),
or `false` for none.

`turnTo` uses [turning](3d.md#turning-sideways-and-walking-across). It has **no
visible effect in 2D**: an `ActorRig`, or a `ThreeActor` on its SVG fallback,
records the heading and draws the same picture, and the command still ends
`done`. A cast with no character that can turn is not offered it.

The names a model may use are the library's own lists (states, reactions,
gestures, emotions, effects, headings), so what a later version adds is offered
without a change on your side unless `limits` narrows it. Any character can be
cast; `describe()` lists under `cannot` the gestures a body has nothing to move
for.

## With Claude

Keep the call on your server, so no key reaches the page. The page gets the text
and tool calls, runs `line.push(text)` and `director.callTool(name, input)`, and
sends each result back.

```js
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// `system` and `tools` are your server's own copies of promptGuide(director) and
// director.tools('anthropic'), never something the page sends.
// `play.text` and `play.tool` reach the page.
export async function direct({ system, tools, messages }, play) {
  for (let turn = 0; turn < 8; turn++) {
    const stream = client.beta.messages.stream({
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      tools: tools.map((t) => ({ ...t, eager_input_streaming: true })),
      messages,
    })
    stream.on('text', (text) => play.text(text))
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') return play.refused()
    messages.push({ role: 'assistant', content: message.content })
    if (message.stop_reason !== 'tool_use') return messages

    const results = []
    for (const block of message.content) {
      if (block.type !== 'tool_use') continue
      // `callTool` checks every field, so a cut-off input is rejected, not run.
      const result = await play.tool(block.name, block.input)
      results.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: JSON.stringify(result),
        is_error: result.status === 'rejected',
      })
    }
    messages.push({ role: 'user', content: results })
  }
  return messages
}
```

Text that this model writes between two tool calls can come back as a progress
note instead of a `text` event, and is then not spoken. Tell the model in
`system` to put every line for the child in `character_say`, or in its answer
with cues such as `[[wave]]`.

Sign in with `ant auth login` (see the
[ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)),
or set `ANTHROPIC_API_KEY` on your server.
Claude Opus 5.6 requires 30-day data retention on your organization. `fallbacks`
lets another model answer a request this one declines.

Other providers: `director.tools(format)` also gives `'openai'`, `'openai-chat'`,
`'gemini'`, `'gemini-generate'` and plain `'json-schema'`.

`examples/ai.html` runs all of this offline with a scripted model, one character
in 2D and one in 3D (`ENTRY=/examples/ai.html npm run demo`).
