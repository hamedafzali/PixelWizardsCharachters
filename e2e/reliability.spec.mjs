import { test, expect } from '@playwright/test'

/** Reliability defects only a real engine shows (B2, B3, B5, B6, B7, B12). */

const PATH = '/e2e/reliability.html'
const HTML = `<!doctype html><meta charset="utf-8"><title>reliability</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>
<script>
  window.violations = []
  document.addEventListener('securitypolicyviolation', (e) => window.violations.push(e.violatedDirective))
</script>
<body><script type="module">
  import * as pw from '../dist/index.js'
  import * as three from '../dist/three/index.js'
  window.pw = pw
  window.three = three
</script>`

async function open(page, headers = {}) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route(`**${PATH}`, (route) => route.fulfill({ contentType: 'text/html', headers, body: HTML }))
  await page.goto(PATH)
  await page.waitForFunction(() => window.pw && window.three)
  return errors
}

test('every gesture reports done and clears its animation', async ({ page }) => {
  const errors = await open(page)
  const results = await page.evaluate(() => {
    const { ActorRig, CHARACTERS, GESTURE_NAMES } = window.pw
    return Promise.all(GESTURE_NAMES.map((g) => new Promise((resolve) => {
      const host = document.createElement('div')
      document.body.append(host)
      const rig = new ActorRig(CHARACTERS.roozi, { size: 80 }).mount(host)
      rig.playGesture(g, {
        onEnd: (how) => resolve({
          g, how, left: [...host.querySelectorAll('g')].filter((e) => e.style.animationName.startsWith('caG_')).length,
        }),
      })
    })))
  })
  expect(results.length).toBeGreaterThanOrEqual(10)
  expect(results.filter((r) => r.how !== 'done' || r.left)).toEqual([])
  expect(errors).toEqual([])
})

test('a gesture carries on through an emotion and a facing change', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { ActorRig, CHARACTERS } = window.pw
    const host = document.createElement('div')
    document.body.append(host)
    const rig = new ActorRig(CHARACTERS.roozi, { size: 160 }).mount(host)
    const ended = new Promise((resolve) => rig.playGesture('wave', { onEnd: resolve }))
    await new Promise((r) => setTimeout(r, 300))
    const seen = []
    for (const frame of [{ emotion: 'sad' }, { facing: 'left' }]) {
      rig.apply(frame)
      rig.finish()
      const a = host.querySelector('.lyr-nearArm').getAnimations().find((x) => x.animationName?.startsWith('caG_wave'))
      // How far into the gesture: a negative delay counts as time already played.
      seen.push(a ? a.currentTime - a.effect.getTiming().delay : null)
    }
    return { seen, how: await ended }
  })
  for (const at of result.seen) expect(at, 'resumed where it was, not restarted').toBeGreaterThan(250)
  expect(result.how).toBe('done')
})

test('a hidden first copy does not take the second one\'s fills', async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    for (const id of ['a', 'b']) {
      const host = document.createElement('div')
      host.id = id
      document.body.append(host)
      window.pw.createCharacterPicker(host)
    }
    document.getElementById('a').style.display = 'none'
  })
  // Not a comparison of two screenshots: Chrome does not promise the same pixels
  // twice. An untouched page, or a bare gradient circle, can come out 2/255 apart.
  // Ask the engine where each `url(#…)` of the shown copy goes instead.
  const { count, astray } = await page.evaluate(() => {
    let count = 0
    const astray = []
    for (const svg of document.querySelectorAll('#b svg')) {
      for (const el of svg.querySelectorAll('*')) {
        for (const attr of el.attributes) {
          const ids = [...attr.value.matchAll(/url\(["']?#([^"')]+)/g)].map((m) => m[1])
          if (attr.localName === 'href' && attr.value.startsWith('#')) ids.push(attr.value.slice(1))
          for (const id of ids) {
            count++
            // The first element with that id in the document, as the engine picks it.
            const target = document.getElementById(id)
            if (!target || !svg.contains(target)) astray.push(id)
          }
        }
      }
    }
    return { count, astray }
  })
  expect(count, 'the thumbnails do refer to fills').toBeGreaterThan(0)
  expect(astray).toEqual([])
})

test('renders and animates under style-src \'self\'', async ({ page }) => {
  const errors = await open(page, { 'content-security-policy': "style-src 'self'" })
  const result = await page.evaluate(async () => {
    const { ActorRig, CHARACTERS, createCharacterPicker } = window.pw
    const run = async (parent) => {
      const host = document.createElement('div')
      parent.append(host)
      const rig = new ActorRig(CHARACTERS.roozi, { size: 160 }).mount(host)
      const q = (s) => host.querySelector(s)
      const ended = new Promise((resolve) => rig.playGesture('jump', { onEnd: resolve }))
      return {
        lid: getComputedStyle(q('.blinkLid')).transform,
        origin: getComputedStyle(q('.lyr-head')).transformOrigin,
        fill: getComputedStyle(q('svg')).getPropertyValue('--lidfill'),
        running: q('.rig-body').getAnimations().length,
        how: await ended,
      }
    }
    const shadowHost = document.createElement('div')
    document.body.append(shadowHost)
    const light = await run(document.body)
    const shadow = await run(shadowHost.attachShadow({ mode: 'open' }))
    createCharacterPicker(document.body)
    const unstyled = [...document.querySelectorAll('.ca-picker [data-ca-style], .ca-picker [style]')]
      .filter((e) => e.style.length === 0).length
    return { light, shadow, unstyled, violations: window.violations }
  })
  for (const r of [result.light, result.shadow]) {
    expect(r.lid, 'the lids are open, not over the eyes').not.toBe('none')
    expect(r.origin).not.toBe('0px 0px')
    expect(r.fill).not.toBe('')
    expect(r.running).toBeGreaterThan(0)
    expect(r.how).toBe('done')
  }
  expect(result.unstyled).toBe(0)
  // The one probe that finds the policy out.
  expect(result.violations.length).toBeLessThanOrEqual(1)
  expect(errors).toEqual([])
})

/** Whether this engine, here, can create the WebGL2 context three.js needs. */
const hasWebGL2 = (page) => page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
})

