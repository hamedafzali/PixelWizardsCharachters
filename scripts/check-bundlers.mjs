// What a consumer's production build does with `sideEffects`: a module listed
// as free of them is skipped when only its re-exports are used, and its imports
// go with it. 1.8.0 nearly shipped with the roster registration lost that way:
// `apply({ character: 'ava' })` did nothing in webpack, Rollup and Vite builds,
// while every test that ran the unbundled files passed.
//
// Rollup stands in for them here: it reads the field as they do (esbuild does
// not reproduce the loss). Each app is bundled against the built dist, run, and
// asked which character it ended up with.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rollup } from 'rollup'
import { nodeResolve } from '@rollup/plugin-node-resolve'

const repo = fileURLToPath(new URL('..', import.meta.url))
const { name } = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'))
const roozi = `import { roozi } from '${name}/characters'\n`

// Every entry that promises the whole roster by name, and what it must answer.
const APPS = {
  root: [`import { ActorRig } from '${name}'\n${roozi}
    const r = new ActorRig(roozi); r.apply({ character: 'ava' }); export default r.spec.slug`, 'ava'],
  added: [`import { ActorRig, CHARACTERS } from '${name}'
    CHARACTERS.mine = { ...CHARACTERS.ava, slug: 'mine' }
    const r = new ActorRig(CHARACTERS.roozi); r.apply({ character: 'mine' }); export default r.spec.slug`, 'mine'],
  three: [`import { ThreeActor } from '${name}/three'\n${roozi}
    const a = new ThreeActor(roozi); a.apply({ character: 'ava' }); export default a.spec.slug`, 'ava'],
  react: [`import { CharacterActor } from '${name}/react'
    import { createElement } from 'react'
    import { renderToString } from 'react-dom/server'
    const html = renderToString(createElement(CharacterActor, { character: 'ava' }))
    export default html.includes('<svg') ? 'ava' : 'nothing drawn'`, 'ava'],
  // The other side of the bargain: /core with one character stays one.
  core: [`import { ActorRig } from '${name}/core'\n${roozi}
    const r = new ActorRig(roozi); r.apply({ character: 'ava' }); export default r.spec.slug`, 'roozi'],
}

// Inside node_modules, so the apps find `react` and `three` as a consumer's would.
const tmp = fs.mkdtempSync(path.join(repo, 'node_modules', '.check-bundlers-'))
try {
  const installed = path.join(tmp, 'node_modules', name)
  fs.mkdirSync(installed, { recursive: true })
  fs.cpSync(path.join(repo, 'dist'), path.join(installed, 'dist'), { recursive: true })
  fs.copyFileSync(path.join(repo, 'package.json'), path.join(installed, 'package.json'))

  const { CHARACTER_SLUGS } = await import('../dist/characters/index.js').then(async (c) => ({
    CHARACTER_SLUGS: Object.keys(c).filter((k) => c[k]?.slug === k),
  }))
  assert.ok(CHARACTER_SLUGS.includes('roozi') && CHARACTER_SLUGS.includes('ava'), 'the roster was not found')

  const failures = []
  for (const [app, [source, expected]] of Object.entries(APPS)) {
    const input = path.join(tmp, `${app}.js`)
    const file = path.join(tmp, `${app}.out.mjs`)
    fs.writeFileSync(input, source)
    const bundle = await rollup({
      input,
      external: [/^react($|\/|-dom)/, /^three($|\/)/],
      plugins: [nodeResolve()],
      onwarn: (w) => { if (w.code === 'UNRESOLVED_IMPORT') throw new Error(w.message) },
    })
    await bundle.write({ file, format: 'es', inlineDynamicImports: true })
    await bundle.close()
    // In its own process: one app's registrations must not reach the next.
    const run = `console.log((await import(${JSON.stringify(pathToFileURL(file).href)})).default)`
    const got = execFileSync(process.execPath, ['--input-type=module', '-e', run], { encoding: 'utf8' }).trim()
    if (got !== expected) failures.push(`${app}: expected ${expected}, got ${got}`)
    if (app === 'core') {
      const code = fs.readFileSync(file, 'utf8')
      const extra = CHARACTER_SLUGS.filter((s) => s !== 'roozi' && new RegExp(`slug:\\s*['"]${s}['"]`).test(code))
      if (extra.length) failures.push(`core: carries the art of ${extra.join(', ')}`)
      assert.match(code, /slug:\s*['"]roozi['"]/, 'core: the art check no longer recognises a character')
    }
  }
  if (failures.length) {
    console.error(failures.map((f) => `  ${f}`).join('\n'))
    process.exitCode = 1
  } else console.log(`${Object.keys(APPS).length} bundled apps keep what they import.`)
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
