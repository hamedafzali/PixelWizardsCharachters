/**
 * Timings from speech services → {@link VisemeCue}s. All times come out in
 * seconds. Each service's ids are folded onto the library's five shapes.
 */
import type { VisemeName } from './types.js'
import { PMAP } from './visemes.js'
import type { VisemeCue } from './speech.js'

/** One timed word, in seconds, as most recognisers and TTS services report them. */
export interface WordTiming {
  word: string
  start: number
  end: number
}

/** Word timings: each word's letters are spread evenly over it, and the mouth rests after it. */
export function cuesFromWords(words: readonly WordTiming[]): VisemeCue[] {
  const out: VisemeCue[] = []
  for (const { word, start, end } of words) {
    const shapes: VisemeName[] = []
    for (const ch of word) {
      const v = PMAP[ch.toLowerCase()]
      if (v) shapes.push(v)
    }
    const per = (end - start) / shapes.length
    shapes.forEach((viseme, i) => out.push({ t: start + i * per, viseme }))
    // Overwritten by the next word if it starts here: the later cue wins.
    out.push({ t: end, viseme: 'rest' })
  }
  return out.sort((a, b) => a.t - b.t)
}

/**
 * ElevenLabs `…/with-timestamps` `alignment`.
 * https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
 */
export function cuesFromCharacters(alignment: {
  characters: readonly string[]
  character_start_times_seconds: readonly number[]
  character_end_times_seconds: readonly number[]
}): VisemeCue[] {
  const out: VisemeCue[] = []
  alignment.characters.forEach((ch, i) => {
    const t = alignment.character_start_times_seconds[i]!
    const viseme = PMAP[ch.toLowerCase()] ?? (/[\s.,!?;:،؛؟]/.test(ch) ? 'rest' : undefined)
    if (viseme) out.push({ t, viseme })
  })
  const end = alignment.character_end_times_seconds[alignment.characters.length - 1]
  if (end !== undefined) out.push({ t: end, viseme: 'rest' })
  return out
}

// Azure viseme ids 0..21, in order.
// https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme
const AZURE: VisemeName[] = [
  'rest', 'aa', 'aa', 'u', 'l', 'l', 'l', 'u', 'u', 'aa', 'u', 'aa', 'l', 'l', 'l', 'l', 'u', 'l', 'rest', 'l', 'l', 'mbp',
]

/** Azure Speech `visemeReceived` events; `audioOffset` is in 100 ns ticks. */
export function cuesFromAzure(events: readonly { audioOffset: number; visemeId: number }[]): VisemeCue[] {
  return events.map((e) => ({ t: e.audioOffset / 1e7, viseme: AZURE[e.visemeId] ?? 'rest' }))
}

// Amazon Polly en-US viseme names.
// https://docs.aws.amazon.com/polly/latest/dg/ph-table-english-us.html
const POLLY: Record<string, VisemeName> = {
  p: 'mbp', t: 'l', S: 'u', T: 'l', f: 'rest', k: 'l', i: 'l', r: 'l', s: 'l', u: 'u',
  '@': 'aa', a: 'aa', e: 'l', E: 'aa', o: 'u', O: 'u', sil: 'rest',
}

/**
 * Amazon Polly speech marks: the line-delimited JSON it returns, or the parsed
 * objects. Only `viseme` marks are read; `time` is in ms.
 * https://docs.aws.amazon.com/polly/latest/dg/output.html
 */
export function cuesFromPolly(marks: string | readonly { time: number; type: string; value: string }[]): VisemeCue[] {
  const list = typeof marks === 'string'
    ? marks.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as { time: number; type: string; value: string })
    : marks
  return list.filter((m) => m.type === 'viseme').map((m) => ({ t: m.time / 1000, viseme: POLLY[m.value] ?? 'l' }))
}
