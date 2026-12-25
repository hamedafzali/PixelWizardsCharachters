import { FULL, PMAP } from './visemes.js';
export function cuesFromWords(words, options) {
    const map = options?.full ? FULL : PMAP;
    const out = [];
    for (const { word, start, end } of words) {
        const shapes = [];
        for (const ch of word) {
            const v = map[ch.toLowerCase()];
            if (v)
                shapes.push(v);
        }
        const per = (end - start) / shapes.length;
        shapes.forEach((viseme, i) => out.push({ t: start + i * per, viseme }));
        out.push({ t: end, viseme: 'rest' });
    }
    return out.sort((a, b) => a.t - b.t);
}
export function cuesFromCharacters(alignment, options) {
    const map = options?.full ? FULL : PMAP;
    const out = [];
    alignment.characters.forEach((ch, i) => {
        const t = alignment.character_start_times_seconds[i];
        const viseme = map[ch.toLowerCase()] ?? (/[\s.,!?;:،؛؟]/.test(ch) ? 'rest' : undefined);
        if (viseme)
            out.push({ t, viseme });
    });
    const end = alignment.character_end_times_seconds[alignment.characters.length - 1];
    if (end !== undefined)
        out.push({ t: end, viseme: 'rest' });
    return out;
}
const AZURE = [
    'rest', 'aa', 'aa', 'u', 'l', 'l', 'l', 'u', 'u', 'aa', 'u', 'aa', 'l', 'l', 'l', 'l', 'u', 'l', 'rest', 'l', 'l', 'mbp',
];
const AZURE_FULL = [
    'rest', 'aa', 'aa', 'o', 'e', 'l', 'i', 'u', 'o', 'aa', 'o', 'aa', 'l', 'l', 'l', 's', 'sh', 'l', 'fv', 'l', 'l', 'mbp',
];
export function cuesFromAzure(events, options) {
    const table = options?.full ? AZURE_FULL : AZURE;
    return events.map((e) => ({ t: e.audioOffset / 1e7, viseme: table[e.visemeId] ?? 'rest' }));
}
const POLLY = {
    p: 'mbp', t: 'l', S: 'u', T: 'l', f: 'rest', k: 'l', i: 'l', r: 'l', s: 'l', u: 'u',
    '@': 'aa', a: 'aa', e: 'l', E: 'aa', o: 'u', O: 'u', sil: 'rest',
};
const POLLY_FULL = {
    p: 'mbp', t: 'l', S: 'sh', T: 'l', f: 'fv', k: 'l', i: 'i', r: 'l', s: 's', u: 'u',
    '@': 'aa', a: 'aa', e: 'e', E: 'aa', o: 'o', O: 'o', sil: 'rest',
};
export function cuesFromPolly(marks, options) {
    const table = options?.full ? POLLY_FULL : POLLY;
    const list = typeof marks === 'string'
        ? marks.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l))
        : marks;
    return list.filter((m) => m.type === 'viseme').map((m) => ({ t: m.time / 1000, viseme: table[m.value] ?? 'l' }));
}
