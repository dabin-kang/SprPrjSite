import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeProjectsApi, projectApi } from '../../api';
import { getPublicStorageUrl } from '../../hooks/useSignedUrl';
import { fetchPublicProjectRows } from '../../utils/projectPagination';
import { DEFAULT_HOME_PROJECTS, MAX_HOME_PROJECTS, defaultHomeProjectKeys, homeProjectOptions, moveHomeProject, prepareHomeProjects, projectIdentity } from '../../utils/homeProjects';
import { getErrorMessage } from './CmsShared';
import './HomeProjectsTab.css';

function ProjectImage({ project }) {
  const src = project?.image || getPublicStorageUrl(project?.storage?.paths?.[0]);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return <div className="home-project-admin-thumb">
    {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : <span aria-hidden="true">이미지 없음</span>}
  </div>;
}

export default function HomeProjectsTab() {
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState(null), [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [choice, setChoice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    Promise.all([homeProjectsApi.getAdmin(), fetchPublicProjectRows(projectApi.getProjects, () => active)])
      .then(([response, projects]) => {
        if (!active) return;
        const value = response?.data;
        if (typeof value?.automatic !== 'boolean' || !Array.isArray(value.projectKeys)) throw new Error('메인 프로젝트 설정을 확인할 수 없습니다.');
        setRows(projects);
        setDraft(value); setSaved(value); setChoice('');
      })
      .catch(e => { if (active) setError(getErrorMessage(e, '메인 프로젝트를 불러오지 못했습니다.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const options = homeProjectOptions(rows);
  const byId = new Map(options.map(item => [item.id, item]));
  const selectedKeys = draft ? (draft.automatic ? defaultHomeProjectKeys(rows) : draft.projectKeys) : [];
  const selectedIdentities = new Set(selectedKeys.map(key => projectIdentity(byId.get(key)) || key));
  const available = options.filter(item => !selectedIdentities.has(projectIdentity(item)));
  const changed = draft && saved && JSON.stringify(draft) !== JSON.stringify(saved);
  const edit = next => { setDraft(next); setNotice(''); setError(''); setChoice(''); };
  const changeMode = automatic => edit(automatic ? { ...DEFAULT_HOME_PROJECTS, projectKeys: [] } :
    { automatic: false, projectKeys: [...defaultHomeProjectKeys(rows)] });
  const editKeys = keys => edit({ automatic: false, projectKeys: keys });
  const addProject = () => {
    if (draft.automatic || !available.some(item => item.id === choice) || draft.projectKeys.length >= MAX_HOME_PROJECTS) return;
    editKeys([...draft.projectKeys, choice]);
  };
  const save = async () => {
    if (saving) return;
    setError(''); setNotice('');
    let request;
    try { request = prepareHomeProjects(draft, options); }
    catch (e) { setError(getErrorMessage(e, '선택한 프로젝트를 확인해 주세요.')); return; }
    setSaving(true);
    try {
      const result = await homeProjectsApi.save(request);
      const value = result?.data;
      if (typeof value?.automatic !== 'boolean' || !Array.isArray(value.projectKeys)) throw new Error('저장 결과를 확인할 수 없습니다.');
      setDraft(value); setSaved(value); setNotice('메인 프로젝트 설정을 저장했습니다.'); setChoice('');
    } catch (e) { setError(getErrorMessage(e, '메인 프로젝트 설정을 저장하지 못했습니다.')); }
    finally { setSaving(false); }
  };

  if (loading) return <p role="status">메인 프로젝트 설정을 불러오는 중입니다.</p>;
  if (!draft) return <div role="alert" className="home-project-admin-panel">
    <p>{error}</p><button className="btn btn-secondary" type="button" onClick={() => setRetry(n => n + 1)}>다시 불러오기</button>
  </div>;

  return <div className="home-project-admin">
    <div className="admin-panel-header">
      <div><h2>메인 프로젝트 관리</h2><p>메인페이지에 노출할 프로젝트 최대 3개와 순서를 관리합니다.</p></div>
      <Link className="btn btn-secondary" to="/" target="_blank" rel="noreferrer">메인페이지 보기 ↗</Link>
    </div>
    <section className="home-project-admin-panel">
      <h3>노출 방식</h3>
      <div className="home-project-admin-mode" role="group" aria-label="메인 프로젝트 노출 방식">
        <label className={draft.automatic ? 'is-chosen' : ''}>
          <input type="radio" name="home-project-mode" checked={draft.automatic} disabled={saving} onChange={() => changeMode(true)} />
          <div><strong>기본 자동 표시</strong><p>기존 메인페이지 순서대로 최대 3개를 자동 표시합니다.</p></div>
        </label>
        <label className={!draft.automatic ? 'is-chosen' : ''}>
          <input type="radio" name="home-project-mode" checked={!draft.automatic} disabled={saving} onChange={() => changeMode(false)} />
          <div><strong>직접 선택</strong><p>표시할 프로젝트를 선택하고 원하는 순서로 배치합니다.</p></div>
        </label>
      </div>
    </section>
    <section className="home-project-admin-panel">
      <div className="home-project-admin-heading"><h3>메인 노출 순서</h3><span>{selectedKeys.length} / {MAX_HOME_PROJECTS}개</span></div>
      {!selectedKeys.length && <p className="home-project-admin-empty">선택된 프로젝트가 없어 메인 프로젝트 영역을 숨깁니다.</p>}
      <div className="home-project-admin-selected">
        {selectedKeys.map((key, index) => {
          const project = byId.get(key);
          return <article key={key} className="home-project-admin-card">
            <span className="home-project-admin-number">{String(index + 1).padStart(2, '0')}</span>
            <ProjectImage project={project} />
            <div className="home-project-admin-info">
              <strong>{project?.title || '현재 공개되지 않은 프로젝트'}</strong>
              <small>{project?.source || '삭제하거나 다른 프로젝트를 선택해 주세요.'}</small>
            </div>
            {!draft.automatic && <div className="home-project-admin-order">
              <button type="button" disabled={saving || index === 0} onClick={() => editKeys(moveHomeProject(draft.projectKeys, index, -1))} aria-label={`${project?.title || key} 위로 이동`}>↑</button>
              <button type="button" disabled={saving || index === selectedKeys.length - 1} onClick={() => editKeys(moveHomeProject(draft.projectKeys, index, 1))} aria-label={`${project?.title || key} 아래로 이동`}>↓</button>
              <button type="button" disabled={saving} onClick={() => editKeys(draft.projectKeys.filter(item => item !== key))} aria-label={`${project?.title || key} 선택 해제`}>제외</button>
            </div>}
          </article>;
        })}
      </div>
      {!draft.automatic && <div className="home-project-admin-add">
        <label>프로젝트 추가
          <select aria-label="추가할 프로젝트" value={choice} disabled={saving || selectedKeys.length >= MAX_HOME_PROJECTS || available.length === 0} onChange={e => setChoice(e.target.value)}>
            <option value="">공개 프로젝트 선택</option>
            {available.map(item => <option key={item.id} value={item.id}>{item.title} ({item.source})</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-secondary" onClick={addProject} disabled={saving || !choice || selectedKeys.length >= MAX_HOME_PROJECTS}>추가</button>
      </div>}
      {!draft.automatic && selectedKeys.length === MAX_HOME_PROJECTS && <p className="home-project-admin-help">3개가 선택되었습니다. 다른 프로젝트를 추가하려면 먼저 하나를 제외하세요.</p>}
      <p className="home-project-admin-help">여기서 제외해도 프로젝트 자체는 삭제되지 않으며 전체 프로젝트 목록에 남습니다.</p>
    </section>
    {error && <p className="home-project-admin-error" role="alert">{error}</p>}
    {notice && <p className="home-project-admin-notice" role="status">{notice}</p>}
    <div className="home-project-admin-footer">
      <button type="button" className="btn btn-secondary" disabled={saving || !changed} onClick={() => edit(saved)}>변경 취소</button>
      <button type="button" className="btn btn-primary" disabled={saving || !changed} onClick={save}>{saving ? '저장 중…' : '설정 저장'}</button>
      <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => {
        if (changed && !window.confirm('저장하지 않은 변경을 취소하고 목록을 새로고침할까요?')) return;
        setDraft(null); setSaved(null); setNotice(''); setRetry(n => n + 1);
      }}>목록 새로고침</button>
    </div>
  </div>;
}
