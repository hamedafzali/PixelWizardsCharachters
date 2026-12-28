/**
 * Generate the old-name package into out/shim: every entry of this package,
 * re-exported, types included. It is generated from package.json so that the
 * two cannot list different entries.
 *
 * `node scripts/build-shim.mjs [outDir]`
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The name published up to 1.7.1. It never changes, whatever the package is called now. */
export const OLD_NAME = 'pixel-wizards-charachters'

const root = fileURLToPath(new URL('..', import.meta.url))

export function buildShim(out = join(root, 'out', 'shim')) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  if (pkg.name === OLD_NAME) throw new Error(`package.json is still named ${OLD_NAME}`)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })

  const write = (file, text) => {
    mkdirSync(dirname(join(out, file)), { recursive: true })
    writeFileSync(join(out, file), text)
  }
  const exportsMap = {}
  const types = {}
  for (const entry of Object.keys(pkg.exports)) {
    // '.' -> index, './three/core' -> three-core
    const file = entry === '.' ? 'index' : entry.slice(2).replace(/\//g, '-')
    const from = JSON.stringify(entry === '.' ? pkg.name : pkg.name + entry.slice(1))
    // No entry has a default export, so `export *` carries all of it.
    write(`${file}.js`, `export * from ${from}\n`)
    write(`${file}.d.ts`, `export * from ${from}\n`)
    exportsMap[entry] = { types: `./${file}.d.ts`, default: `./${file}.js` }
    if (entry !== '.') types[entry.slice(2)] = [`./${file}.d.ts`]
  }

  write('package.json', JSON.stringify({
    name: OLD_NAME,
    version: pkg.version,
    description: `Renamed to ${pkg.name}. This package only re-exports it.`,
    repository: pkg.repository,
    homepage: pkg.homepage,
    bugs: pkg.bugs,
    license: pkg.license,
    author: pkg.author,
    type: 'module',
    main: './index.js',
    types: './index.d.ts',
    exports: exportsMap,
    typesVersions: { '*': types },
    engines: pkg.engines,
    dependencies: { [pkg.name]: `^${pkg.version}` },
    peerDependencies: pkg.peerDependencies,
    peerDependenciesMeta: pkg.peerDependenciesMeta,
  }, null, 2) + '\n')
  write('README.md',
    `# ${OLD_NAME}\n\nThis package is now [\`${pkg.name}\`](https://www.npmjs.com/package/${pkg.name}). ` +
    `Version ${pkg.version} only re-exports it, so that existing imports keep working.\n\n` +
    `\`\`\`bash\nnpm uninstall ${OLD_NAME}\nnpm install ${pkg.name}\n\`\`\`\n\nThen change the import specifiers. ` +
    `The migration guide is in the ${pkg.name} repository, \`docs/migrating-to-2.md\`.\n`)
  copyFileSync(join(root, 'LICENSE'), join(out, 'LICENSE'))
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`shim written to ${buildShim(process.argv[2] && resolve(process.argv[2]))}`)
}
