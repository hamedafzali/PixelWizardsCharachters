/**
 * Check README.md, every guide in docs/ and the beta testers' guide, as a reader would use them:
 *
 * 1. every `ts` and `tsx` sample type-checks, as a module of its own, exactly
 *    as pasted;
 * 2. every one of them runs in Chrome: components are rendered and their
 *    buttons pressed, exported functions are called;
 * 3. every `html` sample is served next to the packed package, installed from
 *    its tarball, and puts a character on screen;
 * 4. install commands, relative links and anchors are right, and every
 *    character, emotion, gesture, state and mouth shape is named somewhere.
 *
 * `npm run check:docs`. Needs Chrome (PW_CHANNEL picks another Playwright
 * channel). Nothing is fetched from outside this machine.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import ts from 'typescript'
import { bundle } from './bundle.mjs'
import { installedChromeArgs } from './chrome.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const docs = ['README.md', ...readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md')).sort().map((f) => `docs/${f}`), 'beta/TESTING.md', 'beta/FEEDBACK.md']
const problems = []

const samples = []
for (const doc of docs) {
  const text = readFileSync(join(root, doc), 'utf8')
  for (const m of text.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```/gm)) {
    const line = text.slice(0, m.index).split('\n').length
    samples.push({ doc, line, lang: m[1], code: m[2], at: `${doc}:${line}` })
  }
}
const typed = samples.filter((s) => s.lang === 'ts' || s.lang === 'tsx')
const pages = samples.filter((s) => s.lang === 'html')

// --- 1. types -------------------------------------------------------------

// The virtual files sit in the repo, so that `react`, `three` and the package's
// own name resolve as they would in an app that installed them.
const files = new Map(typed.map((s, i) => [join(root, `doc-sample-${i}.${s.lang}`), s]))
const options = {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  moduleDetection: ts.ModuleDetectionKind.Force,
  lib: ['lib.es2020.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  types: [],
}
const host = ts.createCompilerHost(options)
const { fileExists, readFile, getSourceFile } = host
host.fileExists = (f) => files.has(f) || fileExists(f)
host.readFile = (f) => files.get(f)?.code ?? readFile(f)
host.getSourceFile = (f, version, ...rest) =>
  files.has(f) ? ts.createSourceFile(f, files.get(f).code, version, true) : getSourceFile(f, version, ...rest)
for (const d of ts.getPreEmitDiagnostics(ts.createProgram([...files.keys()], options, host))) {
  const s = d.file && files.get(d.file.fileName)
  const at = s ? `${s.doc}:${s.line + 1 + d.file.getLineAndCharacterOfPosition(d.start).line}` : d.file?.fileName ?? 'compiler'
  problems.push(`${at}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n  ')}`)
}
if (problems.length) finish()
console.log(`${typed.length} TypeScript samples compile.`)

// --- 4. commands, links, names (no browser needed) ------------------------

const installable = [pkg.name, 'react', 'react-dom', 'three', 'pixel-wizards-charachters@^2', `${pkg.name}@beta`,
  `./${pkg.name}-${pkg.version}.tgz`] // the tarball of the beta kit, so its guide cannot name an old one
const commands = samples.filter((s) => s.lang === 'bash')
for (const s of commands) {
  for (const line of s.code.split('\n')) {
    const names = line.split('&&')[0].trim().match(/^npm (?:un)?install (.+)$/)?.[1].split(/\s+/)
    if (!names) continue
    for (const n of names) {
      if (!installable.includes(n) && !(line.startsWith('npm uninstall') && n === 'pixel-wizards-charachters')) {
        problems.push(`${s.at}: installs ${n}, which is not this package or a peer of it`)
      }
    }
  }
}

const anchors = (text) => new Set([...text.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{1,6} (.+)$/gm)]
  .map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-')))
let links = 0
for (const doc of docs) {
  const text = readFileSync(join(root, doc), 'utf8').replace(/^```[\s\S]*?^```/gm, '')
  for (const [, url] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(url)) continue
    links++
    const [path, anchor] = url.split('#')
    const target = path ? resolve(root, dirname(doc), path) : join(root, doc)
    if (!existsSync(target)) problems.push(`${doc}: broken link ${url}`)
    else if (anchor && !anchors(readFileSync(target, 'utf8')).has(anchor)) problems.push(`${doc}: no heading for ${url}`)
  }
}

const lib = await import(new URL('../dist/index.js', import.meta.url))
const all = docs.map((d) => readFileSync(join(root, d), 'utf8')).join('\n')
const names = [...lib.CHARACTER_SLUGS, ...Object.keys(lib.EMOTIONS), ...lib.GESTURE_NAMES, ...Object.keys(lib.STATES), ...Object.keys(lib.VISEMES)]
for (const n of names) {
  if (!new RegExp(`[\`'"]${n}[\`'"]`).test(all)) problems.push(`no guide names '${n}'`)
}
for (const entry of Object.keys(pkg.exports)) {
  const spec = entry === '.' ? pkg.name : pkg.name + entry.slice(1)
  if (!all.includes(`'${spec}'`) && !all.includes(`\`${entry.slice(1)}\``)) problems.push(`no guide shows the ${spec} entry`)
}

// --- 2 and 3. run them ----------------------------------------------------

const work = mkdtempSync(join(tmpdir(), 'docs-check-'))
const site = join(work, 'app')
mkdirSync(site)
const npm = (cwd, args) => execFileSync('npm', [...args, '--offline', '--registry=http://127.0.0.1:9/', `--cache=${join(work, 'cache')}`],
  { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/wav' }
/** 0.1 s of silence, for the samples that name an audio file. */
const silence = () => {
  const data = Buffer.alloc(800, 128)
  const head = Buffer.from('RIFF....WAVEfmt ' + '.'.repeat(20) + 'data....')
  head.writeUInt32LE(36 + data.length, 4); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22)
  head.writeUInt32LE(8000, 24); head.writeUInt32LE(8000, 28); head.writeUInt16LE(1, 32); head.writeUInt16LE(8, 34)
  head.writeUInt32LE(data.length, 40)
  return Buffer.concat([head, data])
}
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(req.url.split('?')[0]))
  try {
    const body = path.endsWith('.mp3') ? silence() : path === '/favicon.ico' ? '' : readFileSync(join(site, path))
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})

