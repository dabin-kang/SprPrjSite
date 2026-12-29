import { STATIC_PROJECTS } from '../pages/project/data/staticProjects';

export const MAX_HOME_PROJECTS = 3;
export const DEFAULT_HOME_PROJECTS = { automatic: true, projectKeys: [] };

export function toHomeProjectCard(row) {
  const path = row.imageUrl || '';
  const external = /^https?:\/\//i.test(path) || path.startsWith('/');
  return {
    id: String(row.projectId),
    slug: row.slug,
    number: String(row.projectNo || ''),
    title: row.title,
    description: row.description || '',
    image: external ? path : null,
    storage: { bucket: 'spr_sg', paths: path && !external ? [path] : [] },
    link: `/projects/${row.projectId}`,
    source: '등록 프로젝트',
  };
}

const staticCards = STATIC_PROJECTS.map(project => ({
  ...project, source: '기존 프로젝트', link: project.link || `/projects/${project.id}`,
}));

export function homeProjectOptions(rows) {
  const cards = rows.filter(row => row.status === 1).map(toHomeProjectCard);
  return [...staticCards, ...cards];
}

// Match the longstanding automatic homepage order, including its static/DB deduplication.
export function defaultHomeProjectKeys(rows) {
  const first = rows.filter(row => row.status === 1).slice(0, MAX_HOME_PROJECTS);
  return [
    ...staticCards.slice(0, 2).filter(project => !first.some(row => row.slug === project.id)).map(project => project.id),
    ...first.map(row => String(row.projectId)),
  ].slice(0, MAX_HOME_PROJECTS);
}

export function resolveHomeProjectView(view) {
  if (!Array.isArray(view?.projectKeys) || !Array.isArray(view?.projects)) throw new Error('메인 프로젝트 응답을 확인할 수 없습니다.');
  const choices = new Map(homeProjectOptions(view.projects).map(card => [card.id, card]));
  return [...new Set(view.projectKeys)].slice(0, MAX_HOME_PROJECTS).map(key => choices.get(key)).filter(Boolean);
}

export const projectIdentity = card => card?.slug && staticCards.some(item => item.id === card.slug) ? card.slug : card?.id;

export function prepareHomeProjects(draft, options) {
  if (draft?.automatic === true) return { ...DEFAULT_HOME_PROJECTS, projectKeys: [] };
  if (draft?.automatic !== false || !Array.isArray(draft.projectKeys) || draft.projectKeys.length > MAX_HOME_PROJECTS) {
    throw new Error('메인 프로젝트는 최대 3개까지 선택할 수 있습니다.');
  }
  const byId = new Map(options.map(item => [item.id, item]));
  const selected = draft.projectKeys.map(key => byId.get(key));
  if (selected.some(card => !card)) throw new Error('공개되지 않은 프로젝트가 있습니다. 삭제하거나 다른 프로젝트를 선택해 주세요.');
  if (new Set(selected.map(projectIdentity)).size !== selected.length) throw new Error('같은 프로젝트를 중복 선택할 수 없습니다.');
  return { automatic: false, projectKeys: [...draft.projectKeys] };
}

export function moveHomeProject(keys, index, direction) {
  const next = index + direction;
  if (index < 0 || index >= keys.length || next < 0 || next >= keys.length) return keys;
  const result = [...keys];
  [result[index], result[next]] = [result[next], result[index]];
  return result;
}
