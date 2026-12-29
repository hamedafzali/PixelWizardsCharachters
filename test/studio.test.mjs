/**
 * The studio example, actually booted.
 *
 * `examples/studio.html` is the only place the library is assembled the way a
 * user assembles it, and it is the one file no build step checks — a renamed
 * export or a changed signature breaks it silently and nobody finds out until
 * they open the page. So this loads the real HTML, evaluates its real module
 * script against `dist/`, and drives the transport.
 *
 * What this can and cannot see: jsdom has no animation engine and no layout, so
 * nothing here says the studio *looks* right. It says the studio *runs* — every
 * element it reaches for exists, every library function it calls is still
 * exported with that name, and the two scrub mechanisms are reached through the
 * rig rather than reimplemented in the page. That is the part that rots.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'

const root = new URL('../', import.meta.url)
const htmlPath = fileURLToPath(new URL('examples/studio.html', root))
const distURL = pathToFileURL(fileURLToPath(new URL('dist/index.js', root))).href

/**
 * Stands in for `dist/three`: it records what the page sends the 3D view, which
 * is what the tests are about. The real module is booted separately below.
 */
const threeStub = `data:text/javascript,${encodeURIComponent(`
export class ThreeActor {
  constructor(spec, opts) {
    this.opts = opts
    this.slug = spec.slug
    this.frame = { character: spec.slug, emotion: 'neutral', intensity: 0.7, gaze: { x: 0, y: 0 }, browRaise: 0 }
    this.calls = [['character', spec.slug]]
    this.backend = 'webgl'
    const scene = { rotation: { y: 0 } }
    const model = {
      reduced: false, object: { parent: scene }, finish() {}, tick() {},
      setReducedMotion: (on) => { model.reduced = on; this.calls.push(['reduced', on]) },
    }
    this.actor = model
    window.threeStub = this
  }
  mount() { return this }
  apply(f) { Object.assign(this.frame, f); this.calls.push(['apply', f]) }
  get goal() { return this.frame }
  setPoseSource(source) { this.source = source }
  refreshPose() {}
  pause() { this.calls.push(['pause']) }
  resume() { this.calls.push(['resume']) }
  /** Run the performance layer's clock, as a renderer would. */
  tick(dt) {
    this.source?.tick(dt, {
      spec: { slug: this.slug }, has: () => true, reduced: false, blink: true,
      frame: { ...this.frame, locomotion: 'idle', gesture: null, viseme: 'rest' },
    })
  }
  playGesture(g) { this.calls.push(['gesture', g]) }
  speak(t) { this.calls.push(['speak', t]) }
  setCharacter(spec) { this.slug = spec.slug; this.calls.push(['character', spec.slug]) }
  destroy() { this.calls.push(['destroy']) }
}
`)}`

/**
 * Boot the studio in jsdom and hand back its document.
 *
 * The page's own `<script type="module">` is extracted and imported as a data
 * URL, with only its import specifier rewritten — the code that runs is byte
 * for byte the code that ships in the example.
 */
