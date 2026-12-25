const blocked = new WeakMap();
export function inlineStylesBlocked(doc) {
    let b = blocked.get(doc);
    if (b === undefined) {
        const probe = doc.createElement('style');
        probe.textContent = 'x{}';
        (doc.head ?? doc.documentElement).appendChild(probe);
        b = probe.sheet === null;
        probe.remove();
        blocked.set(doc, b);
    }
    return b;
}
export function writeMarkup(el, markup) {
    if (!inlineStylesBlocked(el.ownerDocument)) {
        el.innerHTML = markup;
        return;
    }
    el.innerHTML = markup.split(' style="').join(' data-ca-style="');
    for (const n of Array.from(el.querySelectorAll('[data-ca-style]'))) {
        n.style.cssText = n.getAttribute('data-ca-style');
        n.removeAttribute('data-ca-style');
    }
}
export function adoptStyles(root) {
    if (!inlineStylesBlocked(root.ownerDocument))
        return;
    for (const n of Array.from(root.querySelectorAll('[style]'))) {
        n.style.cssText = n.getAttribute('style');
    }
}
