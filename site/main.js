import {
  ActorRig, CHARACTERS, CHARACTER_SLUGS, EMOTION_LABELS, GESTURE_NAMES, STATES, Performer,
  createCharacterPicker, cuesFromWords,
} from '{{name}}'

const $ = (id) => document.getElementById(id)
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props)
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)')

const state = {
  slug: CHARACTER_SLUGS[0],
  emotion: 'happy',
  mood: 'idle',
  view: '2d',
  paused: false,
  still: false,
}
const spec = () => CHARACTERS[state.slug]

/** The renderers on screen: { actor, show, host }. */
const stages = { '2d': null, '3d': null }
const each = (fn) => Object.values(stages).forEach((s) => s && fn(s))

const status = (text) => { $('status').textContent = text }
const live = (code) => { $('live').textContent = code }

function label() {
  const doing = state.mood === 'idle' ? EMOTION_LABELS[state.emotion].toLowerCase() : state.mood
  for (const id of ['host2d', 'host3d']) $(id).setAttribute('aria-label', `${spec().name}, ${doing}`)
}

/** The side, in pixels, of a character in its figure. */
// Bounded by the window's height too, so the stage and its buttons fit on screen.
const side = (host) => Math.round(Math.max(140, Math.min(420, host.parentElement.clientWidth - 16, innerHeight - 400 < 220 ? 220 : innerHeight - 400)))

function build(kind) {
  const host = $('host' + kind)
  const ThreeActor = window.PageThree
  const size = side(host)
  const reducedMotion = state.still ? true : 'auto'
  const actor = kind === '2d'
    ? new ActorRig(spec(), { size, reducedMotion })
    : new ThreeActor(spec(), {
      size,
      reducedMotion,
      onFallback: () => {
        $('cap3d').textContent = 'No WebGL here: showing SVG'
        status('3D is not available in this browser, so the SVG character is shown in its place.')
      },
    })
  actor.apply({ emotion: state.emotion, intensity: 1 })
  actor.mount(host)
  const show = new Performer(actor, { seed: 7 })
  if (state.mood !== 'idle') show.setState(state.mood)
  if (state.paused) show.pause()
  stages[kind] = { actor, show, host, size }
}

function destroy(kind) {
  const s = stages[kind]
  if (!s) return
  s.show.destroy()
  s.actor.destroy()
  s.host.replaceChildren()
  stages[kind] = null
}

let loading3d
/** The 3D bundle carries three.js, so it is loaded only when 3D is shown. */
function load3d() {
  loading3d ??= new Promise((resolve, reject) => {
    const script = el('script', { src: 'three-actor.js' })
    script.onload = resolve
    script.onerror = () => { loading3d = null; reject(new Error('three-actor.js did not load')) }
    document.body.append(script)
  })
  return loading3d
}

async function sync() {
  const want = { '2d': state.view !== '3d', '3d': state.view !== '2d' }
  $('stage').dataset.view = state.view
  for (const b of document.querySelectorAll('[data-view]')) {
    if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset.view === state.view))
  }
  for (const kind of ['2d', '3d']) if (!want[kind]) destroy(kind)
  if (want['2d'] && !stages['2d']) build('2d')
  if (want['3d'] && !stages['3d']) {
    try {
      await load3d()
      if (state.view !== '2d' && !stages['3d']) build('3d')
    } catch {
      status('The 3D view could not be loaded.')
    }
  }
  label()
}

const rebuild = () => { destroy('2d'); destroy('3d'); return sync() }

function chips(host, items, onClick, pressed) {
  for (const [value, text] of items) {
    const b = el('button', { type: 'button', textContent: text })
    b.dataset.value = value
    if (pressed) b.setAttribute('aria-pressed', String(value === pressed))
    b.addEventListener('click', () => onClick(value, b))
    host.append(b)
  }
}
const press = (host, value) => {
  for (const b of host.children) b.setAttribute('aria-pressed', String(b.dataset.value === value))
}

function setMood(mood) {
  state.mood = mood
  press($('states'), mood)
  each((s) => s.show.setState(mood))
  label()
}