async function bootStudio({ three = threeStub, search = '' } = {}) {
  const html = await readFile(htmlPath, 'utf8')
  const m = /<script type="module">([\s\S]*?)<\/script>/.exec(html)
  assert.ok(m, 'no module script in studio.html — the extraction below is measuring nothing')
  const src = m[1]
  assert.match(src, /from '\.\.\/dist\/index\.js'/, 'the studio no longer imports from ../dist')

  assert.match(src, /import\('\.\.\/dist\/three\/index\.js'\)/, 'the studio no longer loads ../dist/three')

  const dom = new JSDOM(html.replace(m[0], ''),
    { pretendToBeVisual: false, url: `http://localhost/examples/studio.html${search}` })
  const { window } = dom
  let now = 0
  let queue = []
  // Cancels one frame by id, as a browser does: the page runs more than one loop.
  let frameId = 0
  window.requestAnimationFrame = (cb) => { queue.push({ id: ++frameId, cb }); return frameId }
  window.cancelAnimationFrame = (id) => { queue = queue.filter((f) => f.id !== id) }
  window.matchMedia = (q) => ({
    media: q, matches: false, onchange: null,
    addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })

  const prev = {}
  const install = (k, v) => { prev[k] = globalThis[k]; globalThis[k] = v }
  install('window', window)
  install('document', window.document)
  install('requestAnimationFrame', window.requestAnimationFrame)
  install('cancelAnimationFrame', window.cancelAnimationFrame)
  install('performance', { now: () => now })
  install('addEventListener', window.addEventListener.bind(window))

  const advance = (ms) => {
    let left = ms
    while (left > 0) {
      const d = Math.min(16, left)
      now += d; left -= d
      const due = queue; queue = []
      for (const f of due) f.cb(now)
    }
  }

  const code = src
    .replace(/'\.\.\/dist\/index\.js'/, JSON.stringify(distURL))
    .replace(/'\.\.\/dist\/three\/index\.js'/, JSON.stringify(three))
  try {
    await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
    await window.studio.ready
  } catch (err) {
    // The whole point of this file: say which line of the example broke.
    throw new Error(`the studio script threw while loading: ${err.message}`, { cause: err })
  }

  // Teardown, in this order, for two separate reasons.
  //
  // `rig.destroy()` first: the blink loop reschedules itself with a bare
  // `setTimeout`, which in a browser is `window.setTimeout` but here is Node's
  // own — `window.close()` does not cancel it, so it would reschedule forever
  // and the test process would never exit.
  //
  // Globals last, and only after the timers are gone: restoring
  // `globalThis.window` to undefined while a rig callback is still pending
  // means that callback throws with no test attached to it.
  const restore = () => {
    window.studio?.stop()
    window.close()
    for (const k of Object.keys(prev)) globalThis[k] = prev[k]
  }
  return { window, document: window.document, advance, restore }
}

// Each boot re-imports the same data URL, which the module cache would hand
// back already-evaluated. Cheap fix: the studio is booted once and the tests
// read the same page, in order, the way a person would use it.
const studio = await bootStudio()
const $ = (id) => studio.document.getElementById(id)

test.after(() => studio.restore())

test('the studio boots: a rig is mounted and the library picker rendered the whole roster', async () => {
  const { CHARACTER_SLUGS } = await import('../dist/index.js')
  assert.ok($('host').querySelector('svg'), 'no rig mounted into #host')
  const items = $('picker').querySelectorAll('[data-slug]')
  assert.equal(items.length, CHARACTER_SLUGS.length,
    'the studio picker is not the library roster')
  assert.equal($('picker').querySelectorAll('.is-selected').length, 1)
})

test('every gesture in the library has a button and a clip, none hand-listed', async () => {
  const { GESTURE_NAMES } = await import('../dist/index.js')
  const buttons = [...$('actions').querySelectorAll('button')].map((b) => b.dataset.g)
  assert.deepEqual(buttons, [...GESTURE_NAMES],
    'the studio action buttons have drifted from GESTURE_NAMES')
  const clips = [...$('clip').options].map((o) => o.value)
  for (const g of GESTURE_NAMES) assert.ok(clips.includes(`g:${g}`), `${g} has no clip`)
  assert.ok(clips.some((v) => v.startsWith('loco:')), 'no gait cycle to scrub')
})

test('the studio offers every locomotion, as a button and every gait as a cycle', async () => {
  const { LOCOMOTIONS } = await import('../dist/index.js')
  assert.deepEqual([...$('loco').children].map((b) => b.dataset.v), [...LOCOMOTIONS])
  const clips = [...$('clip').options].map((o) => o.value)
  for (const l of LOCOMOTIONS.filter((l) => l !== 'idle')) {
    assert.ok(clips.includes(`loco:${l}`), `${l} has no cycle to scrub`)
  }
})

test('clicking a gesture describes that gesture, not the one selected before it', () => {
  const click = (g) => $('actions').querySelector(`[data-g="${g}"]`)
    .dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  for (const g of ['tilt', 'sneeze']) {
    click(g)
    assert.equal($('clip').value, `g:${g}`)
    assert.ok([...$('phases').children].some((s) => s.textContent === g),
      `the ribbon reads "${$('phases').textContent}" after clicking ${g}`)
  }
  // Those one-shots must not still be playing under the tests that follow.
  studio.advance(3000)
})

