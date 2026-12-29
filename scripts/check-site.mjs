/**
 * Drive the built product page in a real browser: from a file and over HTTP, at phone,
 * tablet and desktop widths, light and dark, by keyboard and with reduced
 * motion. Fails on a console error, a request to anywhere else, sideways
 * scrolling, a missing label or a control that does nothing.
 *
 * `npm run check:site` (PORT to choose a port; SHOTS=dir to keep screenshots;
 * BROWSER=firefox or webkit in place of installed Chrome)
 */
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as playwright from 'playwright'
import { installedChromeArgs } from './chrome.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const site = join(root, 'out', 'site')
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const { CHARACTER_SLUGS, CHARACTERS } = await import(new URL('../dist/index.js', import.meta.url))

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer((req, res) => {
  const path = join(site, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  const file = path.endsWith('/') ? path + 'index.html' : path
  if (!file.startsWith(site) || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((resolve) => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const served = origin + '/index.html'

const engine = process.env.BROWSER ?? 'chrome'
const browser = await (engine === 'chrome'
  ? playwright.chromium.launch({ channel: 'chrome', args: installedChromeArgs('chrome') })
  : playwright[engine].launch())
/** Safari's Tab skips buttons unless the user changes a setting; Option+Tab does not. */
const TAB = engine === 'webkit' ? 'Alt+Tab' : 'Tab'
const failures = []
let passed = 0
const check = (ok, what) => { if (ok) passed++; else failures.push(what) }

/** Driver chatter; Firefox on a context the library gives up on purpose; Firefox on three.js rounding a canvas by a pixel. */
const EXPECTED = /GPU stall|GL Driver|WebGL context was lost|smaller than the viewport rect/

async function open(name, { url = served, width = 1440, height = 900, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...options })
  const page = await context.newPage()
  const problems = []
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !EXPECTED.test(m.text()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(origin) && !/^(file|data|blob):/.test(u)) problems.push('outside request: ' + u)
  })
  await page.goto(url)
  await page.waitForSelector('#host2d svg, #host3d canvas, #host3d svg', { state: 'attached' })
  const done = async () => {
    check(!problems.length, `${name}: ${problems.join(' | ')}`)
    await context.close()
  }
  return { page, done }
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const shot = async (page, name, fullPage = true) => { if (shots) await page.screenshot({ path: join(shots, name + '.png'), fullPage }) }

// Every width and theme.
for (const width of [390, 900, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    const name = `${width}-${colorScheme}`
    const { page, done } = await open(name, { width, colorScheme, height: width === 390 ? 844 : 900 })
    const inView = (selector) => page.locator(selector).evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 })
    await page.waitForTimeout(700)
    check(await overflow(page) <= 0, `${name}: scrolls sideways by ${await overflow(page)}px`)
    check(await page.getAttribute('html', 'data-theme') === colorScheme, `${name}: theme does not follow the system`)
    check(await inView('h1'), `${name}: headline not in the first view`)
    check(await inView('#host2d svg'), `${name}: the character is not wholly in the first view`)
    check(await inView('.moments'), `${name}: the moment buttons are not in the first view`)
    await shot(page, name + '-top', false)
    await shot(page, name)
    await page.click('[data-view="3d"]')
    await page.waitForSelector('#host3d canvas', { timeout: 15000 }).catch(() => {})
    check(await page.locator('#host3d canvas').count() === 1, `${name}: no 3D canvas`)
    await page.waitForTimeout(900)
    await page.evaluate(() => document.getElementById('try').scrollIntoView({ behavior: 'instant' }))
    await shot(page, name + '-3d', false)
    check(await overflow(page) <= 0, `${name}: 3D scrolls sideways`)
    await page.click('[data-view="2d"]')
    for (const [where, selector] of [['controls', '#gestures'], ['speech', '#emotions']]) {
      await page.locator(selector).evaluate((e) => e.scrollIntoView({ block: 'end', behavior: 'instant' }))
      await page.waitForTimeout(150)
      check(await inView('#stage'), `${name}: the stage is out of sight at ${selector}`)
      const covered = await page.locator(selector + ' button').last().evaluate((b) => {
        const r = b.getBoundingClientRect()
        return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
      check(!covered, `${name}: something covers ${selector}`)
      await shot(page, `${name}-${where}`, false)
    }
    await done()
  }
}

// A phone, touched: buttons a finger can hit, and a tap that does what a click does.
for (const width of [320, 390]) {
  const name = `touch-${width}`
  const { page, done } = await open(name, { width, height: 700, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true, deviceScaleFactor: 3 }) })
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    const small = await page.locator('button:visible').evaluateAll((all) => all
      .filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).map((b) => `${b.textContent.trim()} ${b.offsetWidth}x${b.offsetHeight}`))
    check(!small.length, `${name}: too small to tap: ${small.join(', ')}`)
  } else check(engine === 'firefox', `${name}: not a touch screen, so nothing was measured`)
  check(await overflow(page) <= 0, `${name}: scrolls sideways by ${await overflow(page)}px`)
  await page.locator('[data-moment="correct"]').tap()
  check((await page.textContent('#live')).includes("react('correct'"), `${name}: a tap did nothing`)
  await shot(page, name, false)
  await done()
}

