import { fetchPublicProjectRows, mergeProjectList, projectPageOf, projectPageNumbers } from './projectPagination';

test('shows four projects on each full page and the remainder on the last page', () => {
  const items = Array.from({ length: 10 }, (_, i) => i + 1);
  expect(projectPageOf(items, '1')).toEqual({ page: 1, totalPages: 3, items: [1, 2, 3, 4], offset: 0 });
  expect(projectPageOf(items, '2').items).toEqual([5, 6, 7, 8]);
  expect(projectPageOf(items, '3').items).toEqual([9, 10]);
  expect(projectPageOf(items, '99').page).toBe(3);
  for (const invalid of [null, '', '0', '-2', 'abc', '2.5']) expect(projectPageOf(items, invalid).page).toBe(1);
  expect(projectPageOf([], '2')).toEqual({ page: 1, totalPages: 1, items: [], offset: 0 });
});

test('includes static and database projects in the same list without duplicate slugs', () => {
  const originals = [{id:'static-1'}, {id:'static-2'}, {id:'static-3'}];
  const cms = [{id:'5',slug:'static-2'}, {id:'6',slug:'new'}, {id:'7',slug:'another'}];
  const merged = mergeProjectList(originals, cms);
  expect(merged.map(p => p.id)).toEqual(['static-1','static-3','5','6','7']);
  expect(projectPageOf(merged,'2').items).toEqual([cms[2]]);
});

test('fetches more than one server page without silently truncating at 100', async () => {
  const data = Array.from({length: 205}, (_, i) => ({projectId: i + 1}));
  const getProjects = jest.fn((page, size) => Promise.resolve({data: {projects: data.slice((page-1)*size,page*size),total:data.length}}));
  expect(await fetchPublicProjectRows(getProjects)).toEqual(data);
  expect(getProjects.mock.calls).toEqual([[1,100],[2,100],[3,100]]);
});

test('keeps exact multiples to the correct number of server requests, validates responses, and stops when inactive', async () => {
  const data = Array.from({length: 100}, (_, i) => ({projectId: i+1}));
  const getProjects = jest.fn().mockResolvedValue({data:{projects:data,total:100}});
  expect(await fetchPublicProjectRows(getProjects)).toEqual(data);
  expect(getProjects).toHaveBeenCalledTimes(1);
  await expect(fetchPublicProjectRows(() => Promise.resolve({data:{projects:[]}}))).rejects.toThrow();
  expect(await fetchPublicProjectRows(getProjects, () => false)).toEqual([]);
  expect(getProjects).toHaveBeenCalledTimes(1);
});

test('page controls include first, last, current and neighboring pages without unbounded controls', () => {
  expect(projectPageNumbers(1, 2)).toEqual([1,2]);
  expect(projectPageNumbers(1, 9)).toEqual([1,2,3,4,'end-gap',9]);
  expect(projectPageNumbers(5, 9)).toEqual([1,'start-gap',4,5,6,'end-gap',9]);
  expect(projectPageNumbers(9, 9)).toEqual([1,'start-gap',6,7,8,9]);
});
