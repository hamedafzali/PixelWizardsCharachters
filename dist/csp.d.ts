/**
 * Strict Content-Security-Policy support (`style-src 'self'`, no
 * `'unsafe-inline'`). Such a policy blocks `<style>` elements and `style="…"`
 * attributes in parsed markup, but not the CSSOM: constructed stylesheets and
 * `element.style` still work. So that is what is used when, and only when, the
 * policy is in force.
 */
/** Whether this document's policy blocks inline styles. Probed once per document. */
export declare function inlineStylesBlocked(doc: Document): boolean;
/** `el.innerHTML = markup`, with the markup's `style` attributes applied through the CSSOM if need be. */
export declare function writeMarkup(el: Element, markup: string): void;
/** Apply the `style` attributes of markup already in the page (server-rendered), which the policy refused. */
export declare function adoptStyles(root: Element): void;
//# sourceMappingURL=csp.d.ts.map