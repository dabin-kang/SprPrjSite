import { DEFAULT_YOUTUBE, parseYoutubeId, normalizeChannelUrl, prepareYoutubeSettings, youtubeEmbedUrl } from './homeYoutube';

const id = 'YUH_5Hgew44';
const draft = () => ({ title: '영상', description: '', channelUrl: 'youtube.com/@말랑뮤즈',
  videos: [{ key: 1, url: 'https://youtube.com/shorts/' + id, title: '첫 영상', enabled: true }] });

test.each([
  id,
  'https://www.youtube.com/watch?v=' + id + '&t=5s',
  'https://youtu.be/' + id + '?si=abc',
  'youtube.com/shorts/' + id,
  'https://m.youtube.com/live/' + id,
  'https://www.youtube-nocookie.com/embed/' + id,
])('extracts an ID from %s', url => expect(parseYoutubeId(url)).toBe(id));

test.each([
  '', 'https://youtube.com.evil.test/watch?v=' + id, 'https://evil.test/?v=' + id,
  'https://youtube.com@evil.test/watch?v=' + id, 'https://youtube.com:444/watch?v=' + id,
  'https://youtube.com/playlist?list=abc', 'https://youtube.com/watch?v=bad', 'javascript:alert(1)',
])('rejects non-video URL %s', url => expect(parseYoutubeId(url)).toBe(''));

test('restricts channel links, removes tracking and accepts Korean handles', () => {
  expect(normalizeChannelUrl('https://youtube.com/@말랑뮤즈?si=abc')).toBe('https://youtube.com/@%EB%A7%90%EB%9E%91%EB%AE%A4%EC%A6%88');
  expect(normalizeChannelUrl('')).toBe('');
  expect(normalizeChannelUrl('https://evil.test/@abc')).toBeNull();
  expect(normalizeChannelUrl('https://youtube.com/watch?v=' + id)).toBeNull();
  expect(normalizeChannelUrl('https://youtube.com/@abc%2fredirect')).toBeNull();
});

test('serializes an ordered list of canonical IDs and visibility instead of arbitrary embed URLs', () => {
  const settings = draft();
  settings.videos.push({ key: 2, url: DEFAULT_YOUTUBE.videos[1].id, title: '둘째 영상', enabled: false });
  expect(prepareYoutubeSettings(settings).videos).toEqual([
    { id, title: '첫 영상', enabled: true },
    { id: DEFAULT_YOUTUBE.videos[1].id, title: '둘째 영상', enabled: false },
  ]);
  expect(youtubeEmbedUrl('https://evil.test')).toBe('');
  expect(youtubeEmbedUrl(id)).toBe('https://www.youtube.com/embed/' + id);
});

test('prevents duplicate, incomplete and excessive lists, permits empty lists', () => {
  const settings = draft();
  expect(() => prepareYoutubeSettings({ ...settings, videos: [...settings.videos, ...settings.videos] })).toThrow('같은 영상');
  expect(() => prepareYoutubeSettings({ ...settings, videos: [{ ...settings.videos[0], title: '' }] })).toThrow('영상 제목');
  expect(() => prepareYoutubeSettings({ ...settings, videos: Array(13).fill(settings.videos[0]) })).toThrow('최대 12개');
  expect(prepareYoutubeSettings({ ...settings, videos: [] }).videos).toEqual([]);
});
