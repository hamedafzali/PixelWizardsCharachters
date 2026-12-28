/**
 * Bundle one browser script with rollup, for the docs check and the product
 * page. Handles TypeScript (types are dropped), the package's own name, and
 * the CommonJS builds that React ships.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import { rollup } from 'rollup'
import ts from 'typescript'

const CJS = /node_modules\/(react|react-dom|scheduler)\//

/** `import` for React's CommonJS files, without a plugin the repository does not have. */
function commonjs(root) {
  const require = createRequire(join(root, 'package.json'))
  const facade = '\0esm:'
  return {
    name: 'react-commonjs',
    resolveId(source, importer) {
      if (!/^(react|react-dom|scheduler)($|\/)/.test(source)) return null
      const file = require.resolve(source)
      return importer?.startsWith(facade) || (importer && CJS.test(importer)) ? file : facade + file
    },
    load(id) {
      if (!id.startsWith(facade)) return null
      const file = id.slice(facade.length)
      const keys = Object.keys(require(file)).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default')
      return `import m from ${JSON.stringify(file)}\nexport default m\n${keys.map((k) => `export const ${k} = m.${k}`).join('\n')}\n`
    },
    transform(code, id) {
      if (id.startsWith('\0') || !CJS.test(id)) return null
      const needs = [...new Set([...code.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]))]
      return {
        code:
          needs.map((n, i) => `import __cjs${i} from ${JSON.stringify(n)}\n`).join('') +
          `const module = { exports: {} }; const exports = module.exports\n` +
          `const require = (n) => ({ ${needs.map((n, i) => `${JSON.stringify(n)}: __cjs${i}`).join(', ')} })[n]\n` +
          `;(function () {\n${code}\n})()\nexport default module.exports\n`,
        map: null,
      }
    },
  }
}

/**
 * @param source the entry, as text
 * @param loader 'ts', 'tsx' or 'js'
 * @param format 'iife' (the default): one self-contained classic script, which
 *   also runs from file://. 'es' for an entry that uses top-level await.
 */
export async function bundle(source, { root, loader = 'js', dir = root, format = 'iife' } = {}) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const entry = join(dir, `__entry.${loader}`)
  const own = new Map(Object.entries(pkg.exports).map(([e, v]) => [e === '.' ? pkg.name : pkg.name + e.slice(1), join(root, v.default)]))
  const warnings = []
  const build = await rollup({
    input: entry,
    onwarn: (w) => { if (w.code === 'UNRESOLVED_IMPORT') warnings.push(w.message) },
    plugins: [
      {
        name: 'entry',
        resolveId: (id) => (id === entry ? entry : own.get(id) ?? null),
        load: (id) => (id === entry ? source : null),
        transform(code, id) {
          if (id === entry && loader !== 'js') {
            return ts.transpileModule(code, {
              fileName: id,
              compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
            }).outputText
          }
          return code.includes('process.env.NODE_ENV')
            ? { code: code.replaceAll('process.env.NODE_ENV', '"production"'), map: null }
            : null
        },
      },
      commonjs(root),
      nodeResolve({ browser: true }),
    ],
  })
  if (warnings.length) throw new Error(warnings.join('\n'))
  const { output } = await build.generate({ format, inlineDynamicImports: true })
  await build.close()
  return output[0].code
}
