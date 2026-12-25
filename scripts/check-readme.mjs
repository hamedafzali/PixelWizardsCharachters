/**
 * Type-check every `ts` and `tsx` sample in README.md, each as a module of its
 * own and exactly as pasted: no hidden declarations are added. Imports of the
 * package resolve to dist/, so build first. `npm run check:readme` does both.
 *
 * `node scripts/check-readme.mjs [file.md]`
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = fileURLToPath(new URL('..', import.meta.url))
const doc = resolve(process.argv[2] ?? join(root, 'README.md'))

// The virtual files sit in the repo, so that `react`, `three` and the package's
// own name resolve as they would in an app that installed them.
const samples = new Map()
const fence = /^```(tsx|ts)\b[^\n]*\n([\s\S]*?)^```/gm
const text = readFileSync(doc, 'utf8')
for (const m of text.matchAll(fence)) {
  const line = text.slice(0, m.index).split('\n').length
  samples.set(join(root, `readme-line-${line}.${m[1]}`), { line, code: m[2] })
}
if (!samples.size) throw new Error(`no ts or tsx samples in ${doc}`)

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
host.fileExists = (f) => samples.has(f) || fileExists(f)
host.readFile = (f) => samples.get(f)?.code ?? readFile(f)
host.getSourceFile = (f, version, ...rest) =>
  samples.has(f) ? ts.createSourceFile(f, samples.get(f).code, version, true) : getSourceFile(f, version, ...rest)

const program = ts.createProgram([...samples.keys()], options, host)
const failed = new Set()
for (const d of ts.getPreEmitDiagnostics(program)) {
  const sample = d.file && samples.get(d.file.fileName)
  const at = sample
    ? `README.md:${sample.line + 1 + d.file.getLineAndCharacterOfPosition(d.start).line}`
    : d.file?.fileName ?? 'compiler'
  failed.add(sample ? sample.line : at)
  console.error(`${at}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n  ')}`)
}
if (failed.size) {
  console.error(`${failed.size} of ${samples.size} README samples do not compile.`)
  process.exit(1)
}
console.log(`All ${samples.size} README samples compile.`)