test('stroking the character pets it, and the chosen emotion comes back afterwards', () => {
  const host = $('host')
  // jsdom has no layout: give the drawing its 200×200 art space as a box.
  const proto = studio.window.Element.prototype
  const real = proto.getBoundingClientRect
  proto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 })
  try {
    for (let i = 0; i < 30; i++) {
      host.dispatchEvent(new studio.window.MouseEvent('pointermove',
        { bubbles: true, clientX: i % 2 ? 90 : 110, clientY: 75 }))
      studio.advance(16)
    }
    assert.match($('petHint').textContent, /Petting the head/)
    assert.match($('json').textContent, /"love"/)
    assert.equal(studio.window.studio.frame.emotion, 'neutral', 'petting wrote into the studio frame')
    host.dispatchEvent(new studio.window.MouseEvent('pointerleave'))
    studio.advance(4000)
    assert.match($('petHint').textContent, /Stroke the 2D character.*2D only/)
    assert.match($('json').textContent, /"neutral"/)
  } finally {
    proto.getBoundingClientRect = real
  }
})

test('a gesture that is refused mid-flight is shown as refused, not as an ordinary button', async () => {
  // The studio's job is to make the rig legible, and "not from here" is one of
  // the things the rig says. Which gestures those are is read from the library
  // rather than listed here, and the state is restored afterwards.
  const { GESTURES, GESTURE_NAMES } = await import('../dist/index.js')
  const grounded = GESTURE_NAMES.filter((g) => GESTURES[g].during && !GESTURES[g].during.includes('fly'))
  assert.ok(grounded.length > 0, 'no gesture declares a locomotion it needs — this test measures nothing')

  const fly = [...$('loco').children].find((b) => b.dataset.v === 'fly')
  fly.dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  // Locomotion arrives on a delay, and the studio waits for the rig to be in it
  // before re-asking how anything routes. Asking before the clock moves would
  // read the state being left.
  studio.advance(200)
  const titles = new Map([...$('actions').querySelectorAll('button')].map((b) => [b.dataset.g, b.title]))
  const classes = new Map([...$('actions').querySelectorAll('button')].map((b) => [b.dataset.g, b.className]))
  for (const g of grounded) {
    assert.match(titles.get(g), /not possible/, `${g} is refused while flying but the studio shows it as playable`)
    // Three routings, three looks. This started as three opacities — 1, 0.8,
    // 0.45 — and in a browser the first two were indistinguishable, which is a
    // thing no test in this file can see. What is checkable is that the studio
    // still marks the distinction at all, so the styling has something to hang
    // off; whether it reads is a question for a person with the page open.
    assert.equal(classes.get(g), 'no', `${g} is refused but carries no marker class`)
  }
  const ok = GESTURE_NAMES.filter((g) => !grounded.includes(g))
  for (const g of ok) assert.doesNotMatch(titles.get(g), /not possible/, `${g} was marked refused but is not`)

  ;[...$('loco').children].find((b) => b.dataset.v === 'idle')
    .dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  studio.advance(200)
})

test('scrubbing a gesture clip pauses the shipped keyframes at the slider position', () => {
  $('clip').value = [...$('clip').options].map((o) => o.value).find((v) => v.startsWith('g:'))
  $('clip').dispatchEvent(new studio.window.Event('change'))
  $('scrubOn').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))

  $('scrub').value = '0.4'
  $('scrub').dispatchEvent(new studio.window.Event('input'))

  const svg = $('host').querySelector('svg')
  const held = [...svg.querySelectorAll('[class^="lyr-"], .rig-body, .rig-root')]
    .filter((el) => el.style.animationPlayState === 'paused')
  assert.ok(held.length > 0, 'nothing is paused — the scrub is not reaching the rig')
  assert.ok(held.every((el) => parseFloat(el.style.animationDelay) <= 0),
    'a paused layer without a negative delay is stuck at frame 0, not scrubbed')
  assert.match($('scrubV').textContent, /\d+\/\d+/, 'no frame readout')
})

