#!/usr/bin/env node
/**
 * Picture comparison of every character, 2D and 3D, at a fixed time and seed.
 *
 *   npm run visual                                 # capture and compare
 *   npm run visual -- --only=roozi,ava --kind=3d   # part of it
 *   npm run visual -- --group=gesture --all-gestures   # emotion, mouth, state, gesture, angle
 *   npm run visual -- approve --reason="new brows" # accept the last run's changes
 *   npm run visual -- noise                        # capture twice, report the noise
 *
 * Reference pictures live in tools/visual/baselines/<platform>/ (outside the
 * published package). The report is out/visual/report.html. Approving needs a
 * reason, which is logged next to the pictures. Exit 1 means something differs.
 */
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, rm, readdir, copyFile, appendFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, normalize, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('../..', import.meta.url))
const args = process.argv.slice(2)
const command = args.find((a) => !a.startsWith('--')) ?? 'test'
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)

/** A pixel counts as changed when a channel moved by more than this (of 255). */
const DELTA = Number(flag('delta') ?? 8)
/** A picture differs when more than this many pixels changed. */
const PIXELS = Number(flag('pixels') ?? 8)
const KEY_GESTURES = ['wave', 'nod', 'shake', 'clap', 'jump', 'point']
const ANGLES = ['0', '45', '90', '135', '180']
const CLIP = { x: 0, y: 0, width: 250, height: 250 }
const RUN_FOR = { emotion: 500, mouth: 500, angle: 100, state: 1600 }

const platform = flag('platform') ?? process.platform
const baselines = join(root, 'tools/visual/baselines', platform)
const out = join(root, 'out/visual')

const only = flag('only')?.split(',')
const JOBS = Number(flag('jobs') ?? 2)
const kinds = flag('kind') ? [flag('kind')] : ['2d', '3d']
const groups = flag('group')?.split(',')
const gestures = (all) => (args.includes('--all-gestures') ? all : KEY_GESTURES)

