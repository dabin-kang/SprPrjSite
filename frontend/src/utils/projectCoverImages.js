import { attachmentExtension, MAX_ATTACHMENT_BYTES, validateAttachment } from './projectAttachments';
import { sanitizeRichContent, safeRichUrl } from './sanitizeRichContent';

export const COVER_SLUG = 'ydimage';
export const isCoverImageProject = project => project?.slug === COVER_SLUG;
export const COVER_MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
export const COVER_ACCEPT = '.jpg,.jpeg,.png';
export const coverPeriod = item => `${item.coverYear}년 ${item.coverMonth}월`;
export const monthKey = item => `${item.coverYear}-${String(item.coverMonth).padStart(2, '0')}`;

export function validateCoverFile(file) {
  if (!file || !file.size || file.size > MAX_ATTACHMENT_BYTES) return '이미지는 10MB 이하로 등록해 주세요.';
  if (!COVER_ACCEPT.split(',').includes(attachmentExtension(file.name))) return 'JPG 또는 PNG 이미지를 선택해 주세요.';
  return validateAttachment(file);
}

// Existing dated article sections remain intact. Only a clearly labelled year/month
// and exactly one safe image are eligible for legacy display; never guess a date.
export function getLegacyCovers(project, resolveImage = safeRichUrl) {
  if (!isCoverImageProject(project)) return [];
  const items = new Map();
  const ambiguous = new Set();
  for (const section of project.sections || []) {
    const match = String(section.title || '').match(/^\s*(\d{4})\s*년\s*(\d{1,2})\s*월(?:\s|$|[^\d])/);
    if (!match) continue;
    const coverYear = Number(match[1]), coverMonth = Number(match[2]);
    if (coverYear < 1900 || coverYear > 2100 || coverMonth < 1 || coverMonth > 12) continue;
    const html = new DOMParser().parseFromString(sanitizeRichContent(section.content || ''), 'text/html');
    const urls = new Set([
      ...Array.from(html.querySelectorAll('img'), img => safeRichUrl(img.getAttribute('src'), { image: true })),
      ...(section.images || []).map(img => safeRichUrl(resolveImage(img.imageUrl), { image: true })),
    ].filter(Boolean));
    if (urls.size !== 1) continue;
    const url = [...urls][0];
    const extension = new URL(url, window.location.origin).pathname.match(/\.(jpe?g|png|webp|gif)$/i)?.[0]?.toLowerCase() || '.jpg';
    const item = { coverYear, coverMonth, legacy: true, url,
      coverId: `legacy-${coverYear}-${coverMonth}`, fileName: `대문이미지-${coverYear}-${String(coverMonth).padStart(2, '0')}${extension}` };
    const key = monthKey(item);
    if (items.has(key)) ambiguous.add(key);
    items.set(key, item);
  }
  return [...items.entries()].filter(([key]) => !ambiguous.has(key)).map(([, item]) => item);
}

export function mergeCovers(saved = [], legacy = []) {
  const items = new Map(legacy.map(item => [monthKey(item), item]));
  for (const item of saved) items.set(monthKey(item), item);
  return [...items.values()].sort((a, b) => b.coverYear - a.coverYear || b.coverMonth - a.coverMonth);
}

export function filterCovers(items, year, month) {
  return items.filter(item => (!year || item.coverYear === Number(year)) && (!month || item.coverMonth === Number(month)));
}

export async function fetchLegacyCover(item) {
  const response = await fetch(item.url, { credentials: 'omit' });
  if (!response.ok) throw new Error('기존 이미지를 불러오지 못했습니다.');
  const blob = await response.blob();
  if (!blob.size || !blob.type.startsWith('image/')) throw new Error('원본 이미지 파일을 확인해 주세요.');
  return blob;
}