/** Mount `n` ThreeActors and record their fallbacks; skips where there is no WebGL. */
async function actors(page, n, options = {}) {
  // With the fallback off, mounting throws where there is no WebGL.
  if (options.fallback === false) test.skip(!(await hasWebGL2(page)), 'no WebGL here')
  await page.evaluate(([n, options]) => {
    const { ThreeActor } = window.three
    window.mountActor = () => {
      const host = document.createElement('div')
      document.body.append(host)
      const item = { host, fallbacks: 0 }
      item.actor = new ThreeActor(window.pw.CHARACTERS.roozi, {
        size: 60, skin: false, onFallback: () => item.fallbacks++, ...options,
      }).mount(host)
      return item
    }
    window.stateOf = ({ host, actor, fallbacks }) => {
      // A canvas waiting for its context back is in the page, but hidden.
      const shown = [...host.querySelectorAll('canvas')].filter((c) => c.style.display !== 'none')
      const canvas = shown[0]
      const gl = canvas && canvas.getContext('webgl2')
      return {
        backend: actor.backend,
        fallbacks,
        drawing: canvas ? !gl.isContextLost() : !!host.querySelector('svg.ca-svg'),
        canvases: shown.length,
      }
    }
    // What `WEBGL_lose_context` stands in for: a GPU reset, or a phone taking
    // the context of a tab in the background and giving it back.
    window.contextOf = async ({ host }) => {
      const canvas = host.querySelector('canvas')
      const gl = canvas.getContext('webgl2')
      const ext = gl.getExtension('WEBGL_lose_context')
      const once = (type) => new Promise((r) => canvas.addEventListener(type, r, { once: true }))
      const wait = () => new Promise((r) => setTimeout(r, 100))
      return {
        canvas, gl,
        async lose() { const e = once('webglcontextlost'); ext.loseContext(); await e; await wait() },
        async restore() { const e = once('webglcontextrestored'); ext.restoreContext(); await e; await wait() },
      }
    }
    window.items = Array.from({ length: n }, window.mountActor)
  }, [n, options])
}

const noWebGL = (page) => page.evaluate(() => window.items[0].actor.backend !== 'webgl')

const settle = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 1000)))

test('3D: destroying actors releases their contexts', async ({ page }) => {
  await open(page)
  await actors(page, 1)
  test.skip(await page.evaluate(() => window.items[0].actor.backend !== 'webgl'), 'no WebGL here')
  await page.evaluate(async () => {
    for (let i = 0; i < 30; i++) {
      const item = window.mountActor()
      await new Promise((r) => requestAnimationFrame(r))
      item.actor.destroy()
      item.host.remove()
    }
  })
  await settle(page)
  expect(await page.evaluate(() => window.stateOf(window.items[0])))
    .toEqual({ backend: 'webgl', fallbacks: 0, drawing: true, canvases: 1 })
})

