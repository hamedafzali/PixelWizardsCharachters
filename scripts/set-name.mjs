/**
 * Rename the package: `node scripts/set-name.mjs <new-name>`.
 *
 * package.json's "name" is the one source of truth. This replaces it in every
 * text file that spells it out. It leaves alone the old pre-2.0 name, the GitHub
 * repository URL and dist/ (run `npm run build` afterwards).
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const next = process.argv[2]
if (!next || !/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(next)) {
  console.error('usage: node scripts/set-name.mjs <new-package-name>')
  process.exit(1)
}
const current = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name

const places = [
  'package.json', 'package-lock.json', 'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'DESIGN.md',
  'docs', 'site', 'src', 'scripts', 'test', 'examples', 'e2e',
]
const text = /\.(md|json|mjs|js|ts|tsx|html|css)$/
const escaped = current.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const word = new RegExp(`(?<![-\\w])${escaped}(?![-\\w])`, 'g')

let files = 0
const visit = (path) => {
  let stat
  try { stat = statSync(path) } catch { return }
  if (stat.isDirectory()) return readdirSync(path).forEach((f) => visit(join(path, f)))
  if (!text.test(path)) return
  const before = readFileSync(path, 'utf8')
  const after = before.replace(word, next)
  if (after === before) return
  writeFileSync(path, after)
  files++
}
places.forEach((p) => visit(join(root, p)))
console.log(`${current} -> ${next} in ${files} files. Now run: npm run build`)
