/**
 * Build the folder to send to beta testers into out/beta: the packed library,
 * their guide and feedback form, and the documentation, which the package
 * itself does not carry. It works before anything is on npm or GitHub, so links
 * and pictures that point at the repository are turned into local ones.
 *
 * `npm run beta`
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const name = `${pkg.name}-${pkg.version}`
const parent = join(root, 'out', 'beta')
const out = join(parent, name)
rmSync(parent, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

for (const f of ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'DESIGN.md', 'LICENSE', 'docs', 'beta']) {
  cpSync(join(root, f), join(out, f), { recursive: true, filter: (p) => !p.endsWith('.DS_Store') })
}
execFileSync('npm', ['pack', '--ignore-scripts', '--silent', `--pack-destination=${join(out, 'beta')}`], { cwd: root })

const repo = pkg.homepage.replace(/^https:\/\/github\.com\/|#.*$/g, '')
const online = new RegExp(`https://(?:raw\\.githubusercontent\\.com/${repo}/main|github\\.com/${repo}/blob/main)/`, 'g')
const problems = []
for (const f of readdirSync(out, { recursive: true }).filter((p) => p.endsWith('.md'))) {
  const file = join(out, f)
  const up = relative(dirname(file), out)
  const text = readFileSync(file, 'utf8').replace(online, up ? `${up}/` : '')
  writeFileSync(file, text)
  const prose = text.replace(/^```[\s\S]*?^```/gm, '')
  for (const [, a, b] of prose.matchAll(/\]\(([^)\s#]+)[^)]*\)|src="([^"]+)"/g)) {
    const url = a ?? b
    if (!/^[a-z]+:/i.test(url) && !existsSync(join(dirname(file), url))) problems.push(`${f}: broken link ${url}`)
  }
}
if (!existsSync(join(out, 'beta', `${name}.tgz`))) problems.push(`no ${name}.tgz`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
execFileSync('zip', ['-qr', `${name}-kit.zip`, name], { cwd: parent })
console.log(`beta kit written to ${join(parent, `${name}-kit.zip`)}; testers start at beta/TESTING.md`)