function setEmotion(emotion) {
  // A state owns the face while it loops, so leave it first.
  if (state.mood !== 'idle') setMood('idle')
  state.emotion = emotion
  press($('emotions'), emotion)
  each((s) => { s.show.wake(); s.actor.apply({ emotion, intensity: 1 }) })
  label()
  status(`${spec().name} is ${EMOTION_LABELS[emotion].toLowerCase()}.`)
  live(`rig.apply({ emotion: '${emotion}', intensity: 1 })`)
}

function gesture(g) {
  if (state.paused) return status('Paused. Press Resume to see it.')
  if (state.still || prefersStill.matches) status('Motion is reduced, so gestures do not play.')
  else status(`${spec().name}: ${g}.`)
  each((s) => s.show.playGesture(g))
  live(`rig.playGesture('${g}')`)
}

function react(name, size) {
  const opts = size ? { size } : {}
  const who = spec().name
  const [first] = Object.values(stages).filter(Boolean)
  each((s) => s.show.react(name, s === first
    ? { ...opts, onEnd: (how) => how === 'done' && status(`${who} finished reacting.`) }
    : opts))
  status(state.paused ? 'Paused. Press Resume to see it.' : `${who} reacts.`)
  live(`show.react('${name}'${size ? `, { size: '${size}' }` : ''})`)
}

// --- speech ---------------------------------------------------------------

let speaking = []
let wordTimer = 0
function hush() {
  speaking.forEach((h) => h.stop())
  speaking = []
  cancelAnimationFrame(wordTimer)
  $('karaoke').replaceChildren()
}

function speak() {
  hush()
  const text = $('line').value.trim()
  if (!text) return status('Type something first.')
  each((s) => { const h = s.actor.speak(text); if (h) speaking.push(h) })
  // The words are shown: nothing is heard, and not everyone would hear it.
  status(`${spec().name} mouths: “${text}” (no sound is played)`)
  speaking[0]?.done.then((how) => how === 'done' && status('Finished speaking.'))
  live(`rig.speak(${JSON.stringify(text)})`)
}

const WORDS = [
  { word: 'The', start: 0, end: 0.25 }, { word: 'little', start: 0.3, end: 0.7 },
  { word: 'fox', start: 0.75, end: 1.2 }, { word: 'found', start: 1.45, end: 1.9 },
  { word: 'a', start: 1.95, end: 2.05 }, { word: 'blue', start: 2.1, end: 2.5 },
  { word: 'balloon.', start: 2.55, end: 3.25 },
]

function timed() {
  hush()
  const cues = cuesFromWords(WORDS)
  const spans = WORDS.map((w) => el('span', { textContent: w.word }))
  $('karaoke').append(...spans.flatMap((span) => [span, ' ']))
  each((s) => { const h = s.actor.speak(cues, { duration: 3.3 }); if (h) speaking.push(h) })
  let elapsed = 0
  let last = performance.now()
  const follow = (now) => {
    if (!state.paused) elapsed += (now - last) / 1000
    last = now
    spans.forEach((span, i) => span.classList.toggle('now', elapsed >= WORDS[i].start && elapsed < WORDS[i].end))
    if (elapsed < 3.4) wordTimer = requestAnimationFrame(follow)
  }
  wordTimer = requestAnimationFrame(follow)
  status('Playing timed words. No sound is played.')
  live('rig.speak(cuesFromWords(words), { duration: 3.3 })')
}

// --- controls -------------------------------------------------------------

createCharacterPicker($('picker'), {
  value: state.slug,
  size: 64,
  label: 'Character',
  onSelect: (slug) => {
    if (slug === state.slug) return
    hush()
    state.slug = slug
    each((s) => s.actor.setCharacter(CHARACTERS[slug]))
    // A new performer, for the new character's own manner.
    each((s) => {
      s.show.destroy()
      s.show = new Performer(s.actor, { seed: 7 })
      if (state.mood !== 'idle') s.show.setState(state.mood)
      if (state.paused) s.show.pause()
    })
    label()
    status(`${spec().name} is here.`)
    live(`rig.apply({ character: '${slug}' })`)
  },
})
$('count').textContent = `${CHARACTER_SLUGS.length} in the box`

