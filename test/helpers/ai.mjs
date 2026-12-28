/** A character with no renderer: speech and gestures end when the test says so. */
export function fakeActor(extra = {}) {
  const actor = {
    goal: { character: 'roozi', emotion: 'neutral', intensity: 0.5, gaze: { x: 0, y: 0 }, browRaise: 0, facing: 'right', yaw: 0 },
    applied: [], said: [], gestures: [], source: null, held: false,
    setPoseSource(s) { actor.source = s },
    refreshPose() {},
    heading: 'front', turns: [],
    turnTo(h) { actor.heading = h; actor.turns.push(h) },
    apply(f) { actor.applied.push(f); Object.assign(actor.goal, f) },
    playGesture(g, o) { actor.gestures.push({ g, end: (how = 'done') => o?.onEnd?.(how) }) },
    pause() { actor.held = true },
    resume() { actor.held = false },
    speak(text, options) {
      let resolve
      const done = new Promise((r) => { resolve = r })
      const s = { text, options, over: false, end(how = 'done') { if (!s.over) { s.over = true; resolve(how) } } }
      actor.said.push(s)
      return { done, stop: () => s.end('stopped') }
    },
    ...extra,
  }
  return actor
}

export function fakeEffects(names = ['hearts', 'stars']) {
  const effects = {
    names, played: [],
    play(name) {
      let resolve
      const done = new Promise((r) => { resolve = r })
      const p = { name, stopped: false, end: (how = 'done') => resolve(how) }
      effects.played.push(p)
      return { done, stop() { p.stopped = true; resolve('stopped') } }
    },
  }
  return effects
}

/** Let promises and deferred callbacks run. */
export const flush = () => new Promise((r) => setImmediate(r))