// Short screens: no part of the page is stuck where it cannot be reached.
for (const [width, height] of [[1440, 600], [1280, 700], [844, 390], [390, 560]]) {
  const name = `${width}x${height}`
  const { page, done } = await open(name, { width, height })
  for (const selector of ['.moments button', 'pre.live', '#gestures button', '#speak']) {
    const target = page.locator(selector).last()
    await target.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const seen = await target.evaluate((b) => {
      const r = b.getBoundingClientRect()
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    check(seen, `${name}: ${selector} is covered or off screen`)
  }
  check(await overflow(page) <= 0, `${name}: scrolls sideways`)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await shot(page, `short-${name}`, false)
  await done()
}

// Behaviour, over HTTP and from a file.
for (const [kind, url] of [['http', served], ['file', pathToFileURL(join(site, 'index.html')).href]]) {
  const { page, done } = await open(kind, { url })
  const label = () => page.getAttribute('#host2d', 'aria-label')
  const text = (id) => page.textContent('#' + id)
  check(await page.locator('.ca-picker-item').count() === CHARACTER_SLUGS.length, `${kind}: picker does not hold the cast`)
  await page.click('[data-view="both"]')
  await page.waitForSelector('#host3d canvas', { timeout: 15000 }).catch(() => {})
  check(await page.locator('#host3d canvas').count() === 1, `${kind}: no 3D canvas`)
  for (const [moment, call] of [['correct', "react('correct'"], ['try', "react('tryAgain'"], ['speak', 'rig.speak(']]) {
    await page.click(`[data-moment="${moment}"]`)
    check((await text('live')).includes(call), `${kind}: the ${moment} moment did nothing`)
  }
  check((await text('status')).includes('Well done!'), `${kind}: the spoken words are not shown`)
  for (const slug of CHARACTER_SLUGS) {
    await page.locator('.ca-picker-item').nth(CHARACTER_SLUGS.indexOf(slug)).click()
    check((await label()).startsWith(CHARACTERS[slug].name), `${kind}: picking ${slug} did not relabel`)
  }
  await page.click('#emotions [data-value="sad"]')
  check(/sad/i.test(await label()), `${kind}: mood not in the label`)
  await page.click('#states [data-value="thinking"]')
  check(/thinking/.test(await label()), `${kind}: state not in the label`)
  for (const v of ['small', 'medium', 'big', 'try']) await page.click(`#reactions [data-value="${v}"]`)
  check((await text('live')).includes('tryAgain'), `${kind}: reaction did not run`)
  await page.click('#states [data-value="idle"]')
  await page.locator('.ca-picker-item').nth(0).click()
  for (const b of await page.locator('#gestures button').all()) await b.click()
  check((await text('live')).includes('playGesture'), `${kind}: gestures did not run`)
  await page.click('#speak')
  check((await text('status')).includes('mouths'), `${kind}: speak said nothing`)
  await page.click('#stop')
  await page.click('#timed')
  await page.waitForSelector('#karaoke .now', { timeout: 3000 }).catch(() => {})
  check(await page.locator('#karaoke .now').count() === 1, `${kind}: no word lit`)
  if (kind === 'http') await shot(page, 'speaking', false)
  await page.click('#pause')
  check(await page.getAttribute('#pause', 'aria-pressed') === 'true', `${kind}: pause not pressed`)
  await page.click('#pause')
  await page.click('#theme')
  check(await page.getAttribute('html', 'data-theme') === 'dark', `${kind}: theme did not change`)
  // Only Chrome lets a test read the clipboard.
  if (kind === 'http' && engine === 'chrome') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
    await page.click('[data-copy="install-code"]')
    check((await page.evaluate(() => navigator.clipboard.readText())).startsWith('npm install '), 'http: install line not copied')
  }
  for (const id of await page.locator('[role="tab"]').evaluateAll((t) => t.map((e) => e.id))) {
    await page.click('#' + id)
    check(await page.locator('[role="tabpanel"]:visible').count() === 1, `${kind}: ${id} does not show one panel`)
  }
  await page.click('#tab-react')
  if (kind === 'http') await page.locator('#start').screenshot(shots ? { path: join(shots, 'quickstart.png') } : {})
  if (kind === 'http') await page.locator('#limits').screenshot(shots ? { path: join(shots, 'limits.png') } : {})
  await done()
}

// Keyboard only.
{
  const { page, done } = await open('keyboard')
  await page.keyboard.press(TAB)
  check(await page.evaluate(() => document.activeElement.classList.contains('skip')), 'keyboard: first Tab is not the skip link')
  const seen = []
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press(TAB)
    const at = await page.evaluate(() => {
      const e = document.activeElement
      const style = getComputedStyle(e)
      return { key: e.id || e.dataset.value || e.dataset.view || e.dataset.moment || e.className || e.tagName, ring: style.outlineStyle !== 'none' }
    })
    seen.push(at)
    if (at.key === 'tab-html') break
  }
  const keys = seen.map((s) => s.key)
  for (const want of ['pause', 'theme', '2d', 'correct', 'happy', 'line', 'speak', 'tab-html']) check(keys.includes(want), `keyboard: Tab never reaches ${want}`)
  const bare = seen.filter((s) => !s.ring).map((s) => s.key)
  check(!bare.length, `keyboard: no focus ring on ${bare.join(', ')}`)
  await page.keyboard.press('ArrowRight')
  check(await page.getAttribute('#tab-react', 'aria-selected') === 'true', 'keyboard: arrows do not move between tabs')
  await page.locator('.ca-picker-item').first().focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  check((await page.getAttribute('#host2d', 'aria-label')).startsWith(CHARACTERS[CHARACTER_SLUGS[1]].name), 'keyboard: cannot pick a character')
  await page.locator('#emotions [data-value="love"]').focus()
  await shot(page, 'keyboard-focus', false)
  await done()
}

