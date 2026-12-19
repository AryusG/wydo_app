/**
 * Lesson text is stored as a small, safe subset of HTML. Anything outside the
 * allow-list is dropped when saving and when showing it.
 */
const allowed = new Set(['P', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'S', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG', 'HR', 'BR', 'CODE', 'PRE', 'DIV', 'SPAN']);

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const clean = (node: Element) => {
    for (const child of [...node.children]) {
      if (!allowed.has(child.tagName)) {
        // Keep the words, lose the wrapper (or the whole thing for scripts and styles).
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(child.tagName)) child.remove();
        else child.replaceWith(...child.childNodes);
        continue;
      }
      for (const attr of [...child.attributes]) {
        const keep =
          (child.tagName === 'A' && attr.name === 'href' && /^https?:\/\//i.test(attr.value)) ||
          (child.tagName === 'IMG' && attr.name === 'src' && /^(https:\/\/|data:image\/)/i.test(attr.value)) ||
          (child.tagName === 'IMG' && attr.name === 'alt');
        if (!keep) child.removeAttribute(attr.name);
      }
      if (child.tagName === 'A') {
        child.setAttribute('target', '_blank');
        child.setAttribute('rel', 'noopener noreferrer');
      }
      clean(child);
    }
  };
  clean(doc.body);
  return doc.body.innerHTML;
}

/** The first bit of plain text, for short descriptions in lists. */
export function plainText(html: string, max = 90): string {
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function isEmptyHtml(html: string): boolean {
  return !plainText(html) && !/<img/i.test(html);
}