test('3D: more actors than the browser allows all stay visible', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 30)
  await settle(page)
  const states = await page.evaluate(() => window.items.map(window.stateOf))
  for (const s of states) {
    expect(s.drawing, JSON.stringify(s)).toBe(true)
    expect(s.fallbacks).toBe(s.backend === 'svg' ? 1 : 0)
  }
  // Settled for good: no actor comes back by taking another one's context,
  // not even once some are given up.
  await settle(page)
  expect(await page.evaluate(() => window.items.map(window.stateOf))).toEqual(states)
  const live = states.flatMap((s, i) => (s.backend === 'webgl' ? [i] : []))
  await page.evaluate((live) => live.slice(0, 4).forEach((i) => window.items[i].actor.destroy()), live)
  await settle(page)
  const after = await page.evaluate(() => window.items.map(window.stateOf))
  expect(after.filter((_, i) => !live.slice(0, 4).includes(i)))
    .toEqual(states.filter((_, i) => !live.slice(0, 4).includes(i)))
  expect(errors).toEqual([])
})

test('3D: more actors than the browser allows, with fallback off, are each told once', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 30, { fallback: false })
  await settle(page)
  const count = () => page.evaluate(() => window.items.map((i) => i.fallbacks))
  const told = await count()
  expect(Math.max(...told)).toBeLessThanOrEqual(1)
  await settle(page)
  expect(await count()).toEqual(told)
  expect(errors).toEqual([])
})

// R1: a loss the browser takes back must not outlast it.
for (const fallback of [true, false]) {
  test(`3D: a restored context returns to 3D with the current frame, fallback ${fallback}`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1, { fallback, reducedMotion: true })
    test.skip(await noWebGL(page), 'no WebGL here')
    const host = page.locator('body > div').first()
    await page.evaluate(() => window.items[0].actor.apply({ emotion: 'happy' }))
    await settle(page)
    const before = await host.screenshot()
    const during = await page.evaluate(async () => {
      const item = window.items[0]
      item.actor.apply({ emotion: 'sad' })
      window.ctx = await window.contextOf(item)
      await window.ctx.lose()
      item.actor.apply({ emotion: 'happy' })
      return { ...window.stateOf(item), svg: !!item.host.querySelector('svg.ca-svg') }
    })
    expect(during).toEqual(fallback
      ? { backend: 'svg', fallbacks: 1, drawing: true, canvases: 0, svg: true }
      : { backend: 'webgl', fallbacks: 1, drawing: false, canvases: 1, svg: false })
    const back = await page.evaluate(async () => {
      const item = window.items[0]
      await window.ctx.restore()
      return {
        ...window.stateOf(item), svg: !!item.host.querySelector('svg'),
        emotion: item.actor.goal.emotion, children: item.host.childElementCount,
      }
    })
    expect(back).toEqual({
      backend: 'webgl', fallbacks: 1, drawing: true, canvases: 1, svg: false, emotion: 'happy', children: 1,
    })
    await settle(page)
    expect(before.equals(await host.screenshot()), 'the same picture as before the loss').toBe(true)
    expect(errors).toEqual([])
  })

  test(`3D: destroy during a loss, then a restore, leaves nothing, fallback ${fallback}`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1, { fallback })
    test.skip(await noWebGL(page), 'no WebGL here')
    const result = await page.evaluate(async () => {
      const item = window.items[0]
      item.host.append('the app\'s own')
      const ctx = await window.contextOf(item)
      await ctx.lose()
      item.actor.destroy()
      const destroyed = { backend: item.actor.backend, left: item.host.innerHTML }
      await ctx.restore()
      await new Promise((r) => setTimeout(r, 200))
      return {
        destroyed, backend: item.actor.backend, left: item.host.innerHTML,
        fallbacks: item.fallbacks, released: ctx.gl.isContextLost(),
      }
    })
    const empty = { backend: null, left: expect.any(String) }
    expect(result).toEqual({
      destroyed: empty, ...empty, fallbacks: 1, released: true,
    })
    expect(result.left).not.toMatch(/<(svg|canvas|div)/)
    expect(errors).toEqual([])
  })
}

test('3D: a skinned actor survives repeated losses, and gestures on the stand-in end', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 1, { skin: true })
  test.skip(await noWebGL(page), 'no WebGL here')
  await settle(page)
  const result = await page.evaluate(async () => {
    const item = window.items[0]
    const ctx = await window.contextOf(item)
    await ctx.lose()
    const ends = []
    item.actor.playGesture('wave', { onEnd: (how) => ends.push(how) })
    // Lost again while the model for the first restore is still being dressed.
    await new Promise((resolve) => {
      ctx.canvas.addEventListener('webglcontextrestored', () => { ctx.lose().then(resolve) }, { once: true })
      ctx.restore()
    })
    const between = window.stateOf(item)
    await ctx.restore()
    for (let i = 0; i < 100 && item.actor.backend !== 'webgl'; i++) await new Promise((r) => setTimeout(r, 50))
    item.actor.setCharacter(window.pw.CHARACTERS.ava)
    return {
      between, ends, ...window.stateOf(item), svg: !!item.host.querySelector('svg'),
      model: item.actor.actor.object.name,
    }
  })
  expect(result).toEqual({
    between: { backend: 'svg', fallbacks: 1, drawing: true, canvases: 0 },
    ends: ['interrupted'], backend: 'webgl', fallbacks: 1, drawing: true, canvases: 1, svg: false,
    model: 'actor3d-ava',
  })
  expect(errors).toEqual([])
})