let browser
let ran = 0
try {
  const [{ filename }] = JSON.parse(npm(root, ['pack', '--json', '--ignore-scripts', `--pack-destination=${work}`]))
  writeFileSync(join(site, 'package.json'), '{ "name": "reader", "private": true }')
  npm(site, ['install', join(work, filename), '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps'])
  symlinkSync(join(root, 'node_modules', 'three'), join(site, 'node_modules', 'three'))

  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const channel = process.env.PW_CHANNEL ?? 'chrome'
  browser = await chromium.launch({ channel, args: ['--autoplay-policy=no-user-gesture-required', ...installedChromeArgs(channel)] })

  const visit = async (s, file, after) => {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) errors.push(`outside request: ${r.url()}`) })
    await page.goto(`${base}/${file}`, { waitUntil: 'load' })
    await page.waitForTimeout(150)
    for (const b of await page.locator('button').all()) await b.click({ timeout: 2000 }).catch((e) => errors.push(e.message))
    await page.mouse.move(100, 100); await page.mouse.move(130, 90)
    await page.waitForTimeout(150)
    if (after) await after(page, errors)
    for (const e of errors) problems.push(`${s.at}: ${e}`)
    await page.close()
    ran++
  }
  const drawn = (page, errors) => page.evaluate(() => !!document.querySelector('svg, canvas'))
    .then((yes) => { if (!yes) errors.push('nothing was drawn') })

  for (const [i, s] of typed.entries()) {
    // A sample that awaits at the top level runs as a module, and is waited for.
    const module = /^(?:const [^=\n]*= )?await /m.test(s.code)
    const entry = sampleEntry(s) + (module ? '\n;(window as any).__done = true\n' : '')
    const code = await bundle(entry, { root, loader: s.lang, format: module ? 'es' : 'iife' })
    writeFileSync(join(site, `s${i}.js`), code)
    writeFileSync(join(site, `s${i}.html`),
      '<!doctype html><meta charset="utf-8"><div id="actor" style="width:300px;height:300px"></div>' +
      `<div id="picker"></div><button id="pause">Pause</button><div id="root"></div>` +
      `<div id="left" style="width:200px;height:200px"></div><div id="right" style="width:200px;height:200px"></div>` +
      `<script${module ? ' type="module"' : ''} src="s${i}.js"></script>`)
    const draws = /\.mount\(|<CharacterActor|<Buddy/.test(s.code) && !/destroy\(\) \/\/ before/.test(s.code)
    const finished = (page, errors) => page.waitForFunction(() => window.__done, null, { timeout: 60000 })
      .catch(() => errors.push('did not finish within 60 s'))
    await visit(s, `s${i}.html`, async (page, errors) => {
      if (draws) await drawn(page, errors)
      if (module) await finished(page, errors)
    })
  }
  for (const [i, s] of pages.entries()) {
    writeFileSync(join(site, `page${i}.html`), s.code)
    await visit(s, `page${i}.html`, drawn)
  }
} finally {
  await browser?.close()
  server.close()
  rmSync(work, { recursive: true, force: true })
}

