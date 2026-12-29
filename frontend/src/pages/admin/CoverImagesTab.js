import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { projectApi, projectCoverApi } from '../../api';
import { getPublicStorageUrl } from '../../hooks/useSignedUrl';
import { formatAttachmentSize } from '../../utils/projectAttachments';
import { COVER_ACCEPT, COVER_MONTHS, coverPeriod, filterCovers, getLegacyCovers, mergeCovers, monthKey, validateCoverFile } from '../../utils/projectCoverImages';
import { CoverDownload, CoverThumbnail } from '../project/CoverImageArchive';
import '../project/CoverImageArchive.css';

const messageOf = e => typeof e === 'string' ? e : e?.message || '요청에 실패했습니다. 다시 시도해 주세요.';
const current = new Date();
const defaultYear = current.getFullYear(), defaultMonth = current.getMonth() + 1;
const resolveImage = path => /^https:\/\//i.test(path || '') || path?.startsWith('/') ? path : getPublicStorageUrl(path);

export default function CoverImagesTab() {
  const [project, setProject] = useState(null), [items, setItems] = useState([]);
  const [year, setYear] = useState(defaultYear), [month, setMonth] = useState(defaultMonth);
  const [listYear, setListYear] = useState(''), [file, setFile] = useState(null);
  const [localUrl, setLocalUrl] = useState(''), [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const input = useRef(null), form = useRef(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setProject(null); setItems([]);
    projectCoverApi.getProject().then(async result => {
      const id = result?.data?.projectId;
      if (!id) throw new Error('월간이미지 프로젝트를 찾을 수 없습니다. 프로젝트의 slug가 ydimage인지 확인해 주세요.');
      const [detail, list] = await Promise.all([projectApi.getAdminProject(id), projectCoverApi.list(id, true)]);
      if (active) {
        setProject(detail?.data || result.data);
        setItems(list?.data || []);
      }
    }).catch(e => { if (active) setError(messageOf(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (!file) { setLocalUrl(''); return undefined; }
    const url = URL.createObjectURL(file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const clearFile = useCallback(() => { setFile(null); if (input.current) input.current.value = ''; }, []);
  const choose = selected => {
    if (busy || !selected) return;
    setError(''); setNotice('');
    const invalid = validateCoverFile(selected);
    if (invalid) { clearFile(); setError(invalid); return; }
    setFile(selected);
  };

  const legacy = getLegacyCovers(project, resolveImage);
  const all = mergeCovers(items, legacy);
  const period = monthKey({ coverYear: Number(year), coverMonth: Number(month) });
  const existing = items.find(item => monthKey(item) === period);
  const oldArticle = legacy.find(item => monthKey(item) === period);
  const years = [...new Set(all.map(item => item.coverYear))];

  const save = async e => {
    e.preventDefault();
    if (!project || !file || busy) return;
    if (existing && !window.confirm(`${coverPeriod(existing)}의 원본 이미지를 새 파일로 교체할까요?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await projectCoverApi.save(project.projectId, Number(year), Number(month), file, existing?.coverId);
      const image = response?.data;
      if (!image?.coverId) throw new Error('저장 결과를 확인하지 못했습니다. 목록을 새로고침해 주세요.');
      setItems(old => [...old.filter(item => monthKey(item) !== monthKey(image)), image]);
      setNotice(`${coverPeriod(image)} 이미지가 ${existing || oldArticle ? '교체' : '등록'}되었습니다.`);
      clearFile();
      setListYear('');
    } catch (e) { setError(messageOf(e)); }
    finally { setBusy(false); }
  };

  const edit = item => {
    setYear(item.coverYear); setMonth(item.coverMonth); clearFile();
    setError(''); setNotice('');
    form.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    input.current?.focus({ preventScroll: true });
  };

  const remove = async item => {
    if (busy) return;
    const hasOld = legacy.some(old => monthKey(old) === monthKey(item));
    if (!window.confirm(`${coverPeriod(item)} 이미지를 삭제할까요?${hasOld ? ' 삭제하면 기존 프로젝트 글의 이미지가 다시 표시됩니다.' : ''}`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await projectCoverApi.remove(project.projectId, item.coverId);
      setItems(old => old.filter(image => image.coverId !== item.coverId));
      setNotice(`${coverPeriod(item)} 이미지가 삭제되었습니다.`);
    } catch (e) { setError(messageOf(e)); }
    finally { setBusy(false); }
  };

  if (loading) return <p role="status">월간이미지 프로젝트를 불러오는 중입니다.</p>;
  if (!project) return <div role="alert" className="cover-admin"><p className="cover-error">{error || '프로젝트를 찾을 수 없습니다.'}</p>
    <button type="button" className="cover-button" onClick={() => setReload(r => r + 1)}>다시 불러오기</button></div>;
  return <section className="cover-admin">
    <div className="cover-archive-intro">
      <div><p className="cover-eyebrow">MONTHLY IMAGE ARCHIVE</p><h2>{project.title}</h2>
        <p>년·월과 이미지 파일을 선택하세요. 해당 월의 한 장을 관리합니다.</p>
        {project.status !== 1 && <p>현재 프로젝트는 비공개 상태입니다.</p>}
      </div>
      <div className="cover-archive-total"><strong>{all.length}</strong><span>장 보관 중</span></div>
    </div>
    <div className="cover-admin-commands">
      {project.status === 1 && <Link className="cover-button" to={`/projects/${project.projectId}`} target="_blank" rel="noreferrer">공개 페이지 보기 ↗</Link>}
      <button type="button" className="cover-button" disabled={busy} onClick={() => { clearFile(); setReload(r => r + 1); }}>목록 새로고침</button>
    </div>
    <form ref={form} className="cover-admin-form" onSubmit={save}>
      <h2>{existing || oldArticle ? '월별 이미지 교체' : '새 월별 이미지 등록'}</h2>
      <div className="cover-admin-fields">
        <label>연도<select aria-label="등록 연도" disabled={busy} value={year} onChange={e => setYear(Number(e.target.value))}>
          {Array.from({ length: 201 }, (_, i) => 2100 - i).map(y => <option key={y} value={y}>{y}년</option>)}
        </select></label>
        <label>월<select aria-label="등록 월" disabled={busy} value={month} onChange={e => setMonth(Number(e.target.value))}>
          {COVER_MONTHS.map(m => <option value={m} key={m}>{m}월</option>)}
        </select></label>
      </div>
      {(existing || oldArticle) && <p className="cover-admin-notice">{year}년 {month}월에는 이미지가 있습니다. 새 파일을 등록하면 해당 월의 이미지가 교체됩니다.
        {!existing && ' 기존 본문 이미지는 프로젝트 소개 자료에 그대로 보존됩니다.'}</p>}
      <label className={`cover-admin-upload ${dragging ? 'is-dragging' : ''}`}
        onDragOver={e => { e.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0]); }}>
        <strong>이미지를 선택하거나 여기에 끌어다 놓으세요.</strong>
        <span>JPG · PNG / 최대 10MB</span>
        <input ref={input} type="file" aria-label="월간이미지 파일" accept={COVER_ACCEPT} disabled={busy} onChange={e => choose(e.target.files?.[0])} />
      </label>
      {file && <div className="cover-admin-local">
        {localUrl && <img src={localUrl} alt="등록할 이미지 미리보기" />}
        <div><strong>{file.name}</strong><p>{formatAttachmentSize(file.size)}</p>
          <button type="button" className="cover-button" disabled={busy} onClick={clearFile}>선택 취소</button></div>
      </div>}
      {error && <p role="alert" className="cover-error">{error}</p>}
      {notice && <p role="status" className="cover-admin-notice">{notice}</p>}
      <div className="cover-admin-commands"><button type="submit" className="cover-button cover-button-primary" disabled={!file || busy}>
        {busy ? '처리 중…' : existing || oldArticle ? '이미지 교체' : '이미지 등록'}</button></div>
    </form>
    <div className="cover-admin-list">
      <div className="cover-admin-subhead"><h2>등록된 이미지</h2>
        <label>표시 연도 <select aria-label="관리 목록 연도" value={listYear} onChange={e => setListYear(e.target.value)}>
          <option value="">전체 연도</option>{years.map(y => <option value={y} key={y}>{y}년</option>)}
        </select></label>
      </div>
      {all.length === 0 && <p className="cover-status">아직 등록된 이미지가 없습니다.</p>}
      <div className="cover-grid">{filterCovers(all, listYear, '').map(item => <article key={item.coverId} className="cover-card">
        <CoverThumbnail projectId={project.projectId} item={item} admin />
        <div className="cover-card-body">
          <div className="cover-card-date"><span>{item.coverYear}</span><strong>{String(item.coverMonth).padStart(2, '0')}월</strong></div>
          <p>{item.legacy ? '기존 프로젝트 본문 이미지' : item.fileName}</p>
          <CoverDownload projectId={project.projectId} item={item} admin />
          <div className="cover-card-actions">
            <button type="button" className="cover-button" disabled={busy} onClick={() => edit(item)} aria-label={`${coverPeriod(item)} 교체`}>교체</button>
            {!item.legacy && <button type="button" className="cover-button" disabled={busy} onClick={() => remove(item)} aria-label={`${coverPeriod(item)} 삭제`}>삭제</button>}
          </div>
          {item.legacy && <p>기존 본문을 수정하려면 프로젝트 관리에서 해당 섹션을 편집하세요.</p>}
        </div>
      </article>)}</div>
    </div>
  </section>;
}