test('3D: a lost context falls back to SVG, keeping the frame', async ({ page }) => {
  await open(page)
  await actors(page, 1)
  test.skip(await page.evaluate(() => window.items[0].actor.backend !== 'webgl'), 'no WebGL here')
  const result = await page.evaluate(async () => {
    const item = window.items[0]
    item.actor.apply({ emotion: 'sad' })
    const ended = new Promise((resolve) => item.actor.playGesture('wave', { onEnd: resolve }))
    item.host.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
    const how = await ended
    return { how, emotion: item.actor.goal.emotion, ...window.stateOf(item) }
  })
  expect(result).toEqual({ how: 'interrupted', emotion: 'sad', backend: 'svg', fallbacks: 1, drawing: true, canvases: 0 })
})

// Speech cut off by a switch ends once the switch is over, so that what the
// app does about it is heard, or may destroy the actor.
for (const direction of ['loss', 'restore']) {
  test(`3D: a line cut off by a context ${direction} ends interrupted, and the next is heard`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1)
    test.skip(await noWebGL(page), 'no WebGL here')
    const result = await page.evaluate(async (direction) => {
      const { actor, host } = window.items[0]
      const ctx = await window.contextOf(window.items[0])
      if (direction === 'restore') await ctx.lose()
      const ends = []
      let next
      actor.speak('سلام بابا مامان دوست', {
        perViseme: 400,
        onEnd: (how) => {
          ends.push([how, actor.backend])
          next = actor.speak('آآآآآآ', { perViseme: 100, onEnd: (w) => ends.push(['next', w]) })
        },
      })
      await (direction === 'loss' ? ctx.lose() : ctx.restore())
      // The next line is on whichever renderer is showing now.
      const mouth = actor.goal.viseme
      await next.done
      return { ends, mouth, host: host.childElementCount }
    }, direction)
    expect(result).toEqual({
      ends: [['interrupted', direction === 'loss' ? 'svg' : 'webgl'], ['next', 'done']],
      mouth: 'aa',
      host: direction === 'loss' ? 2 : 1,
    })
    expect(errors).toEqual([])
  })

  test(`3D: destroy() inside a speech onEnd at a context ${direction} leaves nothing`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1)
    test.skip(await noWebGL(page), 'no WebGL here')
    const result = await page.evaluate(async (direction) => {
      const { actor, host } = window.items[0]
      const ctx = await window.contextOf(window.items[0])
      if (direction === 'restore') await ctx.lose()
      let calls = 0
      // A chain that ignores the reason: it must end with the actor.
      const say = () => actor.speak('سلام', { perViseme: 400, onEnd: () => { calls++; actor.destroy(); say() } })
      say()
      await (direction === 'loss' ? ctx.lose() : ctx.restore())
      return { calls, backend: actor.backend, left: host.querySelectorAll('svg, canvas, div').length }
    }, direction)
    expect(result).toEqual({ calls: 1, backend: null, left: 0 })
    expect(errors).toEqual([])
  })
}

test('3D: onFrame may destroy the actor as it returns to 3D', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 1)
  test.skip(await noWebGL(page), 'no WebGL here')
  const result = await page.evaluate(async () => {
    const host = document.createElement('div')
    document.body.append(host)
    let armed = false
    const actor = new window.three.ThreeActor(window.pw.CHARACTERS.roozi, {
      // Only once the new model is the actor's: the switch is half done there.
      size: 100, onFrame: () => { if (armed && actor.actor) actor.destroy() },
    }).mount(host)
    actor.apply({ emotion: 'sad' })
    const ctx = await window.contextOf({ host })
    await ctx.lose()
    armed = true
    await ctx.restore()
    // The return re-paints the skin, which a busy machine takes its time over.
    for (let i = 0; i < 200 && actor.backend === 'svg'; i++) await new Promise((r) => setTimeout(r, 50))
    await new Promise((r) => setTimeout(r, 300))
    return { backend: actor.backend, left: host.childElementCount }
  })
  expect(result).toEqual({ backend: null, left: 0 })
  expect(errors).toEqual([])
})

test('3D: mounting twice leaves one canvas, destroy leaves none', async ({ page }) => {
  await open(page)
  await actors(page, 1)
  const counts = await page.evaluate(() => {
    const { host, actor } = window.items[0]
    actor.mount(host)
    const twice = host.querySelectorAll('canvas, svg').length
    actor.destroy()
    return [twice, host.childNodes.length]
  })
  expect(counts).toEqual([1, 0])
})

