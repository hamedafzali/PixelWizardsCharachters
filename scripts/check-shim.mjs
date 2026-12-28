/**
 * Install the packed library and the packed old-name shim into a throwaway app,
 * from the two tarballs only, and check that the old name gives the same thing:
 * every entry, at run time and to the type checker. No registry is contacted.
 *
 * `npm run check:shim`
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import { rollup } from 'rollup'
import { buildShim, OLD_NAME } from './build-shim.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const work = mkdtempSync(join(tmpdir(), 'shim-check-'))
const app = join(work, 'app')
mkdirSync(app)

// A registry that cannot answer and an empty cache: anything not in the two tarballs fails.
const npmFlags = ['--offline', '--registry=http://127.0.0.1:9/', `--cache=${join(work, 'cache')}`]
const npm = (cwd, args) => execFileSync('npm', [...args, ...npmFlags], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

let checks = 0
const ok = (what) => { checks++; console.log(`ok ${checks} - ${what}`) }

try {
  const pack = (dir) => join(work, JSON.parse(npm(dir, ['pack', '--json', '--ignore-scripts', `--pack-destination=${work}`]))[0].filename)
  const tarballs = [pack(root), pack(buildShim(join(work, 'shim')))]

  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'shim-consumer', private: true, type: 'module' }))
  npm(app, ['install', ...tarballs, '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps'])
  ok('both tarballs install with nothing from a registry')

  // The optional peers, borrowed from the repository's own node_modules.
  mkdirSync(join(app, 'node_modules', '@types'), { recursive: true })
  for (const dep of ['react', 'react-dom', 'three', 'scheduler', '@types/react', '@types/three', '@types/prop-types', '@types/stats.js', '@types/webxr']) {
    try { symlinkSync(join(root, 'node_modules', dep), join(app, 'node_modules', dep)) } catch (e) { if (e.code !== 'EEXIST') throw e }
  }

  const entries = Object.keys(pkg.exports).map((e) => e.slice(1))
  writeFileSync(join(app, 'run.mjs'), `
    const out = []
    for (const e of ${JSON.stringify(entries)}) {
      const [was, is] = await Promise.all([import('${OLD_NAME}' + e), import('${pkg.name}' + e)])
      const a = Object.keys(was).sort(), b = Object.keys(is).sort()
      out.push({ e, same: JSON.stringify(a) === JSON.stringify(b) && a.every((k) => was[k] === is[k]), count: a.length, hasDefault: 'default' in is })
    }
    const old = await import('${OLD_NAME}'), now = await import('${pkg.name}/core')
    old.registerCharacters({ ...old.CHARACTERS.roozi, slug: 'shimmed' })
    const svg = old.renderActorSVG(old.CHARACTERS.roozi, old.defaultFrame('roozi'), 100)
    console.log(JSON.stringify({ out, svg: svg.startsWith('<svg'), oneRegistry: now.registerCharacters === old.registerCharacters }))
  `)
  const result = JSON.parse(execFileSync(process.execPath, ['run.mjs'], { cwd: app, encoding: 'utf8' }))
  for (const r of result.out) {
    assert.ok(r.count > 0 && r.same, `entry '.${r.e}' differs through the old name`)
    assert.ok(!r.hasDefault, `entry '.${r.e}' has a default export, which the shim would drop`)
    ok(`'.${r.e}': the same ${r.count} exports, the same objects`)
  }
  assert.ok(result.svg && result.oneRegistry)
  ok('renders through the old name, one copy of the library')

  // Types: every export of every entry is visible through the old name.
  const source = entries.map((e, i) =>
    `import * as was${i} from '${OLD_NAME}${e}'\nimport * as is${i} from '${pkg.name}${e}'\n` +
    `export const a${i}: typeof is${i} = was${i}\nexport const b${i}: typeof was${i} = is${i}\n`).join('') +
    `import type { ActorFrame, SpeechHandle } from '${OLD_NAME}'\nimport type { CharacterActorProps } from '${OLD_NAME}/react'\n` +
    `export type All = [ActorFrame, SpeechHandle, CharacterActorProps]\n`
  writeFileSync(join(app, 'types.ts'), source)
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  for (const [resolution, module] of [['bundler', 'esnext'], ['nodenext', 'nodenext'], ['node10', 'esnext']]) {
    execFileSync(process.execPath, [tsc, '--noEmit', '--strict', '--skipLibCheck', '--target', 'es2020', '--lib', 'es2020,dom',
      '--module', module, '--moduleResolution', resolution, '--types', 'react', 'types.ts'], { cwd: app, encoding: 'utf8' })
    ok(`types resolve with moduleResolution ${resolution}`)
  }
  // Bundles: the small entries still leave the rest of the cast behind.
  writeFileSync(join(app, 'small.js'),
    `import { ActorRig } from '${OLD_NAME}/core'\nimport { roozi } from '${OLD_NAME}/characters'\nnew ActorRig(roozi).mount(document.body)\n`)
  const bundle = await rollup({ input: join(app, 'small.js'), external: /^(react|three)/, plugins: [nodeResolve({ browser: true })], logLevel: 'silent' })
  const code = (await bundle.generate({ format: 'es' })).output[0].code
  assert.ok(code.includes("'roozi'") && !code.includes("'simorgh'"), 'tree-shaking is lost through the old name')
  ok('a /core bundle through the old name carries only the characters it imports')
  console.log(`All ${checks} shim checks passed.`)
} catch (e) {
  if (e.stdout || e.stderr) console.error(String(e.stdout ?? ''), String(e.stderr ?? ''))
  throw e
} finally {
  rmSync(work, { recursive: true, force: true })
}