/**
 * A sample, plus just enough to make it do something: render what it exports if
 * that is a component, call it if it is a function.
 */
function sampleEntry(s) {
  const exported = [...s.code.matchAll(/^export (?:declare )?function (\w+)\(([^)]*)\)/gm)]
  const components = exported.filter(([, name]) => s.lang === 'tsx' && /^[A-Z]/.test(name))
  const functions = exported.filter(([, name]) => !components.some((c) => c[1] === name))
  let code = s.code
  // A per-frame function the sample leaves its app to call.
  if (/^function update\(dt: number\)/m.test(code)) code += '\nupdate(0.016); update(0.5)\n'
  if (components.length) {
    code += `\nimport { createRoot as __root } from 'react-dom/client'\nimport { createElement as __h, Fragment as __f } from 'react'\n` +
      `__root(document.getElementById('root')!).render(__h(__f, null, ${components.map((c) => `__h(${c[1]})`).join(', ')}))\n`
  }
  if (functions.length) {
    const stubs = {
      text: `'Hello my friend'`,
      audio: `new Audio('hello.mp3')`,
      context: `__ctx`,
      buffer: `__ctx.createBuffer(1, 4000, 8000)`,
      host: `document.getElementById('actor')!`,
      spec: `__spec`,
    }
    code += `\nimport { CHARACTERS as __cast } from '${pkg.name}'\nconst __ctx = new AudioContext()\n` +
      `const __spec = { ...__cast.roozi!, slug: 'stub', body3d: undefined }\n`
    for (const [, name, params] of functions) {
      const args = params.split(',').filter(Boolean).map((p) => {
        const key = p.split(':')[0].trim()
        if (!(key in stubs)) throw new Error(`${s.at}: ${name} takes '${key}', which the check has no value for`)
        return stubs[key]
      })
      code += `${name}(${args.join(', ')})\n`
    }
  }
  return code
}

finish()

function finish() {
  if (problems.length) {
    console.error(problems.join('\n'))
    console.error(`${problems.length} problems in the documentation.`)
    process.exit(1)
  }
  console.log(`${ran} of ${typed.length + pages.length} samples ran (${typed.length} TypeScript, ${pages.length} HTML); ` +
    `${commands.length} shell blocks, ${links} relative links and ${names.length} names checked in ${docs.length} files.`)
  process.exit(0)
}
