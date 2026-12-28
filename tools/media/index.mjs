#!/usr/bin/env node
/**
 * Draws the pictures the README and the guides show, from the current art.
 *
 *   npm run media                 all of them, into docs/media
 *   npm run media -- --only=cast  one of: hero, cast, 2d-vs-3d
 *
 * `hero` is animated and needs ffmpeg on the PATH.
 */
import { createServer } from 'node:http'
import { mkdir, readFile, rm, stat } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { installedChromeArgs } from '../../scripts/chrome.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const media = join(root, 'docs/media')
const frames = join(root, 'out/media')
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')

const FPS = 15
const SECONDS = 5
/** How long a character stays happy once its gesture starts. */
const SMILE = 1.1
/** Who does what in the hero, and when. Every gesture ends before the loop does. */
const HERO = {
  roozi: ['wave', 0.3], ava: ['clap', 1.6], pashmak: ['tilt', 2.6], laki: ['jump', 0.9], tondpa: ['nod', 3.4],
  boomi: ['stretch', 2.2], khersi: ['hug', 0.6], simorgh: ['cheer', 3], charkhi: ['bounce', 1.3], robo: ['wave', 2.4],
  kian: ['highfive', 2.9], nova: ['dance', 0.8], dino: ['stomp', 3.6], nilu: ['wiggle', 1.9], fili: ['cheer', 0.4],
}
/** People, animals, a machine: enough to compare without shrinking them. */
const PAIR = ['roozi', 'ava', 'nova', 'pashmak', 'simorgh', 'dino', 'nilu', 'robo']

const MIME = { '.html': 'text/html', '.js': 'application/javascript' }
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
const url = `http://127.0.0.1:${server.address().port}/tools/media/page.html`
const channel = process.env.CI ? undefined : 'chrome'
const browser = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', ...installedChromeArgs(channel)] })

/** A page whose clock moves only when told to, with everyone on it. */
async function open(cast, layout, scale) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: scale })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install({ time: 0 })
  await page.goto(url)
  const until = async (ask, what) => {
    for (let i = 0; !(await page.evaluate(ask)); i++) {
      if (i > 1500 || errors.length) throw new Error(`${what}: ${errors.join('; ') || 'timed out'}`)
      await page.clock.runFor(0)
      await new Promise((ok) => setTimeout(ok, 20))
    }
  }
  await until(() => !!window.media, 'the page did not load')
  await page.clock.pauseAt(60_000)
  await page.evaluate(([c, l]) => window.media.setup(c, l), [cast(await page.evaluate(() => window.media.slugs)), layout])
  await until(() => window.media.ready(), 'the 3D skins never arrived')
  await page.clock.runFor(600)
  return page
}
const shot = (page, path) => page.locator('#stage').screenshot({ path })

const pictures = {
  async hero() {
    let order
    const page = await open((slugs) => { order = slugs; return slugs.map((s) => [s, '3d']) }, { columns: 5, size: 132, gap: 4 }, 1)
    const missing = order.filter((s) => !HERO[s])
    if (missing.length) throw new Error(`give these a gesture in HERO: ${missing.join(', ')}`)
    await rm(frames, { recursive: true, force: true })
    await mkdir(frames, { recursive: true })
    const step = 1000 / FPS
    let now = 0
    for (let f = 0; f < FPS * SECONDS; f++) {
      for (const [i, s] of order.entries()) {
        if (Math.round(HERO[s][1] * FPS) === f) await page.evaluate(([i, g]) => window.media.play(i, g), [i, HERO[s][0]])
        if (Math.round((HERO[s][1] + SMILE) * FPS) === f) await page.evaluate((i) => window.media.rest(i), i)
      }
      const next = Math.round((f + 1) * step)
      await page.evaluate(() => window.media.hush(true))
      await page.clock.runFor(next - now - 17)
      await page.evaluate(() => window.media.hush(false))
      await page.clock.runFor(17)
      now = next
      await shot(page, join(frames, `${String(f).padStart(3, '0')}.png`))
    }
    await page.close()
    const file = join(media, 'hero.gif')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(frames, '%03d.png'),
      '-vf', 'split[a][b];[a]palettegen=max_colors=192:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', file])
    return file
  },
  async cast() {
    const page = await open((slugs) => slugs.map((s) => [s, '3d']), { columns: 5, size: 150, gap: 16, names: true }, 1.5)
    const file = join(media, 'cast.png')
    await shot(page, file)
    await page.close()
    return file
  },
  async '2d-vs-3d'() {
    const page = await open(() => [...PAIR.map((s) => [s, '2d']), ...PAIR.map((s) => [s, '3d', 0.7])], { columns: PAIR.length, size: 150 }, 1.5)
    const file = join(media, '2d-vs-3d.png')
    await shot(page, file)
    await page.close()
    return file
  },
}

try {
  await mkdir(media, { recursive: true })
  for (const name of only ?? Object.keys(pictures)) {
    if (!pictures[name]) throw new Error(`no picture called ${name}. There are: ${Object.keys(pictures).join(', ')}`)
    const file = await pictures[name]()
    console.log(`${file} ${Math.round((await stat(file)).size / 1000)} kB`)
  }
} finally {
  await browser.close()
  server.close()
}
