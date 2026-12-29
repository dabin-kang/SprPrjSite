import { getPublicStorageUrl } from '../../hooks/useSignedUrl';

export const MAX_BANNER_SLIDES = 10;
export const DEFAULT_BANNER = {
  title: '말랑뮤즈.',
  description: '창의적인 아이디어와 이야기를\n새로운 경험으로 만들어갑니다.',
  slides: [
    { type: 'IMAGE', source: 'STORAGE', mediaPath: 'KakaoTalk_2026_bs.jpg', alt: '말랑뮤즈 메인 사진 1', title: '', description: '', enabled: true },
    { type: 'IMAGE', source: 'STORAGE', mediaPath: 'spr_home/captured-image-1749302385996.jpg', alt: '말랑뮤즈 메인 사진 2', title: '', description: '', enabled: true },
    { type: 'IMAGE', source: 'STORAGE', mediaPath: '20260927_215436(0).jpg', alt: '말랑뮤즈 메인 사진 3', title: '', description: '', enabled: true },
  ],
};
export const emptySlide = () => ({ type: 'IMAGE', source: 'STORAGE', mediaPath: '', alt: '', title: '', description: '', enabled: true });

export function mediaUrl(slide) {
  const path = slide?.mediaPath?.trim();
  if (!path || path.includes('\\') || Array.from(path).some(ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) return '';
  if (slide.source === 'URL') {
    try {
      const parsed = new URL(path);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
    } catch { /* Invalid URL; the form will explain it. */ }
    return '';
  }
  if (slide.source !== 'STORAGE' || /[:?#%]/.test(path) || path.split('/').some(part => !part.trim() || part === '.' || part === '..')) return '';
  return getPublicStorageUrl(path) || '';
}

export function validateBanner(banner) {
  if (!banner?.title?.trim()) return '메인 제목을 입력해 주세요.';
  if (!Array.isArray(banner.slides) || banner.slides.length > MAX_BANNER_SLIDES) return '미디어는 최대 10개까지 등록할 수 있습니다.';
  const invalid = banner.slides.findIndex(slide => !mediaUrl(slide));
  if (invalid !== -1) return `${invalid + 1}번째 미디어의 파일 또는 HTTPS 주소를 선택해 주세요.`;
  return '';
}