/** The pose as drawn: every transform of whichever renderer is up. */
const posed = () => {
  window.poseOf = ({ host, actor }) => {
    if (actor.backend === 'webgl') {
      const out = []
      actor.actor.object.traverse((n) => out.push(n.rotation.x, n.rotation.y, n.rotation.z, n.position.y))
      return JSON.stringify(out.map((v) => Math.round(v * 1000)))
    }
    return JSON.stringify([...host.querySelectorAll('svg.ca-svg g')].map((g) => getComputedStyle(g).transform))
  }
}

for (const skin of [false, true]) {
  test(`3D: a state loop and a queued reaction survive a lost and a restored context, skin ${skin}`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1, { skin, reducedMotion: false })
    test.skip(await noWebGL(page), 'no WebGL here')
    await settle(page)
    await page.evaluate(posed)
    const result = await page.evaluate(async () => {
      const item = window.items[0]
      const ctx = await window.contextOf(item)
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const moving = async () => { const a = window.poseOf(item); await wait(300); return window.poseOf(item) !== a }
      const show = new window.pw.Performer(item.actor, { seed: 3, idle: false })
      show.setState('thinking')
      const ends = []
      show.react('correct', { size: 'big', onEnd: (how) => ends.push(['correct', how]) })
      show.react('tryAgain', { onEnd: (how) => ends.push(['tryAgain', how]) })
      await ctx.lose()
      const onStandIn = { backend: item.actor.backend, moving: await moving() }
      await ctx.restore()
      for (let i = 0; i < 100 && item.actor.backend !== 'webgl'; i++) await wait(50)
      const restored = { backend: item.actor.backend, moving: await moving() }
      for (let i = 0; i < 100 && ends.length < 2; i++) await wait(100)
      // the loop is still running on the new model
      const after = { state: show.state, moving: await moving() }
      show.destroy()
      return { onStandIn, restored, after, ends }
    })
    expect(result).toEqual({
      onStandIn: { backend: 'svg', moving: true },
      restored: { backend: 'webgl', moving: true },
      after: { state: 'thinking', moving: true },
      ends: [['correct', 'done'], ['tryAgain', 'done']],
    })
    expect(errors).toEqual([])
  })

  test(`3D: a paused character stays paused through a lost and a restored context, skin ${skin}`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1, { skin, reducedMotion: false })
    test.skip(await noWebGL(page), 'no WebGL here')
    await settle(page)
    await page.evaluate(posed)
    const result = await page.evaluate(async () => {
      const item = window.items[0]
      const ctx = await window.contextOf(item)
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const still = async () => { const a = window.poseOf(item); await wait(400); return window.poseOf(item) === a }
      const show = new window.pw.Performer(item.actor, { seed: 3, idle: false })
      show.setState('thinking')
      await wait(1200)
      const ends = []
      item.actor.playGesture('wave', { onEnd: (how) => ends.push(how) })
      show.pause()
      item.actor.apply({ emotion: 'excited' })
      await ctx.lose()
      const onStandIn = { backend: item.actor.backend, paused: item.actor.paused, still: await still() }
      await ctx.restore()
      for (let i = 0; i < 100 && item.actor.backend !== 'webgl'; i++) await wait(50)
      await wait(300)
      const restored = { backend: item.actor.backend, paused: item.actor.paused, still: await still() }
      const emotion = item.actor.actor.current.emotion
      const before = window.poseOf(item)
      show.resume()
      await wait(400)
      const moved = window.poseOf(item) !== before
      show.destroy()
      return { onStandIn, restored, emotion, moved, ends }
    })
    expect(result).toEqual({
      onStandIn: { backend: 'svg', paused: true, still: true },
      restored: { backend: 'webgl', paused: true, still: true },
      emotion: 'excited', moved: true, ends: ['interrupted'],
    })
    expect(errors).toEqual([])
  })
}

test('a paused rig stays still through a redraw and a new gesture, which end once', async ({ page }) => {
  const errors = await open(page)
  await page.evaluate(posed)
  const result = await page.evaluate(async () => {
    const { ActorRig, CHARACTERS } = window.pw
    const host = document.createElement('div')
    document.body.append(host)
    const actor = new ActorRig(CHARACTERS.roozi, { size: 160, reducedMotion: false }).mount(host)
    const item = { host, actor }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const still = async () => { await wait(100); const a = window.poseOf(item); await wait(400); return window.poseOf(item) === a }
    const ends = []
    actor.playGesture('wave', { onEnd: (how) => ends.push(['wave', how]) })
    await wait(300)
    actor.pause()
    const held = await still()
    actor.apply({ emotion: 'sad', facing: 'left' })
    const redrawn = await still()
    actor.playGesture('nod', { onEnd: (how) => ends.push(['nod', how]) })
    const started = await still()
    await wait(2500)
    const early = ends.length
    actor.resume()
    await wait(2500)
    return { held, redrawn, started, early, ends: ends.sort() }
  })
  expect(result).toEqual({
    held: true, redrawn: true, started: true, early: 0, ends: [['nod', 'done'], ['wave', 'done']],
  })
  expect(errors).toEqual([])
})

