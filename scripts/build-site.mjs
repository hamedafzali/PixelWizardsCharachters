/**
 * Build the product page into out/site: one folder that opens by double-clicking
 * index.html, or from any static host. It loads nothing from anywhere else.
 *
 * The cast, the gesture and emotion lists and the states are read from the
 * library at run time; the package name from package.json; the quick starts
 * from docs/getting-started.md, where `npm run check:docs` runs them.
 *
 * `npm run site`
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle } from './bundle.mjs'
import { markdown, escape } from './markdown.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'out', 'site')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const read = (path) => readFileSync(join(root, path), 'utf8')
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (all, k) => values[k] ?? all)
const unmarked = (html) => html.replace(/^[ \t]*<!--[\s\S]*?-->\n?/gm, '')

rmSync(out, { recursive: true, force: true })
mkdirSync(join(out, 'docs'), { recursive: true })

// --- quick starts -----------------------------------------------------------

const guide = read('docs/getting-started.md')
const sample = (heading, lang) => {
  const at = guide.indexOf(`\n## ${heading}\n`)
  if (at < 0) throw new Error(`docs/getting-started.md has no "${heading}"`)
  const next = guide.indexOf('\n## ', at + 4)
  const found = guide.slice(at, next).match(new RegExp('^```' + lang + '\\n([\\s\\S]*?)^```', 'm'))
  if (!found) throw new Error(`no ${lang} sample under "${heading}"`)
  return found[1]
}
const starts = [
  ['html', 'Plain HTML', 'Save next to node_modules and serve the folder over HTTP.', sample('Quick start: plain HTML', 'html')],
  ['react', 'React', 'React 18 or later.', sample('Quick start: React', 'tsx')],
  ['three', '3D', `Also install three: npm install ${pkg.name} three`, sample('Quick start: 3D', 'html')],
  ['ts', 'TypeScript', 'With a bundler, into an element of your page.', sample('Quick start: plain HTML', 'ts')],
]
const tabs = starts.map(([id, title], i) =>
  `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${title}</button>`).join('')
const panels = starts.map(([id, , note, code], i) =>
  `<div class="panel-code" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}"${i ? ' hidden' : ''}>` +
  `<div class="note-row"><p class="hint">${escape(note)}</p><button type="button" class="copy" data-copy="code-${id}">Copy</button></div>` +
  `<pre tabindex="0"><code id="code-${id}">${escape(code)}</code></pre></div>`).join('\n  ')

// --- guides -------------------------------------------------------------------

// A guide's cast pictures are on GitHub; here they are drawn by the library.
const lib = await import(new URL('../dist/index.js', import.meta.url))
const cast = () => '<div class="cast">' + lib.CHARACTER_SLUGS.map((slug) =>
  `<figure>${lib.renderActorSVG(lib.CHARACTERS[slug], lib.defaultFrame(slug), 110, undefined, { idSuffix: 'cast' }).replace('<svg ', `<svg role="img" aria-label="${escape(lib.CHARACTERS[slug].name)}" `)}<figcaption><code>${slug}</code></figcaption></figure>`).join('') + '</div>'

const names = readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md') && f !== 'flow-export.md').sort()
const readme = read('README.md')
const listed = [...readme.matchAll(/^\| \[([^\]]+)\]\(docs\/([\w-]+)\.md\) \| (.+?) \|$/gm)].map(([, title, file, about]) => ({ title, file, about }))
const unlisted = names.filter((n) => !listed.some((l) => `${l.file}.md` === n))
if (unlisted.length) throw new Error(`README.md does not list ${unlisted.join(', ')}`)
const guides = listed.map((l) => `<li><a href="docs/${l.file}.html"><strong>${escape(l.title)}</strong>${markdown(l.about, { inline: true })}</a></li>`).join('')

const link = (url) => url
  .replace(/^(?!https?:)([\w./-]*?)\.md(#|$)/, (all, path, hash) =>
    path === '../CHANGELOG' ? 'https://github.com/hamedafzali/PixelWizardsCharachters/blob/main/CHANGELOG.md' + hash : `${path}.html${hash}`)

for (const file of names) {
  const source = read(`docs/${file}`)
    .replace(/<table>\n<tr><td[\s\S]*?<\/table>/, '{{CAST}}')
    .replace(/<p align="center">[\s\S]*?<\/p>\n(<p align="center"><sub>[\s\S]*?<\/sub><\/p>\n)?/g, '')
  const body = markdown(source, { link }).replace('<p>{{CAST}}</p>', cast)
  const title = source.match(/^# (.+)$/m)[1]
  writeFileSync(join(out, 'docs', file.replace('.md', '.html')),
    `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n` +
    `<title>${escape(title)} · ${pkg.name}</title>\n<link rel="icon" href="data:,">\n<link rel="stylesheet" href="../style.css">\n` +
    `<script src="../theme.js"></script>\n</head>\n<body>\n<header class="bar"><a class="brand" href="../index.html">${pkg.name}</a>` +
    `<nav aria-label="Sections"><a href="../index.html#try">Try it</a><a href="../index.html#guides">All guides</a></nav></header>\n` +
    `<main class="doc">\n${body}\n</main>\n</body>\n</html>\n`)
}
writeFileSync(join(out, 'theme.js'),
  `document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'\n`)

// --- the page -----------------------------------------------------------------

writeFileSync(join(out, 'index.html'), unmarked(fill(read('site/index.html'),
  { name: pkg.name, version: pkg.version, tabs, panels, guides })))
writeFileSync(join(out, 'style.css'), read('site/style.css'))
for (const [from, to] of [['site/main.js', 'main.js'], ['site/three.js', 'three-actor.js']]) {
  writeFileSync(join(out, to), await bundle(fill(read(from), { name: pkg.name }), { root, dir: join(root, 'site') }))
}
console.log(`out/site: index.html and ${names.length} guides`)
