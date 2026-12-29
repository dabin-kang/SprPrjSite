export const PROJECT_PAGE_SIZE = 4;
const API_PAGE_SIZE = 100;

// The public list also includes static projects. Fetch every server page before
// merging them, so they share one consistent page size and no project is lost
// when the database grows beyond the API's 100-row limit.
export async function fetchPublicProjectRows(getProjects, isActive = () => true) {
  const rows = new Map();
  let total = 0;
  for (let page = 1; isActive() && (page === 1 || (page - 1) * API_PAGE_SIZE < total); page++) {
    const result = await getProjects(page, API_PAGE_SIZE);
    if (!isActive()) break;
    const data = result?.data;
    if (!Array.isArray(data?.projects) || !Number.isSafeInteger(data?.total) || data.total < 0) {
      throw new Error('프로젝트 목록 응답을 확인할 수 없습니다.');
    }
    // Use the first response's count to bound the requests even if the list changes.
    if (page === 1) total = data.total;
    for (const item of data.projects) rows.set(String(item.projectId), item);
    if (data.projects.length < API_PAGE_SIZE) break;
  }
  return [...rows.values()];
}

export function mergeProjectList(staticProjects, dbProjects) {
  const slugs = new Set(dbProjects.map(project => project.slug).filter(Boolean));
  return [
    ...staticProjects.filter(project => !slugs.has(project.id)),
    ...dbProjects,
  ];
}

export function projectPageOf(items, requestedPage) {
  const totalPages = Math.max(1, Math.ceil(items.length / PROJECT_PAGE_SIZE));
  const candidate = /^\d+$/.test(String(requestedPage ?? '')) ? Number(requestedPage) : 1;
  const page = Number.isSafeInteger(candidate) ? Math.min(totalPages, Math.max(1, candidate)) : 1;
  const offset = (page - 1) * PROJECT_PAGE_SIZE;
  return { page, totalPages, items: items.slice(offset, offset + PROJECT_PAGE_SIZE), offset };
}

// Keep the first and last page accessible and collapse long gaps.
export function projectPageNumbers(page, totalPages) {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const start = Math.min(Math.max(page - 1, 2), totalPages - 3);
  const end = start + 2;
  const result = [1];
  if (start > 2) result.push('start-gap');
  for (let n = start; n <= end; n++) result.push(n);
  if (end < totalPages - 1) result.push('end-gap');
  return [...result, totalPages];
}
