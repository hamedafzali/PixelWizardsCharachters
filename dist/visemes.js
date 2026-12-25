export const VISEMES = {
    rest: { o: 0.05, w: 1, label: 'relaxed, barely open (f v)' },
    aa: { o: 1, w: 1.12, label: 'wide open (a e i)' },
    u: { o: 0.4, w: 0.66, r: 1.45, label: 'rounded (o u w, sh ch)' },
    mbp: { o: 0, closed: true, w: 1, label: 'lips pressed shut (m b p)' },
    l: { o: 0.42, w: 1, tongue: true, label: 'half open, tongue (l n t d r s)' },
};
const PMAP = {};
const put = (letters, v) => {
    for (const c of letters)
        PMAP[c] = v;
};
put('اآأإٱ', 'aa');
put('هحعیيئ', 'l');
put('وؤ', 'u');
put('مبپ', 'mbp');
put('ف', 'rest');
put('شچژ', 'u');
put('سزصثذضظ', 'l');
put('لنتدرطكکگقغخج', 'l');
put('aei', 'aa');
put('ouw', 'u');
put('mbp', 'mbp');
put('fv', 'rest');
put('cdghjklnqrstxyz', 'l');
export function textToVisemes(text) {
    const out = [];
    for (const ch of typeof text === 'string' ? text.trim() : '') {
        if (ch === ' ') {
            out.push('rest');
            continue;
        }
        const v = PMAP[ch.toLowerCase()];
        if (v)
            out.push(v);
    }
    return out.length ? out : ['aa', 'mbp', 'aa'];
}
export { PMAP };
