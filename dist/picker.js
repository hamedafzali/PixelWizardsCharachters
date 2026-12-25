import { CHARACTERS, CHARACTER_SLUGS } from './characters/index.js';
import { renderActorSVG } from './render.js';
import { writeMarkup } from './csp.js';
import { defaultFrame } from './types.js';
export function characterRoster({ size = 72, emotion = 'happy', intensity = 0.8, idSuffix } = {}) {
    return CHARACTER_SLUGS.map((slug) => {
        const spec = CHARACTERS[slug];
        const own = idSuffix === undefined ? undefined : `${idSuffix}-${slug}`;
        return {
            slug,
            name: spec.name,
            svg: renderActorSVG(spec, { ...defaultFrame(slug), emotion, intensity }, size, undefined, { idSuffix: own }),
            gaits: spec.gaits ?? [],
            optsOut: spec.gestureFallback ?? [],
        };
    });
}
let pickerSeq = 0;
export function keyTarget(ev, from, count) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey)
        return null;
    switch (ev.key) {
        case 'ArrowRight':
        case 'ArrowDown': return (from + 1) % count;
        case 'ArrowLeft':
        case 'ArrowUp': return (from - 1 + count) % count;
        case 'Home': return 0;
        case 'End': return count - 1;
        default: return null;
    }
}
export function createCharacterPicker(host, { value, onSelect, className, label = 'character', ...roster } = {}) {
    const entries = characterRoster({ ...roster, idSuffix: roster.idSuffix ?? `p${++pickerSeq}` });
    let current = value && entries.some((e) => e.slug === value) ? value : entries[0].slug;
    const doc = host.ownerDocument;
    const box = doc.createElement('div');
    box.className = className ? `ca-picker ${className}` : 'ca-picker';
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-label', label);
    const buttons = new Map();
    for (const e of entries) {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'ca-picker-item';
        b.dataset.slug = e.slug;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-label', e.name);
        writeMarkup(b, `<span aria-hidden="true">${e.svg}</span><span class="ca-picker-name">${e.name}</span>`);
        b.addEventListener('click', () => {
            select(e.slug);
            onSelect?.(e.slug);
        });
        buttons.set(e.slug, b);
        box.appendChild(b);
    }
    function select(slug) {
        current = slug;
        for (const [s, b] of buttons) {
            const on = s === slug;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-checked', String(on));
            b.tabIndex = on ? 0 : -1;
        }
    }
    select(current);
    box.addEventListener('keydown', (ev) => {
        const i = keyTarget(ev, entries.findIndex((e) => e.slug === current), entries.length);
        if (i === null)
            return;
        ev.preventDefault();
        const next = entries[i].slug;
        select(next);
        buttons.get(next)?.focus();
        onSelect?.(next);
    });
    host.appendChild(box);
    return {
        setValue: select,
        get value() { return current; },
        destroy() { box.remove(); },
    };
}