test('the frame steppers move by exactly one frame of the clip', () => {
  const read = () => Number(/(\d+)\//.exec($('scrubV').textContent)[1])
  const before = read()
  $('next').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  assert.equal(read(), before + 1, '▶︎ did not advance one frame')
  $('prev').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  assert.equal(read(), before, '◀︎ did not go back one frame')
})

test('leaving scrub mode releases the hold instead of leaving the rig frozen', () => {
  $('scrubOn').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  const svg = $('host').querySelector('svg')
  const stuck = [...svg.querySelectorAll('*')].filter((el) => el.style.animationPlayState === 'paused')
  assert.deepEqual(stuck.map((el) => el.getAttribute('class')), [],
    'the rig is still paused after leaving scrub mode')
  assert.equal($('scrub').disabled, true, 'the slider stayed live outside scrub mode')
})

test('scrubbing a gait cycle puts the character into that gait first', () => {
  const gait = [...$('clip').options].map((o) => o.value).find((v) => v.startsWith('loco:'))
  $('clip').value = gait
  $('clip').dispatchEvent(new studio.window.Event('change'))
  $('scrubOn').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  $('scrub').value = '0.5'
  $('scrub').dispatchEvent(new studio.window.Event('input'))

  studio.advance(200)
  const name = gait.slice('loco:'.length)
  // Pinning a phase on an idle rig would freeze a pose the character never
  // adopts, so the studio switches the frame as well as the pin.
  assert.match($('json').textContent, new RegExp(name),
    `the frame was not switched into ${name} before pinning`)
  assert.ok([...$('loco').children].some((b) => b.dataset.v === name && b.classList.contains('on')),
    'the locomotion buttons disagree with the frame the studio is showing')

  // And the pin has to bite: two positions on the track must be two poses, or
  // the slider is moving a number and nothing else. (Held across a tick, too —
  // an unpinned cycle would have advanced.)
  const pose = () => [...$('host').querySelectorAll('[class^="lyr-"]')].map((el) => el.style.transform).join('|')
  const at = (v) => { $('scrub').value = v; $('scrub').dispatchEvent(new studio.window.Event('input')); return pose() }
  const a = at('0'), b = at('0.5')
  assert.notEqual(a, b, 'both ends of the gait track produce the same pose — nothing is pinned')

  // Held across ticks — but not frozen solid. The studio leaves idle
  // micro-motion running, which composes onto the same layers and keeps
  // breathing at a fraction of a degree while the gait stands still. So the
  // check is on magnitude: the gait channels swing degrees, micro does not.
  const nums = (s) => [...s.matchAll(/-?\d+\.?\d*/g)].map(Number)
  const spread = (x, y) => Math.max(...nums(x).map((n, i) => Math.abs(n - nums(y)[i])))
  assert.ok(spread(a, b) > 2, `the two ends of the track differ by only ${spread(a, b)} — that is micro-motion, not a gait`)
  studio.advance(200)
  assert.ok(spread(pose(), b) < 0.5,
    `the pinned phase drifted by ${spread(pose(), b)} while the studio ticked`)

  $('scrubOn').dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
})

test('changing character re-asks the rig how each gesture routes rather than reusing the old answer', () => {
  // Routing is per-character (a character with no arm falls back to the whole
  // body), so a cached button list would show one character's routing on
  // another's. Same class of bug as a picker with a hardcoded roster.
  const before = [...$('actions').querySelectorAll('button')].map((b) => b.title).join('|')
  const items = [...$('picker').querySelectorAll('[data-slug]')]
  const other = items.find((el) => !el.classList.contains('is-selected'))
  let changed = false
  for (const el of items) {
    el.dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
    if ([...$('actions').querySelectorAll('button')].map((b) => b.title).join('|') !== before) changed = true
  }
  assert.ok(other, 'only one character in the picker')
  assert.ok(changed, 'no character in the roster routes its gestures differently — is buildActions running at all?')

  // Charkhi has neither arm layer nor head layer (Simorgh, the previous example
  // here, is layer-rig converted as of v1.3.0 and no longer fits), so every
  // limb/head gesture falls back to its whole body. That is the case the
  // marker class exists for.
  studio.document.querySelector('[data-slug="charkhi"]')
    .dispatchEvent(new studio.window.MouseEvent('click', { bubbles: true }))
  const fb = [...$('actions').querySelectorAll('button.fb')].map((b) => b.dataset.g)
  assert.ok(fb.length > 0, 'Charkhi falls back on nothing — either the roster or the marker changed')
})

test('the studio never hides a gesture it cannot fit', () => {
  // jsdom has no layout, so this cannot check overflow — and overflow is exactly
  // what went wrong: nine buttons in one non-wrapping row pushed three of them
  // off the panel, unreachable, while every test passed. Caught by opening the
  // page. What is checkable is the invariant underneath: one button per gesture,
  // all of them in the container, none removed to make room.
  const buttons = $('actions').querySelectorAll('button')
  assert.equal(buttons.length, $('clip').querySelectorAll('option[value^="g:"]').length,
    'the button list and the clip list disagree about how many gestures there are')
})

// ── the two views ───────────────────────────────────────────────────────────

const fire = (el, type, init = {}) =>
  el.dispatchEvent(new studio.window.MouseEvent(type, { bubbles: true, ...init }))
const sent = (kind) => studio.window.threeStub.calls.filter((c) => c[0] === kind).map((c) => c[1])

test('frames, gestures, speech and character changes all reach the 3D view too', () => {
  studio.window.threeStub.calls.length = 0
  fire(studio.document.querySelector('[data-slug="ava"]'), 'click')
  assert.deepEqual(sent('character'), ['ava'])
  assert.equal(studio.window.location.search, '?c=ava')

  $('yaw').value = '0.5'
  $('yaw').dispatchEvent(new studio.window.Event('input'))
  assert.equal(sent('apply').at(-1).yaw, 0.5)

  fire($('actions').querySelector('[data-g="jump"]'), 'click')
  // The performance layer steps out of the way first, on the renderer's clock.
  studio.window.threeStub.tick(0.2)
  assert.deepEqual(sent('gesture'), ['jump'])

  $('say').value = 'mama'
  fire($('sayBtn'), 'click')
  assert.deepEqual(sent('speak'), ['mama'])

  fire([...$('loco').children].find((b) => b.dataset.v === 'walk'), 'click')
  assert.equal(sent('apply').at(-1).locomotion, 'walk')
})

test('frame-by-frame stands the 3D view still and says so, then hands the gait back', () => {
  $('clip').value = 'loco:walk'
  $('clip').dispatchEvent(new studio.window.Event('change'))
  studio.window.threeStub.calls.length = 0
  fire($('scrubOn'), 'click')
  assert.equal($('note3d').hidden, false)
  assert.deepEqual(sent('reduced'), [true])
  assert.ok(sent('apply').length > 0 && sent('apply').every((f) => f.locomotion === 'idle'),
    'the 3D view was left walking while the 2D one is held')

  fire($('scrubOn'), 'click')
  assert.equal($('note3d').hidden, true)
  assert.deepEqual(sent('reduced'), [true, false])
  assert.equal(sent('apply').at(-1).locomotion, 'walk')
  fire([...$('loco').children].find((b) => b.dataset.v === 'idle'), 'click')
})

test('dragging the 3D view orbits without moving the eyes; hovering it does', () => {
  const view = $('host3d')
  const scene = studio.window.threeStub.actor.object.parent
  const proto = studio.window.Element.prototype
  const real = proto.getBoundingClientRect
  proto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 })
  try {
    const gaze = () => studio.window.studio.frame.gaze.x
    fire(view, 'pointermove', { clientX: 150, clientY: 80 })
    assert.equal(gaze(), 0.5)
    fire(view, 'pointerdown', { clientX: 150, buttons: 1 })
    fire(view, 'pointermove', { clientX: 190, clientY: 80, buttons: 1 })
    fire(view, 'pointerup', { clientX: 190 })
    assert.equal(gaze(), 0.5, 'orbiting changed the gaze')
    assert.ok(Math.abs(scene.rotation.y - 0.4) < 1e-9)
    fire($('resetView'), 'click')
    assert.equal(scene.rotation.y, 0)
  } finally {
    proto.getBoundingClientRect = real
  }
})