// Both at once: the switch ends the line, and the pause reaches the new renderer
// before the app hears of it, so a line chained from onEnd waits for resume().
for (const direction of ['loss', 'restore']) {
  test(`3D: a line chained from a context ${direction} while paused waits for resume()`, async ({ page }) => {
    const errors = await open(page)
    await actors(page, 1)
    test.skip(await noWebGL(page), 'no WebGL here')
    const result = await page.evaluate(async (direction) => {
      const { actor } = window.items[0]
      const ctx = await window.contextOf(window.items[0])
      if (direction === 'restore') await ctx.lose()
      const ends = []
      let next
      actor.speak('سلام بابا مامان دوست', {
        perViseme: 400,
        onEnd: (how) => {
          ends.push(how)
          next = actor.speak('آآآ', { perViseme: 100, onEnd: (w) => ends.push(`next ${w}`) })
        },
      })
      actor.pause()
      await (direction === 'loss' ? ctx.lose() : ctx.restore())
      // Longer than the whole next line: it has not moved on.
      await new Promise((resolve) => setTimeout(resolve, 900))
      const whilePaused = [...ends]
      actor.resume()
      await next.done
      return { whilePaused, ends }
    }, direction)
    expect(result).toEqual({ whilePaused: ['interrupted'], ends: ['interrupted', 'next done'] })
    expect(errors).toEqual([])
  })
}

test('3D: destroy inside an onEnd of a second mount stays destroyed', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 1)
  test.skip(await noWebGL(page), 'no WebGL here')
  const result = await page.evaluate(async () => {
    const { host, actor } = window.items[0]
    const ends = []
    actor.playGesture('wave', { onEnd: (how) => { ends.push(['wave', how]); actor.destroy() } })
    actor.playGesture('nod', { onEnd: (how) => ends.push(['nod', how]) })
    actor.mount(host)
    await new Promise((r) => setTimeout(r, 100))
    return { ends, backend: actor.backend, left: host.childElementCount }
  })
  expect(result).toEqual({ ends: [['wave', 'interrupted']], backend: null, left: 0 })
  expect(errors).toEqual([])
})

test('3D: destroy inside onFrame of a second mount stays destroyed', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 1)
  test.skip(await noWebGL(page), 'no WebGL here')
  const result = await page.evaluate(async () => {
    const host = document.createElement('div')
    document.body.append(host)
    let armed = false
    const actor = new window.three.ThreeActor(window.pw.CHARACTERS.roozi, {
      size: 60, skin: false, onFrame: () => { if (armed) actor.destroy() },
    }).mount(host)
    actor.apply({ emotion: 'happy' })
    actor.finish()
    armed = true
    actor.mount(host)
    await new Promise((r) => setTimeout(r, 100))
    return { backend: actor.backend, left: host.childElementCount }
  })
  expect(result).toEqual({ backend: null, left: 0 })
  expect(errors).toEqual([])
})

test('3D: destroy inside onFallback at a lost context, and the gesture hears nothing', async ({ page }) => {
  const errors = await open(page)
  await actors(page, 1)
  test.skip(await noWebGL(page), 'no WebGL here')
  const result = await page.evaluate(async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const ends = []
    const actor = new window.three.ThreeActor(window.pw.CHARACTERS.roozi, {
      size: 60, skin: false, onFallback: () => actor.destroy(),
    }).mount(host)
    actor.playGesture('wave', { onEnd: (how) => ends.push(how) })
    const ctx = await window.contextOf({ host })
    await ctx.lose()
    return { ends, backend: actor.backend, left: host.childElementCount }
  })
  expect(result).toEqual({ ends: [], backend: null, left: 0 })
  expect(errors).toEqual([])
})

