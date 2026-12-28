/**
 * The part of Markdown that this repository's guides use: headings, paragraphs,
 * fenced code, tables, lists, links, bold, italics and inline code.
 */
export const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-')

function spans(text, link) {
  const code = []
  let s = text.replace(/`([^`]+)`/g, (_, c) => `\0${code.push(`<code>${escape(c)}</code>`) - 1}\0`)
  s = escape(s)
    .replace(/\[((?:[^\]\0]|\0\d+\0)+)\]\(([^)\s]+)\)/g, (_, label, url) => `<a href="${link(url)}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?![\w*])/g, '$1<em>$2</em>')
  return s.replace(/\0(\d+)\0/g, (_, i) => code[i])
}

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))

export function markdown(source, { inline = false, link = (url) => url } = {}) {
  const span = (s) => spans(s, link)
  if (inline) return span(source)
  const lines = source.replace(/<!--[\s\S]*?-->/g, '').split('\n')
  const out = []
  const starts = /^(#{1,6} |```|\||- |\d+\. )/
  for (let i = 0; i < lines.length;) {
    const line = lines[i]
    let m
    if (!line.trim()) i++
    else if ((m = line.match(/^```(\w*)/))) {
      const body = []
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i])
      i++
      out.push(`<pre tabindex="0"><code class="language-${m[1]}">${escape(body.join('\n'))}</code></pre>`)
    } else if ((m = line.match(/^(#{1,6}) (.+)$/))) {
      out.push(`<h${m[1].length} id="${slug(m[2])}">${span(m[2])}</h${m[1].length}>`)
      i++
    } else if (line.startsWith('|')) {
      const rows = []
      while (lines[i]?.startsWith('|')) rows.push(cells(lines[i++]))
      const [head, , ...body] = rows
      out.push('<div class="scroll"><table><thead><tr>' + head.map((c) => `<th scope="col">${span(c)}</th>`).join('') +
        '</tr></thead><tbody>' + body.map((r) => `<tr>${r.map((c) => `<td>${span(c)}</td>`).join('')}</tr>`).join('') +
        '</tbody></table></div>')
    } else if ((m = line.match(/^(- |\d+\. )/))) {
      const tag = m[1] === '- ' ? 'ul' : 'ol'
      const items = []
      while (i < lines.length && /^(- |\d+\. |  )/.test(lines[i])) {
        if (/^(- |\d+\. )/.test(lines[i])) items.push(lines[i].replace(/^(- |\d+\. )/, ''))
        else items[items.length - 1] += ' ' + lines[i].trim()
        i++
      }
      out.push(`<${tag}>${items.map((t) => `<li>${span(t)}</li>`).join('')}</${tag}>`)
    } else {
      const text = [line]
      for (i++; i < lines.length && lines[i].trim() && !starts.test(lines[i]); i++) text.push(lines[i])
      out.push(`<p>${span(text.join(' '))}</p>`)
    }
  }
  return out.join('\n')
}