const stateButton = (name) => $('states').querySelector(`[data-s="${name}"]`)
const pressed = () => [...$('states').children].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.s)

test('a state button drives both views and shows which one is on', () => {
  studio.window.threeStub.calls.length = 0
  fire(stateButton('thinking'), 'click')
  assert.deepEqual(pressed(), ['thinking'])
  assert.match($('perfStatus').textContent, /State: thinking/)
  const face = studio.window.threeStub.frame
  assert.notEqual(face.emotion, 'neutral', 'the 3D view did not get the state face')
  assert.equal(studio.window.studio.rig.goal.emotion, face.emotion, 'the two views show different faces')
  assert.equal(studio.window.studio.frame.emotion, 'neutral', 'the state wrote into the studio frame')

  // A control that sends the whole frame must not wipe the state's face.
  $('yaw').value = '0.2'
  $('yaw').dispatchEvent(new studio.window.Event('input'))
  assert.equal(studio.window.studio.rig.goal.emotion, face.emotion)
  assert.equal(sent('apply').at(-1).yaw, 0.2)
  assert.equal(sent('apply').at(-1).emotion, undefined)
})

test('choosing a face by hand ends the state', () => {
  $('emotion').value = 'happy'
  $('emotion').dispatchEvent(new studio.window.Event('change'))
  assert.deepEqual(pressed(), ['idle'])
  assert.equal(studio.window.studio.rig.goal.emotion, 'happy')
  assert.equal(studio.window.threeStub.frame.emotion, 'happy')
  $('emotion').value = 'neutral'
  $('emotion').dispatchEvent(new studio.window.Event('change'))
})