// Reduced motion.
{
  const { page, done } = await open('reduced-motion', { reducedMotion: 'reduce' })
  await page.waitForTimeout(600)
  const moving = () => page.evaluate(() => document.querySelector('#host2d').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)
  check(await moving() === 0, `reduced motion: ${await moving()} animations running`)
  await page.click('#gestures [data-value="wave"]')
  check(/reduced/.test(await page.textContent('#status')), 'reduced motion: no notice for a gesture')
  await page.click('#states [data-value="thinking"]')
  await page.waitForTimeout(400)
  check(await moving() === 0, 'reduced motion: a state animates')
  await shot(page, 'reduced-motion', false)
  await done()
}

// No WebGL.
{
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest) }
  })
  await page.goto(served)
  await page.click('[data-view="3d"]')
  await page.waitForSelector('#host3d svg', { timeout: 15000 }).catch(() => {})
  check(await page.locator('#host3d svg').count() > 0, 'no WebGL: nothing drawn in place of 3D')
  check(/not available/.test(await page.textContent('#status')), 'no WebGL: no notice')
  await context.close()
}

// Guides: no outside requests, no sideways scroll, every relative link lands.
const guides = readdirSync(join(site, 'docs'))
for (const file of guides) {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: width === 390 ? 'dark' : 'light' })
    const page = await context.newPage()
    const problems = []
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    page.on('request', (r) => !r.url().startsWith(origin) && !r.url().startsWith('data:') && problems.push(r.url()))
    await page.goto(`${origin}/docs/${file}`)
    check(!problems.length, `${file}: ${problems.join(' | ')}`)
    check(await overflow(page) <= 0, `${file} at ${width}: scrolls sideways by ${await overflow(page)}px`)
    if (['getting-started.html', 'migrating-to-2.html'].includes(file)) await shot(page, `doc-${file.replace('.html', '')}-${width}`, false)
    if (width === 1440) {
      const links = await page.locator('a[href]').evaluateAll((a) => a.map((e) => e.href))
      for (const href of links.filter((h) => h.startsWith(origin))) {
        const u = new URL(href)
        const target = join(site, u.pathname)
        const ok = existsSync(target) && (!u.hash || u.pathname.endsWith('index.html') || readFileSync(target, 'utf8').includes(`id="${u.hash.slice(1)}"`))
        check(ok, `${file}: broken link ${u.pathname}${u.hash}`)
      }
    }
    await context.close()
  }
}

await browser.close()
server.close()
if (failures.length) {
  console.error(failures.join('\n'))
  console.error(`${failures.length} failed, ${passed} passed`)
  process.exit(1)
}
console.log(`All ${passed} page checks passed (${guides.length} guides).`)
