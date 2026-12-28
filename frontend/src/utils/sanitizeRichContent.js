const ALLOWED_TAGS = new Set([
  'p', 'div', 'br', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
  'h1', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'img', 'a', 'hr',
  'code', 'pre', 'sub', 'sup', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'iframe',
]);

const BLOCKED_TAGS = new Set([
  'script', 'style', 'object', 'embed', 'svg', 'math', 'template', 'noscript',
  'form', 'input', 'textarea', 'button', 'select', 'video', 'audio', 'link', 'meta',
]);

export const EDITOR_FONTS = [
  { label: '기본', value: 'sans-serif' },
  { label: '고딕', value: 'Arial, sans-serif' },
  { label: '명조', value: 'Georgia, serif' },
  { label: '모노', value: 'monospace' },
];

const allowedFonts = new Set(EDITOR_FONTS.map(({ value }) => value.toLowerCase()));
const colorPattern = /^(?:#[0-9a-f]{3}(?:[0-9a-f]{3})?|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?))?\s*\)|transparent)$/i;

export function safeRichUrl(value, { image = false } = {}) {
  const source = typeof value === 'string' ? value.trim() : '';
  if (!source || /[\u0000-\u0020\u007f\\]/.test(source)) return '';
  if (/^\/(?!\/)/.test(source)) return source;
  if (!image && /^#[\w-]+$/.test(source)) return source;
  try {
    const url = new URL(source);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}

// Accept only actual YouTube watch/share URLs and canonical, privacy-enhanced embeds.
export function getYouTubeEmbedUrl(value) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    let id = '';
    if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/)?.[1] || '';
    }
    if (url.hostname === 'www.youtube-nocookie.com') {
      id = url.pathname.match(/^\/embed\/([\w-]+)$/)?.[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : '';
  } catch {
    return '';
  }
}

function numericStyle(value, unit, min, max) {
  const match = value.match(/^(-?\d+(?:\.\d+)?)(px|%|em)?$/);
  return match && (match[2] || '') === unit && Number(match[1]) >= min && Number(match[1]) <= max;
}

function getAllowedStyle(element, tag) {
  const result = [];
  const style = element.style;
  const add = (property, predicate) => {
    const value = style.getPropertyValue(property).trim().toLowerCase();
    if (value && predicate(value)) result.push(property + ':' + value);
  };
  add('font-size', v => numericStyle(v, 'px', 8, 56));
  add('font-weight', v => /^(?:normal|bold|[4-9]00)$/.test(v));
  add('font-style', v => /^(?:normal|italic|oblique)$/.test(v));
  add('font-family', v => allowedFonts.has(v.replace(/["']/g, '')));
  add('letter-spacing', v => v === 'normal' || numericStyle(v, 'px', -2, 10));
  add('line-height', v => numericStyle(v, '', 1, 3));
  add('color', v => colorPattern.test(v));
  add('background-color', v => colorPattern.test(v));
  add('text-align', v => /^(?:left|center|right|justify|start|end)$/.test(v));
  add('text-decoration-line', v => /^(?:none|underline|line-through|underline line-through|line-through underline)$/.test(v));
  add('text-decoration', v => /^(?:none|underline|line-through|underline line-through|line-through underline)$/.test(v));
  add('margin-left', v => numericStyle(v, 'px', 0, 160) || (tag === 'img' && v === 'auto'));
  add('padding-left', v => numericStyle(v, 'px', 0, 160));
  if (tag === 'img') {
    add('width', v => numericStyle(v, '%', 10, 100) || numericStyle(v, 'px', 40, 1600));
    add('margin-right', v => v === 'auto' || v === '0px');
  }
  return result.join(';');
}

function safeSpan(source, attr, max) {
  const number = Number(source.getAttribute(attr));
  return Number.isInteger(number) && number >= 1 && number <= max ? String(number) : '';
}

function appendSanitizedNode(sourceNode, targetParent, documentNode) {
  if (sourceNode.nodeType === 3) {
    targetParent.appendChild(documentNode.createTextNode(sourceNode.nodeValue || ''));
    return;
  }
  if (sourceNode.nodeType !== 1 || sourceNode.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
  let tagName = sourceNode.tagName.toLowerCase();
  if (BLOCKED_TAGS.has(tagName)) return;

  // Older browser-generated rich text uses <font>; normalize it.
  if (tagName === 'font') tagName = 'span';
  if (!ALLOWED_TAGS.has(tagName)) {
    Array.from(sourceNode.childNodes).forEach(child => appendSanitizedNode(child, targetParent, documentNode));
    return;
  }

  const safeElement = documentNode.createElement(tagName);
  if (tagName === 'img') {
    const source = safeRichUrl(sourceNode.getAttribute('src'), { image: true });
    if (!source) return;
    safeElement.setAttribute('src', source);
    safeElement.setAttribute('alt', (sourceNode.getAttribute('alt') || '').slice(0, 300));
  } else if (tagName === 'iframe') {
    const source = getYouTubeEmbedUrl(sourceNode.getAttribute('src') || '');
    if (!source || sourceNode.getAttribute('src') !== source) return;
    safeElement.setAttribute('src', source);
    safeElement.setAttribute('title', 'YouTube 동영상');
    safeElement.setAttribute('loading', 'lazy');
    safeElement.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    safeElement.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    safeElement.setAttribute('allowfullscreen', '');
    targetParent.appendChild(safeElement);
    return;
  } else if (tagName === 'a') {
    const href = safeRichUrl(sourceNode.getAttribute('href'));
    if (href) {
      safeElement.setAttribute('href', href);
      safeElement.setAttribute('target', '_blank');
      safeElement.setAttribute('rel', 'noopener noreferrer');
    }
  } else if (tagName === 'td' || tagName === 'th') {
    for (const attr of ['colspan', 'rowspan']) {
      const value = safeSpan(sourceNode, attr, 20);
      if (value) safeElement.setAttribute(attr, value);
    }
  } else if (tagName === 'ol') {
    const start = safeSpan(sourceNode, 'start', 9999);
    if (start) safeElement.setAttribute('start', start);
  } else if (tagName === 'ul' && sourceNode.getAttribute('data-checklist') === 'true') {
    safeElement.setAttribute('data-checklist', 'true');
  } else if (tagName === 'li' && ['true', 'false'].includes(sourceNode.getAttribute('data-checked'))) {
    safeElement.setAttribute('data-checked', sourceNode.getAttribute('data-checked'));
  } else if (tagName === 'div' && sourceNode.getAttribute('data-callout') === 'true') {
    safeElement.setAttribute('data-callout', 'true');
  }

  const safeStyle = getAllowedStyle(sourceNode, tagName);
  if (safeStyle) safeElement.setAttribute('style', safeStyle);
  if (sourceNode.tagName.toLowerCase() === 'font') {
    const color = sourceNode.getAttribute('color') || '';
    if (colorPattern.test(color)) safeElement.style.color = color;
    const face = (sourceNode.getAttribute('face') || '').toLowerCase();
    if (allowedFonts.has(face)) safeElement.style.fontFamily = face;
    const size = { 1: '12px', 2: '14px', 3: '16px', 4: '18px', 5: '24px', 6: '32px', 7: '48px' }[sourceNode.getAttribute('size')];
    if (size) safeElement.style.fontSize = size;
  }
  Array.from(sourceNode.childNodes).forEach(child => appendSanitizedNode(child, safeElement, documentNode));
  targetParent.appendChild(safeElement);
}

export function sanitizeRichContent(content) {
  if (typeof content !== 'string' || !content) return '';
  const parsedDocument = new DOMParser().parseFromString(content, 'text/html');
  const sanitizedContainer = parsedDocument.createElement('div');
  Array.from(parsedDocument.body.childNodes).forEach(node => appendSanitizedNode(node, sanitizedContainer, parsedDocument));
  return sanitizedContainer.innerHTML;
}