const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json' }
async function serve() {
  const server = createServer(async (req, res) => {
    try {
      const file = normalize(join(root, decodeURIComponent(req.url.split('?')[0])))
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside')
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
}

/**
 * On a Mac, installed Chrome copies itself at every start, and a start that finds
 * the copy unfinished crashes. The last name turns that off. The others are what
 * Playwright 1.62 passes itself, which a second `--disable-features` would drop.
 */
const NO_CLONE = `--disable-features=${[
  'AvoidUnnecessaryBeforeUnloadCheckSync', 'BoundaryEventDispatchTracksNodeRemoval', 'DestroyProfileOnBrowserClose',
  'DialMediaRouteProvider', 'GlobalMediaControls', 'HttpsUpgrades',
  'LensOverlay', 'MediaRouter', 'PaintHolding',
  'ThirdPartyStoragePartitioning', 'BlockOriginHeaderModificationOnRedirect', 'Translate',
  'AutoDeElevate', 'OptimizationHints', 'msForceBrowserSignIn',
  'msEdgeUpdateLaunchServicesPreferredVersion', 'MacAppCodeSignClone',
].join(',')}`

const channel = process.env.VISUAL_CHANNEL ?? (process.env.CI ? undefined : 'chrome')

const launch = () => chromium.launch({
  channel,
  // Software GL and sRGB, so the graphics card and the display do not decide the pixels.
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', '--disable-gpu-rasterization',
    ...(channel && process.platform === 'darwin' ? [NO_CLONE] : [])],
})

function casesFor(kind, info) {
  return [
    ...info.emotions.map((name) => ({ group: 'emotion', name })),
    ...info.mouths.map((name) => ({ group: 'mouth', name })),
    ...info.states.map((name) => ({ group: 'state', name })),
    ...gestures(info.gestures).map((name) => ({ group: 'gesture', name })),
    ...(kind === '3d' ? ANGLES.map((name) => ({ group: 'angle', name })) : []),
  ]
}

/** One page per character and renderer, so a filtered run draws what a full one does. */
async function captureGroup(browser, url, slug, kind, dir) {
  const context = await browser.newContext({ viewport: { width: 250, height: 250 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install({ time: 0 })
  await page.goto(`${url}/tools/visual/page.html`)
  for (let i = 0; !(await page.evaluate(() => !!window.visual)); i++) {
    if (i > 600) throw new Error(`page did not load: ${errors.join('; ')}`)
    await new Promise((ok) => setTimeout(ok, 50))
  }
  await page.clock.pauseAt(60_000)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
  const info = await page.evaluate(() => ({ ...window.visual }))
  const names = []
  for (const c of casesFor(kind, info).filter((c) => !groups || groups.includes(c.group))) {
    // Start every case on a frame boundary, so what ran before it cannot shift
    // the first tick: a filtered run draws what a full one does.
    const now = await page.evaluate(() => performance.now())
    await page.clock.runFor(16 - (Math.round(now) % 16))
    if (c.group === 'gesture') Object.assign(c, await page.evaluate((n) => window.visual.peak(n), c.name))
    await page.evaluate(([s, k, c]) => window.visual.setup(s, k, c), [slug, kind, c])
    for (let i = 0; !(await page.evaluate(() => window.visual.ready())); i++) {
      if (i > 600) throw new Error(`${slug} ${kind}: the 3D skin never arrived`)
      // The sculpt waits on a zero timer. Running for 0 ms fires it and moves no
      // time, so how many rounds this takes cannot change the picture.
      await page.clock.runFor(0)
      await new Promise((ok) => setTimeout(ok, 20))
    }
    await page.evaluate((c) => { window.visual.hush(true); window.visual.start(c) }, c)
    // A gesture in 3D has no scrub: the clock stops it at its furthest point.
    await page.clock.runFor(c.group !== 'gesture' ? RUN_FOR[c.group] : kind === '3d' ? Math.max(16, c.ms - 32) : 100)
    await page.evaluate(() => window.visual.hush(false))
    await page.clock.runFor(32)
    await page.evaluate(() => window.visual.freeze())
    const name = `${slug}.${kind}.${c.group}.${c.name}.png`
    await page.screenshot({ path: join(dir, name), clip: CLIP })
    names.push(name)
  }
  if (errors.length) throw new Error(`${slug} ${kind}: ${errors[0]}`)
  await context.close()
  return names
}

async function capture(browser, url, dir) {
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const probe = await browser.newPage()
  await probe.goto(`${url}/tools/visual/page.html`)
  await probe.waitForFunction(() => window.visual)
  const all = await probe.evaluate(() => window.visual.characters)
  await probe.close()
  const unknown = (only ?? []).filter((s) => !all.includes(s))
  if (unknown.length) throw new Error(`unknown character: ${unknown.join(', ')}`)
  const names = []
  // Each group has a page of its own, so how many run at once changes nothing.
  const queue = (only ?? all).flatMap((slug) => kinds.map((kind) => [slug, kind]))
  await Promise.all(Array.from({ length: JOBS }, async () => {
    for (let next; (next = queue.shift());) {
      names.push(...(await captureGroup(browser, url, next[0], next[1], dir)))
      console.log(`  captured ${next.join(' ')}`)
    }
  }))
  return names.sort()
}

async function differ(browser, url) {
  const page = await browser.newPage()
  await page.goto(`${url}/tools/visual/diff.html`)
  return async (a, b, delta) => {
    const [x, y] = await Promise.all([readFile(a, 'base64'), readFile(b, 'base64')])
    return page.evaluate(([x, y, d]) => window.compare(x, y, d), [x, y, delta])
  }
}

/** Does a reference picture belong to what this run was asked to draw? */
const inScope = (name) => {
  const [slug, kind, group, item] = name.split('.')
  return (!only || only.includes(slug)) && kinds.includes(kind) && (!groups || groups.includes(group))
    && (group !== 'gesture' || args.includes('--all-gestures') || KEY_GESTURES.includes(item))
}
const listing = async (dir) => (existsSync(dir) ? (await readdir(dir)).filter((f) => f.endsWith('.png')) : [])

async function report(rows, total, browserVersion) {
  const img = (src) => (src ? `<img src="${src}" loading="lazy">` : '<em>none</em>')
  const cell = (r) => `<tr><th>${r.name.replace('.png', '')}<br><small>${r.why}</small></th>
<td>${img(r.before)}</td><td>${img(r.after)}</td><td>${img(r.diff)}</td></tr>`
  await writeFile(join(out, 'report.html'), `<!doctype html><meta charset="utf-8"><title>Picture comparison</title>
<style>body{font:14px system-ui;margin:24px;background:#eee}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px;background:#fff;text-align:left}img{display:block;width:250px}</style>
<h1>${rows.length ? `${rows.length} of ${total} pictures differ` : `All ${total} pictures match`}</h1>
<p>Platform ${platform}, browser ${browserVersion}. Changed pixel: a channel moved more than ${DELTA}. Differs: more than ${PIXELS} changed pixels.</p>
${rows.length ? `<table><tr><th></th><th>Before</th><th>After</th><th>Difference</th></tr>${rows.map(cell).join('')}</table>` : ''}`)
}

async function test(browser, url) {
  const actual = join(out, 'actual')
  const names = await capture(browser, url, actual)
  const compare = await differ(browser, url)
  await rm(join(out, 'diff'), { recursive: true, force: true })
  await mkdir(join(out, 'diff'), { recursive: true })
  await mkdir(join(out, 'before'), { recursive: true })
  const rows = []
  for (const name of names) {
    const ref = join(baselines, name)
    if (!existsSync(ref)) {
      rows.push({ name, why: 'new: no reference picture', after: `actual/${name}`, kind: 'new' })
      continue
    }
    const r = await compare(ref, join(actual, name), DELTA)
    if (r.changed <= PIXELS && r.sameSize) continue
    await copyFile(ref, join(out, 'before', name))
    await writeFile(join(out, 'diff', name), r.image, 'base64')
    rows.push({ name, why: `${r.changed} pixels changed, largest move ${r.max}`, before: `before/${name}`, after: `actual/${name}`, diff: `diff/${name}`, kind: 'changed' })
  }
  for (const name of await listing(baselines)) {
    if (inScope(name) && !names.includes(name)) rows.push({ name, why: 'missing: a reference picture that was not drawn', kind: 'gone' })
  }
  await report(rows, names.length, browser.version())
  const drawnWith = (await readFile(join(baselines, 'browser.txt'), 'utf8').catch(() => '')).trim()
  if (drawnWith && drawnWith !== browser.version()) {
    console.log(`  note: the references were drawn with browser ${drawnWith}, this is ${browser.version()}`)
  }
  await writeFile(join(out, 'last-run.json'), JSON.stringify({ platform, browser: browser.version(), rows: rows.map(({ name, kind }) => ({ name, kind })) }))
  for (const r of rows.slice(0, 25)) console.log(`  ${r.name}: ${r.why}`)
  console.log(`\n${rows.length} of ${names.length} differ. Report: ${join(out, 'report.html')}`)
  return rows.length ? 1 : 0
}

async function approve() {
  const reason = flag('reason')?.trim()
  if (!reason) {
    console.error('approve needs --reason="why these pictures changed"')
    return 2
  }
  const last = JSON.parse(await readFile(join(out, 'last-run.json'), 'utf8').catch(() => 'null'))
  if (!last || last.platform !== platform) {
    console.error('Nothing to approve: run the comparison first, and look at its report.')
    return 2
  }
  const rows = last.rows.filter((r) => inScope(r.name))
  await mkdir(baselines, { recursive: true })
  for (const { name, kind } of rows) {
    if (kind === 'gone') await rm(join(baselines, name), { force: true })
    else await copyFile(join(out, 'actual', name), join(baselines, name))
  }
  await writeFile(join(baselines, 'browser.txt'), `${last.browser}\n`)
  if (rows.length) await appendFile(join(baselines, 'CHANGES.log'), `${new Date().toISOString().slice(0, 10)}  ${rows.length} pictures  ${reason}\n`)
  await rm(join(out, 'last-run.json'))
  let bytes = 0
  const files = await listing(baselines)
  for (const f of files) bytes += (await stat(join(baselines, f))).size
  console.log(`approved ${rows.length}. ${files.length} reference pictures, ${(bytes / 1024 / 1024).toFixed(2)} MB.`)
  return 0
}

async function noise(browser, url) {
  const a = join(out, 'noise-a'), b = join(out, 'noise-b')
  const names = await capture(browser, url, a)
  await capture(browser, url, b)
  const compare = await differ(browser, url)
  const seen = []
  for (const name of names) {
    const exact = await compare(join(a, name), join(b, name), 0)
    if (!exact.changed) continue
    const counted = await compare(join(a, name), join(b, name), DELTA)
    seen.push({ name, any: exact.changed, overDelta: counted.changed, max: exact.max })
  }
  seen.sort((x, y) => y.overDelta - x.overDelta || y.any - x.any)
  console.table(seen.slice(0, 20))
  console.log(`${seen.length} of ${names.length} pictures are not identical between two runs.`)
  return seen.some((s) => s.overDelta > PIXELS) ? 1 : 0
}

if (command === 'approve') process.exit(await approve())
if (!['test', 'noise'].includes(command)) {
  console.error(`unknown command: ${command} (test, approve, noise)`)
  process.exit(2)
}
await mkdir(out, { recursive: true })
const server = await serve()
const browser = await launch()
let code = 1
try {
  code = await (command === 'noise' ? noise : test)(browser, server.url)
} finally {
  await browser.close()
  server.close()
}
process.exit(code)