test('reactions report how they ended, and pause holds both views', () => {
  studio.window.threeStub.calls.length = 0
  const react = (label) => fire([...$('reactions').children].find((b) => b.textContent === label), 'click')
  react('Correct: big')
  assert.match($('perfStatus').textContent, /Correct: big": playing/)
  react('Try again')
  react('Correct: big')
  assert.match($('perfStatus').textContent, /Correct: big": /)

  fire($('pause'), 'click')
  assert.match($('pause').textContent, /Resume/)
  assert.match($('perfStatus').textContent, /Paused/)
  assert.ok(studio.window.threeStub.calls.some((c) => c[0] === 'pause'))
  fire($('pause'), 'click')
  assert.match($('pause').textContent, /Pause/)
  assert.ok(studio.window.threeStub.calls.some((c) => c[0] === 'resume'))
})

test('frame-by-frame switches the performance off and back on', () => {
  fire(stateButton('waiting'), 'click')
  fire($('scrubOn'), 'click')
  assert.deepEqual(pressed(), ['idle'])
  assert.match($('perfStatus').textContent, /performance is off/)
  assert.equal(studio.window.threeStub.source, null)
  fire($('scrubOn'), 'click')
  assert.ok(studio.window.threeStub.source, 'the performance layer did not come back')
})

test('stop() takes the 3D renderer down with the rest', () => {
  const stub = studio.window.threeStub
  studio.window.studio.stop()
  assert.deepEqual(stub.calls.at(-1), ['destroy'])
})

test('with no WebGL the real module falls back to SVG, and the view says so', async () => {
  const real = pathToFileURL(fileURLToPath(new URL('dist/three/index.js', root))).href
  const page = await bootStudio({ three: real, search: '?c=charkhi' })
  try {
    const at = (id) => page.document.getElementById(id)
    assert.ok(at('host').querySelector('svg'), 'no 2D rig')
    assert.ok(at('host3d').querySelector('svg'), 'no fallback rig in the 3D view')
    assert.match(at('label3d').textContent, /SVG \(no WebGL\)/)
    assert.equal(at('resetView').hidden, true)
    assert.equal(at('picker').querySelector('.is-selected').dataset.slug, 'charkhi')
  } finally {
    page.restore()
  }
})

test('if three cannot be loaded, the 2D studio boots and the 3D view explains', async () => {
  const warn = console.warn
  console.warn = () => {}
  const page = await bootStudio({ three: 'data:text/javascript,throw new Error("no three")' })
  try {
    const at = (id) => page.document.getElementById(id)
    assert.ok(at('host').querySelector('svg'), 'the 2D studio did not boot')
    assert.match(at('msg3d').textContent, /3D is unavailable/)
    assert.equal(at('msg3d').hidden, false)
  } finally {
    page.restore()
    console.warn = warn
  }
})

test('?reduced=1 and ?seed reach the page', async () => {
  // A different specifier, or the module cache hands back the page already run.
  const page = await bootStudio({ three: `${threeStub}%3B`, search: '?reduced=1' })
  try {
    const at = (id) => page.document.getElementById(id)
    assert.equal(at('reduced').checked, true)
    assert.equal(page.window.threeStub.opts.reducedMotion, true)
    assert.match(at('perfStatus').textContent, /Reduced motion/)
    assert.equal(at('seed').value, '1')
  } finally {
    page.restore()
  }
})
