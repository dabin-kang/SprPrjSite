export const MAX_HOME_VIDEOS = 12;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const VIDEO_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com']);
const CHANNEL_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

export const DEFAULT_YOUTUBE = {
  title: '영상으로 만나는 말랑뮤즈',
  description: '말랑뮤즈의 작업과 이야기를 영상으로 만나보세요.',
  channelUrl: 'https://www.youtube.com/@Bangmoon_bookstore',
  videos: [
    { id: 'YUH_5Hgew44', title: '영상 01', enabled: true },
    { id: '5zVFVevvXbQ', title: '영상 02', enabled: true },
    { id: 'fDubY-AAg0o', title: '영상 03', enabled: true },
  ],
};

export function parseYoutubeId(input) {
  const value = String(input || '').trim();
  if (VIDEO_ID.test(value)) return value;
  if (!value || /[\\\s]/.test(value)) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const path = url.pathname.split('/').filter(Boolean);
    let id = '';
    if (url.hostname === 'youtu.be' && path.length === 1) id = path[0];
    else if (VIDEO_HOSTS.has(url.hostname)) {
      if (path.length === 1 && path[0] === 'watch') id = url.searchParams.get('v') || '';
      else if (path.length === 2 && ['shorts', 'embed', 'live', 'v'].includes(path[0])) id = path[1];
    }
    return VIDEO_ID.test(id) ? id : '';
  } catch {
    return '';
  }
}

export function normalizeChannelUrl(input) {
  const value = String(input || '').trim();
  if (!value) return '';
  if (/[\\\s]/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !CHANNEL_HOSTS.has(url.hostname)) return null;
    if (!/^\/(?:@[^/\s]+|(?:channel|c|user)\/[^/\s]+)\/?$/.test(decodeURIComponent(url.pathname))) return null;
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

export function youtubeWatchUrl(id) {
  return VIDEO_ID.test(id || '') ? 'https://www.youtube.com/watch?v=' + id : '';
}

export function youtubeEmbedUrl(id) {
  return VIDEO_ID.test(id || '') ? 'https://www.youtube.com/embed/' + id : '';
}

export function youtubeThumbnailUrl(id) {
  return VIDEO_ID.test(id || '') ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '';
}

export function prepareYoutubeSettings(draft) {
  const title = draft.title.trim();
  const description = draft.description.trim();
  const channelUrl = normalizeChannelUrl(draft.channelUrl);
  const invalidText = (value, max) => value.length > max || Array.from(value).some(character => { const code = character.charCodeAt(0); return code < 32 || (code >= 127 && code <= 159); });
  if (!title || invalidText(title, 100)) throw new Error('영역 제목은 1~100자로 입력해 주세요.');
  if (invalidText(description, 300)) throw new Error('영역 설명은 300자까지 입력해 주세요.');
  if (channelUrl === null || channelUrl.length > 500) throw new Error('올바른 유튜브 채널 주소를 입력해 주세요.');
  if (draft.videos.length > MAX_HOME_VIDEOS) throw new Error('최대 12개 영상까지 등록할 수 있습니다.');
  const ids = new Set();
  const videos = draft.videos.map((video, index) => {
    const id = parseYoutubeId(video.url);
    const videoTitle = video.title.trim();
    if (!id) throw new Error(`${index + 1}번째 영상의 유튜브 주소를 확인해 주세요.`);
    if (!videoTitle || invalidText(videoTitle, 150)) throw new Error(`${index + 1}번째 영상 제목은 1~150자로 입력해 주세요.`);
    if (ids.has(id)) throw new Error('같은 영상은 한 번만 등록할 수 있습니다.');
    ids.add(id);
    return { id, title: videoTitle, enabled: video.enabled };
  });
  return { title, description, channelUrl, videos };
}
