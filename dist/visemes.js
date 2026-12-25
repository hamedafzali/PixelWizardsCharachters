export const VISEMES = {
    rest: { o: 0.05, w: 1, label: 'relaxed, barely open (f v)' },
    aa: { o: 1, w: 1.12, label: 'wide open (a e i)' },
    u: { o: 0.4, w: 0.66, r: 1.45, label: 'rounded (o u w, sh ch)' },
    mbp: { o: 0, closed: true, w: 1, label: 'lips pressed shut (m b p)' },
    l: { o: 0.42, w: 1, tongue: true, label: 'half open, tongue (l n t d r s)' },
    e: { o: 0.55, w: 1.18, label: 'spread, half open, both rows of teeth (e)', as: 'l', form: 'e' },
    i: { o: 0.24, w: 1.3, label: 'spread and narrow (i y)', as: 'l', form: 'i' },
    o: { o: 0.72, w: 0.8, r: 1.15, label: 'round and open (o)', as: 'u', form: 'o' },
    fv: { o: 0.2, w: 0.96, label: 'top teeth on lower lip (f v)', as: 'rest', form: 'fv' },
    s: { o: 0.17, w: 1.1, label: 'teeth together (s z)', as: 'l', form: 's' },
    sh: { o: 0.4, w: 0.7, r: 1.2, label: 'flared lips (sh ch zh)', as: 'u', form: 'sh' },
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
const FULL = { ...PMAP };
const own = (letters, v) => {
    for (const c of letters)
        FULL[c] = v;
};
own('یيئi', 'i');
own('هحعe', 'e');
own('o', 'o');
own('فfv', 'fv');
own('شچژ', 'sh');
own('سزصثذضظszcx', 's');
own('y', 'i');
export function textToVisemes(text, options) {
    const map = options?.full ? FULL : PMAP;
    const out = [];
    for (const ch of typeof text === 'string' ? text.trim() : '') {
        if (ch === ' ') {
            out.push('rest');
            continue;
        }
        const v = map[ch.toLowerCase()];
        if (v)
            out.push(v);
    }
    return out.length ? out : ['aa', 'mbp', 'aa'];
}
export { PMAP, FULL };