test('stopGesture() eases a playing arm to rest without a snap, and at once when paused', async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(async () => {
    const { ActorRig, CHARACTERS } = window.pw
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
    const make = () => {
      const host = document.createElement('div')
      document.body.append(host)
      const rig = new ActorRig(CHARACTERS.roozi, { size: 160, blink: false, micro: false }).mount(host)
      const arm = host.querySelector('.lyr-nearArm')
      const angle = () => {
        const m = new DOMMatrix(getComputedStyle(arm).transform)
        return Math.abs(Math.atan2(m.b, m.a)) * 180 / Math.PI
      }
      return { rig, arm, angle }
    }

    const a = make()
    a.rig.playGesture('wave')
    await wait(600)
    const up = a.angle()
    a.rig.stopGesture()
    const atStop = a.angle()
    const way = []
    const from = performance.now()
    while (performance.now() - from < 400) { await frame(); way.push(a.angle()) }

    const b = make()
    b.rig.playGesture('wave')
    await wait(600)
    b.rig.pause()
    b.rig.stopGesture()
    const paused = b.angle()
    b.rig.resume()
    await wait(80)
    return {
      up, atStop, way, paused, resumed: b.angle(),
      running: b.arm.getAnimations().filter((x) => x.animationName?.startsWith('caG_')).length,
    }
  })
  expect(result.up).toBeGreaterThan(20)
  expect(Math.abs(result.atStop - result.up), 'no snap at the stop').toBeLessThan(8)
  expect(result.way.some((d) => d > 3 && d < result.up - 3), 'passes through the middle').toBe(true)
  expect(result.way.at(-1)).toBeLessThan(1)
  expect(result.paused).toBeLessThan(1)
  expect(result.resumed).toBeLessThan(1)
  expect(result.running).toBe(0)
  expect(errors).toEqual([])
})

/** The highest point each character reaches in the gestures that rise, in the real renderers. */
test('2D: nothing that rises above the box is cut off', async ({ page }) => {
  await open(page)
  await page.setViewportSize({ width: 600, height: 600 })
  const strip = { x: 100, y: 0, width: 300, height: 200 }
  const slugs = await page.evaluate(() => Object.keys(window.pw.CHARACTERS))
  const empty = await page.screenshot({ clip: strip })
  let risen = 0
  for (const slug of slugs) {
    for (const [gesture, at] of [['jump', 0.3], ['bounce', 0.2], ['stretch', 0.45]]) {
      const above = await page.evaluate(([slug, gesture, at]) => {
        const { ActorRig, CHARACTERS } = window.pw
        document.querySelector('#box')?.remove()
        const host = document.createElement('div')
        host.id = 'box'
        host.style.cssText = 'position:absolute;left:150px;top:200px;width:200px;height:200px'
        document.body.append(host)
        const rig = new ActorRig(CHARACTERS[slug], { size: 200, blink: false, micro: false }).mount(host)
        rig.scrubGesture(gesture, at)
        // The highest painted point, in page pixels above the box.
        let top = Infinity
        for (const el of host.querySelectorAll('path,ellipse,circle,rect')) {
          if (el.closest('defs,clipPath,mask') || !el.getClientRects().length) continue
          const m = el.getScreenCTM()
          // A part scaled flat (the open eye's lid) paints nothing, and Firefox gives it a matrix from elsewhere.
          if (!el.getBoundingClientRect().height) continue
          for (let i = 0, n = el.getTotalLength(); i <= 60; i++) {
            top = Math.min(top, el.getPointAtLength((n * i) / 60).matrixTransform(m).y)
          }
        }
        return 200 - top
      }, [slug, gesture, at])
      // A few pixels over, so a hairline or an unfilled outline is not the test.
      if (above < 4) continue
      risen++
      const shot = await page.screenshot({ clip: strip })
      expect(shot.equals(empty), `${slug} ${gesture}: ${above.toFixed(1)} px above the box, drawn there`).toBe(false)
    }
  }
  expect(risen, 'the cases that rise were reached').toBeGreaterThanOrEqual(8)
})

test('a gesture swings the ears from the mood posture, not from upright', async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(async () => {
    const { ActorRig, CHARACTERS } = window.pw
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const host = document.createElement('div')
    document.body.append(host)
    const rig = new ActorRig(CHARACTERS.roozi, { size: 160, blink: false, micro: false, motion: false }).mount(host)
    rig.apply({ emotion: 'sad' })
    await wait(900)
    const ear = host.querySelector('.lyr-earL')
    const angle = () => {
      const t = getComputedStyle(ear).transform
      const m = new DOMMatrix(t === 'none' ? undefined : t)
      return Math.atan2(m.b, m.a) * 180 / Math.PI
    }
    const rest = angle()
    rig.scrubGesture('cheer', 0)
    const start = angle()
    let flung = rest
    for (let t = 0.05; t < 1; t += 0.05) {
      rig.scrubGesture('cheer', t)
      if (Math.abs(angle() - rest) > Math.abs(flung - rest)) flung = angle()
    }
    return { rest, start, flung }
  })
  expect(Math.abs(result.rest)).toBeGreaterThan(3)
  expect(Math.abs(result.start - result.rest)).toBeLessThan(0.5)
  expect(Math.abs(result.flung - result.rest)).toBeGreaterThan(5)
  expect(errors).toEqual([])
})

