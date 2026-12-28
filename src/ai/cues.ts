/**
 * The inline cues of streaming text: `Hello [[wave]] there`.
 *
 * A character-by-character state machine, so the result cannot depend on where
 * the chunks of a stream were cut.
 */

/** Longest cue between its brackets; anything longer is ordinary text. */
export const MAX_CUE = 48

export type CueToken =
  | { type: 'text'; text: string }
  /** a finished `[[body]]`, not yet known to mean anything */
  | { type: 'cue'; body: string }
  /** something that was plainly meant as a cue and cannot be read; its brackets are removed */
  | { type: 'broken'; body: string; why: 'unfinished cue' | 'cue too long' }

type Mode = 'text' | 'slash' | 'slashOpen' | 'open1' | 'open2' | 'body' | 'close'

export class CueParser {
  private mode: Mode = 'text'
  private body = ''
  private out: CueToken[] = []
  private text = ''
  /** the last character of clean text, so removing a cue leaves one space */
  private last = ' '
  private skipSpace = false

  /** The tokens this chunk completes. What could still become a cue is held. */
  push(chunk: string): CueToken[] {
    for (let i = 0; i < chunk.length; i++) this.read(chunk[i]!)
    return this.take()
  }

  /** The stream is over: let go of what was held. */
  end(): CueToken[] {
    const mode = this.mode
    this.mode = 'text'
    if (mode === 'slash') this.emit('\\')
    else if (mode === 'slashOpen') this.emit('\\[')
    else if (mode === 'open1') this.emit('[')
    else if (mode === 'open2') this.emit('[[' + this.body)
    else if (mode !== 'text') this.mark({ type: 'broken', body: this.body.trim(), why: 'unfinished cue' })
    this.body = ''
    const tokens = this.take()
    this.last = ' '
    this.skipSpace = false
    return tokens
  }

  private read(c: string): void {
    switch (this.mode) {
      case 'text':
        if (c === '\\') this.mode = 'slash'
        else if (c === '[') this.mode = 'open1'
        else this.emit(c)
        return
      case 'slash':
        if (c === '[') this.mode = 'slashOpen'
        else this.back('\\', c)
        return
      case 'slashOpen':
        if (c === '[') {
          this.mode = 'text'
          this.emit('[[')
        } else this.back('\\[', c)
        return
      case 'open1':
        if (c === '[') {
          this.mode = 'open2'
          this.body = ''
        } else this.back('[', c)
        return
      case 'open2':
        // A cue starts with a letter or `@`; `[[1, 2]]` is just text.
        if (c === ' ' && this.body.length < MAX_CUE) this.body += c
        else if (c === '[') this.emit('[')
        else if (/[A-Za-z@]/.test(c)) {
          this.body += c
          this.mode = 'body'
        } else this.back('[[' + this.body, c)
        return
      case 'body':
        if (c === ']') this.mode = 'close'
        else if (c === '[' || c === '\n') this.broken(c)
        else if (this.body.length >= MAX_CUE) {
          // Keep the words, lose the brackets.
          this.mode = 'text'
          this.mark({ type: 'broken', body: this.body.slice(0, 16), why: 'cue too long' })
          this.emit(this.body)
          this.read(c)
        } else this.body += c
        return
      case 'close':
        if (c === ']') {
          this.mode = 'text'
          this.mark({ type: 'cue', body: this.body.trim() })
        } else this.broken(c)
    }
  }

  private back(text: string, c: string): void {
    this.mode = 'text'
    this.emit(text)
    this.read(c)
  }

  private broken(c: string): void {
    this.mode = 'text'
    this.mark({ type: 'broken', body: this.body.trim(), why: 'unfinished cue' })
    this.read(c)
  }

  private emit(s: string): void {
    for (const c of s) {
      if (this.skipSpace && (c === ' ' || c === '\t')) continue
      this.skipSpace = false
      this.text += c
      this.last = c
    }
  }

  private flushText(): void {
    if (this.text) this.out.push({ type: 'text', text: this.text })
    this.text = ''
  }

  private mark(token: CueToken): void {
    this.flushText()
    this.out.push(token)
    this.skipSpace = /\s/.test(this.last)
  }

  private take(): CueToken[] {
    this.flushText()
    const out = this.out
    this.out = []
    return out
  }
}
