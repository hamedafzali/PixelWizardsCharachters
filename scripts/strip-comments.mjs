// The second half of `npm run build`: comments come out of the built JavaScript,
// where they were a third of its size, and stay in the `.d.ts` files, where an
// editor reads them. Nothing is minified or renamed, so stack traces stay
// readable. `tsc --removeComments` cannot do this: it strips the .d.ts too, and
// the `/* @__PURE__ */` marks that bundlers tree-shake by.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** Comments that tools or licences need. */
const KEEP = /^\/\*!|[@#]__[A-Z_]+__|@license|@preserve|@vite-ignore|webpack[A-Z]/

/**
 * `source` without its comments. The ranges come from the parser, not a search,
 * so `//` inside a string, template or regular expression is left alone.
 */
export function stripComments(source) {
  const file = ts.createSourceFile('x.js', source, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
  const found = new Map()
  const note = (ranges) => { for (const r of ranges ?? []) found.set(r.pos, r) }
  const visit = (node) => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return
    // JSX text is not trivia; tsc has compiled any away before this runs.
    note(ts.getLeadingCommentRanges(source, node.pos))
    note(ts.getTrailingCommentRanges(source, node.pos))
    note(ts.getTrailingCommentRanges(source, node.end))
    for (const child of node.getChildren(file)) visit(child)
  }
  visit(file)

  let out = ''
  let from = 0
  for (const { pos, end } of [...found.values()].sort((a, b) => a.pos - b.pos)) {
    const text = source.slice(pos, end)
    if (KEEP.test(text)) continue
    let start = pos
    let stop = end
    let gap = ''
    while (start > from && (source[start - 1] === ' ' || source[start - 1] === '\t')) start--
    const opens = start === 0 || source[start - 1] === '\n'
    const after = /^[ \t]*(\r?\n|$)/.exec(source.slice(end))
    if (opens && after) stop = end + after[0].length // the line held nothing else
    else if (!after) {
      // Between two tokens: keep them apart, and keep any line break, which may
      // be what ends a statement.
      start = pos
      gap = text.includes('\n') ? '\n' : /\s/.test(source[pos - 1] ?? ' ') || /\s/.test(source[end] ?? ' ') ? '' : ' '
    }
    out += source.slice(from, start) + gap
    from = stop
  }
  return out + source.slice(from)
}

export function stripDir(dir) {
  for (const d of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!d.isFile() || !d.name.endsWith('.js')) continue
    const path = join(d.parentPath ?? d.path, d.name)
    writeFileSync(path, stripComments(readFileSync(path, 'utf8')))
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) stripDir(process.argv[2] ?? 'dist')