test('a gesture leaves a sad arm and comes back to it without a jump', async ({ page }) => {
  const errors = await open(page)
  const result = await page.evaluate(() => {
    const { ActorRig, CHARACTERS } = window.pw
    const run = (emotion) => {
      const host = document.createElement('div')
      document.body.append(host)
      const rig = new ActorRig(CHARACTERS.roozi, { size: 160, blink: false, micro: false, motion: false }).mount(host)
      rig.apply({ emotion })
      const arm = host.querySelector('.lyr-nearArm')
      const angle = () => {
        const t = getComputedStyle(arm).transform
        const m = new DOMMatrix(t === 'none' ? undefined : t)
        return Math.atan2(m.b, m.a) * 180 / Math.PI
      }
      const rest = angle()
      // the gesture as it plays, held at its first, middle and last frame
      rig.playGesture('wave')
      const anim = arm.getAnimations()[0]
      anim.pause()
      const at = (ms) => { anim.currentTime = ms; return angle() }
      const dur = anim.effect.getComputedTiming().activeDuration
      const played = { start: at(0), peak: at(dur / 2), end: at(dur - 0.01) }
      rig.scrubGesture('wave', 0)
      return { rest, ...played, scrubbed: angle() }
    }
    return { sad: run('sad'), neutral: run('neutral') }
  })
  expect(Math.abs(result.sad.rest - result.neutral.rest)).toBeGreaterThan(5)
  // degrees between the arm at rest and on the gesture's first and last frame
  expect(Math.abs(result.sad.start - result.sad.rest)).toBeLessThan(0.5)
  expect(Math.abs(result.sad.end - result.sad.rest)).toBeLessThan(0.5)
  expect(Math.abs(result.sad.scrubbed - result.sad.rest)).toBeLessThan(0.5)
  // the peak is the gesture's own, whatever the mood
  expect(Math.abs(result.sad.peak - result.neutral.peak)).toBeLessThan(0.5)
  expect(errors).toEqual([])
})

test('3D: a hug and a clap leave the muzzle in sight', async ({ page }) => {
  test.setTimeout(180_000)
  const errors = await open(page)
  test.skip(!(await hasWebGL2(page)), 'no WebGL here')
  // Charkhi has no arms, and Fili's near arm is his trunk.
  const slugs = await page.evaluate(() => Object.keys(window.pw.CHARACTERS).filter((s) => s !== 'charkhi' && s !== 'fili'))
  for (const slug of slugs) {
    const low = await page.evaluate(async (slug) => {
      const T = await import('three')
      const { CHARACTERS, GESTURES } = window.pw
      const host = document.createElement('div')
      document.body.append(host)
      const actor = new window.three.ThreeActor(CHARACTERS[slug], { size: 200, blink: false, micro: { amount: 0 } })
      actor.mount(host)
      actor.apply({ emotion: 'happy', intensity: 0.6 })
      actor.finish()
      const { model, camera } = actor
      const seen = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true }
      const meshes = (root, want = () => true) => {
        const out = []
        root.traverse((o) => { if (o.isMesh && want(o) && seen(o)) out.push(o) })
        return out
      }
      const heads = () => meshes(model.object, (o) => o.name === 'skin-head')
      // The sculpted body arrives after the mount; the plain one is no measure of it.
      for (let i = 0; i < 200 && !heads().length; i++) await new Promise((r) => setTimeout(r, 50))
      const ray = new T.Raycaster()
      const eye = camera.getWorldPosition(new T.Vector3())
      const out = {}
      for (const gesture of ['hug', 'clap']) {
        const { dur } = GESTURES[gesture].parts[0].action
        model.stopGesture()
        for (let i = 0; i < 60; i++) model.tick(0.016)
        model.playGesture(gesture)
        out[gesture] = 1
        for (let k = 1, at = 0; k <= 9; k++) {
          for (; at < (dur * k) / 10; at += 0.016) model.tick(0.016)
          model.object.updateWorldMatrix(true, true)
          const head = heads()
          const arms = ['nearArm', 'farArm'].flatMap((l) => meshes(model.parts.joints.get(l).node))
          let face = 0
          let hidden = 0
          for (let x = -24; x <= 24; x += 4) for (let y = -8; y <= 18; y += 3) {
            const to = model.parts.face.mouth.node.localToWorld(new T.Vector3(x, y, 0))
            ray.set(eye, to.sub(eye).normalize())
            const skin = ray.intersectObjects(head, false)[0]
            if (!skin) continue
            face += 1
            if (ray.intersectObjects(arms, false)[0]?.distance < skin.distance) hidden += 1
          }
          out[gesture] = Math.min(out[gesture], face && arms.length ? 1 - hidden / face : 0)
        }
      }
      actor.destroy()
      host.remove()
      return out
    }, slug)
    for (const [gesture, share] of Object.entries(low)) expect.soft(share, `${slug} ${gesture}`).toBeGreaterThan(0.9)
  }
  expect(errors).toEqual([])
})