chips($('states'), ['idle', ...Object.keys(STATES)].map((s) => [s, cap(s)]), (mood) => {
  setMood(mood)
  status(mood === 'idle' ? `${spec().name} is idle.` : `${spec().name} is ${mood}.`)
  live(`show.setState('${mood}')`)
}, state.mood)
chips($('reactions'), [['small', 'Right: small'], ['medium', 'Right!'], ['big', 'Right: big'], ['try', 'Try again']],
  (v) => (v === 'try' ? react('tryAgain') : react('correct', v)))
chips($('emotions'), Object.keys(EMOTION_LABELS).map((e) => [e, EMOTION_LABELS[e]]), setEmotion, state.emotion)
chips($('gestures'), GESTURE_NAMES.map((g) => [g, cap(g)]), gesture)
const MOMENTS = { correct: () => react('correct', 'medium'), try: () => react('tryAgain'), speak }
for (const b of document.querySelectorAll('[data-moment]')) b.addEventListener('click', MOMENTS[b.dataset.moment])
$('speak').addEventListener('click', speak)
$('stop').addEventListener('click', () => { hush(); status('Stopped.') })
$('timed').addEventListener('click', timed)

for (const b of document.querySelectorAll('.view button')) {
  b.addEventListener('click', () => { state.view = b.dataset.view; hush(); sync() })
}

$('pause').addEventListener('click', () => {
  state.paused = !state.paused
  $('pause').setAttribute('aria-pressed', String(state.paused))
  $('pause').textContent = state.paused ? 'Resume' : 'Pause'
  document.documentElement.classList.toggle('paused', state.paused)
  each((s) => (state.paused ? s.show.pause() : s.show.resume()))
})
$('still').addEventListener('click', () => {
  state.still = !state.still
  $('still').setAttribute('aria-pressed', String(state.still))
  hush()
  rebuild()
  status(state.still ? 'Still: characters hold poses, as they do under reduced motion.' : 'Motion is on.')
})

const dark = matchMedia('(prefers-color-scheme: dark)')
let theme = dark.matches ? 'dark' : 'light'
function paint() {
  document.documentElement.dataset.theme = theme
  $('theme').setAttribute('aria-pressed', String(theme === 'dark'))
}
$('theme').addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; paint() })
dark.addEventListener('change', () => { theme = dark.matches ? 'dark' : 'light'; paint() })
paint()

// --- tabs and copying ------------------------------------------------------

const tabs = [...document.querySelectorAll('[role="tab"]')]
function choose(tab) {
  for (const t of tabs) {
    const on = t === tab
    t.setAttribute('aria-selected', String(on))
    t.tabIndex = on ? 0 : -1
    $(t.getAttribute('aria-controls')).hidden = !on
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => choose(t))
  t.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = tabs[(to + tabs.length) % tabs.length]
    choose(next)
    next.focus()
  })
})

for (const b of document.querySelectorAll('.copy')) {
  b.addEventListener('click', async () => {
    const source = $(b.dataset.copy)
    try {
      await navigator.clipboard.writeText(source.textContent)
      b.textContent = 'Copied'
    } catch {
      getSelection().selectAllChildren(source)
      b.textContent = 'Selected'
    }
    setTimeout(() => { b.textContent = 'Copy' }, 1600)
  })
}

let resizing
addEventListener('resize', () => {
  clearTimeout(resizing)
  resizing = setTimeout(() => {
    if (Object.values(stages).some((s) => s && Math.abs(side(s.host) - s.size) > 24)) { hush(); rebuild() }
  }, 200)
})

live(`const rig = new ActorRig(CHARACTERS.${state.slug})\n  .mount(element)\nrig.apply({ emotion: '${state.emotion}' })`)
// A hello, so the first thing seen is a character doing something. The library
// itself holds it back under reduced motion.
sync().then(() => setTimeout(() => stages['2d']?.show.playGesture('wave'), 600))
