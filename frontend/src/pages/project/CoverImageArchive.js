import React, { useEffect, useMemo, useRef, useState } from 'react';
import { projectCoverApi } from '../../api';
import { formatAttachmentSize, saveAttachment } from '../../utils/projectAttachments';
import { COVER_MONTHS, coverPeriod, fetchLegacyCover, filterCovers, mergeCovers } from '../../utils/projectCoverImages';
import './CoverImageArchive.css';

const errorText = error => typeof error === 'string' ? error : error?.message || '이미지를 불러오지 못했습니다. 다시 시도해 주세요.';

export function CoverThumbnail({ projectId, item, admin = false }) {
  const [privateUrl, setPrivateUrl] = useState('');
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    setPrivateUrl('');
    if (!admin || item.legacy) return undefined;
    let active = true, url = '';
    projectCoverApi.adminThumbnail(projectId, item.coverId).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setPrivateUrl(url);
    }).catch(() => { if (active) setBroken(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [projectId, item.coverId, item.legacy, admin]);
  const src = item.legacy ? item.url : admin ? privateUrl : projectCoverApi.thumbnailUrl(projectId, item.coverId);
  return <div className="cover-thumb">
    {broken ? <span>이미지를 불러오지 못했습니다.</span> : src ? (
      <img src={src} alt={`${coverPeriod(item)} 대문이미지`} loading="lazy" onError={() => setBroken(true)} />
    ) : <span>이미지 로딩 중…</span>}
  </div>;
}

export function CoverDownload({ projectId, item, admin = false }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const download = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const blob = item.legacy ? await fetchLegacyCover(item) : await projectCoverApi.download(projectId, item.coverId, admin);
      saveAttachment(blob, { fileName: item.fileName, sizeBytes: item.legacy ? blob.size : item.sizeBytes });
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  return <div className="cover-download-wrap">
    <button className="cover-button cover-button-primary" type="button" onClick={download} disabled={busy}
      aria-label={`${coverPeriod(item)} 원본 다운로드`}>{busy ? '받는 중…' : '↓ 원본 다운로드'}</button>
    {error && <small className="cover-error" role="alert">{error}</small>}
    {error && item.legacy && <a href={item.url} target="_blank" rel="noreferrer">원본 이미지 열기</a>}
  </div>;
}

function CoverPreview({ item, projectId, close }) {
  const dialog = useRef(null);
  const [full, setFull] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    let active = true, url = '';
    if (!item.legacy) projectCoverApi.download(projectId, item.coverId).then(blob => {
      if (!active) return;
      if (blob.size !== item.sizeBytes) throw new Error('Invalid image size');
      url = URL.createObjectURL(new Blob([blob], { type: /\.png$/i.test(item.fileName) ? 'image/png' : 'image/jpeg' }));
      setFull(url);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [projectId, item]);
  return <dialog ref={dialog} className="cover-preview" onClose={close} aria-label={`${coverPeriod(item)} 이미지 미리보기`}>
    <div className="cover-preview-head"><h2>{coverPeriod(item)}</h2>
      <button type="button" className="cover-button" onClick={() => dialog.current.close()} aria-label="미리보기 닫기">닫기 ×</button></div>
    <img className="cover-preview-image" src={item.legacy ? item.url : full || projectCoverApi.thumbnailUrl(projectId, item.coverId)} alt={`${coverPeriod(item)} 대문이미지`} />
    {failed && <p className="cover-error">원본 미리보기를 불러오지 못했습니다.</p>}
    <CoverDownload projectId={projectId} item={item} />
  </dialog>;
}

export default function CoverImageArchive({ project, legacy }) {
  const projectId = project.projectId;
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [year, setYear] = useState(''), [month, setMonth] = useState('');
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setSaved([]);
    projectCoverApi.list(projectId).then(result => {
      if (active) setSaved(result?.data || []);
    }).catch(e => { if (active) setError(errorText(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [projectId, retry]);
  const all = useMemo(() => mergeCovers(saved, legacy), [saved, legacy]);
  const years = [...new Set(all.map(item => item.coverYear))];
  const filtered = filterCovers(all, year, month);
  return <section className="cover-archive" aria-label="월별 대문이미지 아카이브">
    <div className="cover-archive-intro">
      <div><p className="cover-eyebrow">MONTHLY COVER ARCHIVE</p><h2>한 달에 한 장, 대문이미지</h2>
      <p>매달 새롭게 만나는 이미지. 마음에 드는 달의 이미지를 원본으로 간직하세요.</p></div>
      <div className="cover-archive-total"><strong>{all.length}</strong><span>장 보관 중</span></div>
    </div>
    <div className="cover-filters">
      <label>연도<select aria-label="연도 선택" value={year} onChange={e => setYear(e.target.value)}>
        <option value="">전체 연도</option>{years.map(y => <option key={y} value={y}>{y}년</option>)}
      </select></label>
      <div className="cover-month-filter" role="group" aria-label="월 선택">
        <button type="button" aria-pressed={!month} onClick={() => setMonth('')}>전체 월</button>
        {COVER_MONTHS.map(m => <button key={m} type="button" aria-pressed={Number(month) === m} onClick={() => setMonth(String(m))}>{m}월</button>)}
      </div>
    </div>
    <div className="cover-results"><span>{filtered.length}장의 이미지</span><span>최신순</span></div>
    {loading && <p role="status">월별 이미지를 불러오는 중입니다.</p>}
    {error && <div className="cover-status cover-error" role="alert">{error} <button type="button" className="cover-button" onClick={() => setRetry(r => r + 1)}>다시 시도</button></div>}
    {!loading && !error && !filtered.length && <div className="cover-status">선택한 기간에 등록된 이미지가 없습니다.</div>}
    <div className="cover-grid">
      {filtered.map(item => <article className="cover-card" key={item.coverId}>
        <button className="cover-thumbnail-button" type="button" onClick={() => setPreview(item)} aria-label={`${coverPeriod(item)} 미리보기`}>
          <CoverThumbnail projectId={projectId} item={item} /><span className="cover-preview-action">확대 보기 ↗</span>
        </button>
        <div className="cover-card-body">
          <div className="cover-card-date"><span>{item.coverYear}</span><strong>{String(item.coverMonth).padStart(2, '0')}월</strong></div>
          <p>{item.legacy ? '기존 등록 이미지' : `${item.width} × ${item.height} · ${formatAttachmentSize(item.sizeBytes)}`}</p>
          <CoverDownload projectId={projectId} item={item} />
        </div>
      </article>)}
    </div>
    {preview && <CoverPreview item={preview} projectId={projectId} close={() => setPreview(null)} />}
  </section>;
}
