import { getLegacyCovers, mergeCovers, filterCovers, isCoverImageProject, validateCoverFile } from './projectCoverImages';

const cover = { slug: 'ydimage', sections: [
  { title: '2027년1월', content: '<div><img src="https://example.com/january.jpg"></div>' },
  { title: '2026년 12월', content: '<img src="https://example.com/dec.png">' },
  { title: '2027년 13월', content: '<img src="https://example.com/invalid.jpg">' },
  { title: '소개', content: '<img src="https://example.com/intro.jpg">' },
  { title: '2027년 2월', content: '<img src="javascript:alert(1)">' },
] };
test('only the dedicated project and explicitly dated safe legacy images qualify', () => {
  expect(isCoverImageProject(cover)).toBe(true);
  expect(getLegacyCovers({ ...cover, slug: 'other' })).toEqual([]);
  expect(getLegacyCovers(cover).map(x => [x.coverYear,x.coverMonth,x.legacy])).toEqual([[2027,1,true],[2026,12,true]]);
  expect(getLegacyCovers(cover)[0].fileName).toBe('월간이미지-2027-01.jpg');
});
test('new archive entries override legacy entries and filter by year/month, newest first', () => {
  const saved = { coverYear: 2027, coverMonth: 1, coverId: 'new', fileName: 'january.png' };
  const merged = mergeCovers([saved,{coverYear: 2028, coverMonth: 2, coverId: 'future'}],getLegacyCovers(cover));
  expect(merged.map(x=>x.coverYear)).toEqual([2028,2027,2026]);
  expect(filterCovers(merged,'2027','1')).toEqual([saved]);
  expect(filterCovers(merged,'','12')).toHaveLength(1);
  expect(filterCovers(merged,'2027','12')).toHaveLength(0);
});
test('ambiguous legacy images are not silently assigned to a month', () => {
  const section = cover.sections[0];
  expect(getLegacyCovers({slug:'ydimage',sections:[section,{...section,content:'<img src="https://example.com/other.jpg">'}]})).toEqual([]);
  expect(getLegacyCovers({slug:'ydimage',sections:[{...section,content:'<img src="https://example.com/a.jpg"><img src="https://example.com/b.jpg">'}]})).toEqual([]);
});
test('file validation supports only nonempty JPG and PNG up to 10MB', () => {
  expect(validateCoverFile({name:'1월.PNG',size:5})).toBe('');
  expect(validateCoverFile({name:'1월.jpg',size:5})).toBe('');
  expect(validateCoverFile({name:'1월.webp',size:5})).toBeTruthy();
  expect(validateCoverFile({name:'1월.png',size:0})).toBeTruthy();
  expect(validateCoverFile({name:'1월.png',size:10485761})).toBeTruthy();
});
