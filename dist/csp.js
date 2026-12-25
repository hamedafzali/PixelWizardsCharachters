/**
 * Strict Content-Security-Policy support (`style-src 'self'`, no
 * `'unsafe-inline'`). Such a policy blocks `<style>` elements and `style="…"`
 * attributes in parsed markup, but not the CSSOM: constructed stylesheets and
 * `element.style` still work. So that is what is used when, and only when, the
 * policy is in force.
 */
const blocked = new WeakMap();
/** Whether this document's policy blocks inline styles. Probed once per document. */
export function inlineStylesBlocked(doc) {
    let b = blocked.get(doc);
    if (b === undefined) {
        const probe = doc.createElement('style');
        probe.textContent = 'x{}';
        (doc.head ?? doc.documentElement).appendChild(probe);
        // A refused <style> is in the tree but has no stylesheet.
        b = probe.sheet === null;
        probe.remove();
        blocked.set(doc, b);
    }
    return b;
}
/** `el.innerHTML = markup`, with the markup's `style` attributes applied through the CSSOM if need be. */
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
/** Apply the `style` attributes of markup already in the page (server-rendered), which the policy refused. */
export function adoptStyles(root) {
    if (!inlineStylesBlocked(root.ownerDocument))
        return;
    for (const n of Array.from(root.querySelectorAll('[style]'))) {
        n.style.cssText = n.getAttribute('style');
    }
}
//# sourceMappingURL=csp.js.map