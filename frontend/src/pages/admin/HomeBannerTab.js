import React, { useCallback, useEffect, useRef, useState } from 'react';
import { homeBannerApi } from '../../api';
import HomeHero from '../main/HomeHero';
import { DEFAULT_BANNER, emptySlide, MAX_BANNER_SLIDES, mediaUrl, validateBanner } from '../main/homeBanner';
import { getErrorMessage } from './CmsShared';
import './HomeBannerTab.css';

const kinds = { IMAGE: '이미지', GIF: 'GIF', VIDEO: '동영상' };
const accept = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm';
const limits = { 'image/jpeg': 5, 'image/png': 5, 'image/webp': 5, 'image/gif': 10, 'video/mp4': 25, 'video/webm': 25 };

function SlideThumbnail({ slide }) {
  const url = mediaUrl(slide);
  const [error, setError] = useState(false);
  useEffect(() => { setError(false); }, [url]);
  if (!url || error) return <div className="banner-thumb-empty">{kinds[slide.type]}</div>;
  return slide.type === 'VIDEO'
    ? <video src={url} muted playsInline preload="metadata" aria-hidden="true" onError={() => setError(true)} />
    : <img src={url} alt="" loading="lazy" onError={() => setError(true)} />;
}

export default function HomeBannerTab() {
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const serial = useRef(0);
  const mounted = useRef(true);

  const apply = useCallback(banner => {
    const next = { ...banner, slides: banner.slides.map(slide => ({ ...emptySlide(), ...slide, key: ++serial.current })) };
    setDraft(next);
    setSelected(next.slides[0]?.key ?? null);
    return next;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await homeBannerApi.getAdmin();
      const data = response?.data;
      if (typeof data?.title !== 'string' || !Array.isArray(data.slides)) throw new Error('배너 설정을 불러오지 못했습니다.');
      if (mounted.current) {
        setSaved(data);
        apply(data);
      }
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, '메인 배너를 불러오지 못했습니다.'));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  const busy = saving || uploading;
  const current = draft?.slides.find(slide => slide.key === selected);
  const toPayload = value => ({ title: value.title, description: value.description, slides: value.slides.map(({ key, ...slide }) => slide) });
  const dirty = !!draft && !!saved && JSON.stringify(toPayload(draft)) !== JSON.stringify(saved);
  const editSlide = (key, patch) => {
    setDraft(state => ({ ...state, slides: state.slides.map(slide => slide.key === key ? { ...slide, ...patch } : slide) }));
    setNotice('');
  };
  const editBanner = patch => {
    setDraft(state => ({ ...state, ...patch }));
    setNotice('');
  };

  const add = () => {
    if (draft.slides.length >= MAX_BANNER_SLIDES) return;
    const slide = { ...emptySlide(), key: ++serial.current };
    setDraft(state => ({ ...state, slides: [...state.slides, slide] }));
    setSelected(slide.key);
    setNotice('');
  };
  const remove = key => {
    const index = draft.slides.findIndex(slide => slide.key === key);
    const next = draft.slides.filter(slide => slide.key !== key);
    setDraft({ ...draft, slides: next });
    if (key === selected) setSelected(next[Math.min(index, next.length - 1)]?.key ?? null);
    setNotice('');
  };
  const move = (key, direction) => {
    const index = draft.slides.findIndex(slide => slide.key === key);
    const target = index + direction;
    if (target < 0 || target >= draft.slides.length) return;
    const slides = [...draft.slides];
    [slides[index], slides[target]] = [slides[target], slides[index]];
    setDraft({ ...draft, slides });
    setNotice('');
  };
  const upload = async (file, key) => {
    if (!file) return;
    setError('');
    setNotice('');
    const maximum = limits[file.type];
    if (!maximum || file.size > maximum * 1024 * 1024) {
      setError(maximum ? `선택한 파일은 ${maximum}MB 이하만 가능합니다.` : 'JPG, PNG, WEBP, GIF, MP4, WEBM 파일을 선택해 주세요.');
      return;
    }
    setUploading(true);
    try {
      const response = await homeBannerApi.upload(file);
      if (!response?.data?.mediaPath || !kinds[response?.data?.type]) throw new Error('업로드 결과를 확인하지 못했습니다.');
      if (mounted.current) {
        editSlide(key, { type: response.data.type, source: 'STORAGE', mediaPath: response.data.mediaPath });
        setNotice('파일이 업로드되었습니다. 배너 저장을 눌러 홈페이지에 반영하세요.');
      }
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, '미디어 업로드에 실패했습니다.'));
    } finally {
      if (mounted.current) setUploading(false);
    }
  };

  const save = async event => {
    event.preventDefault();
    if (!draft || busy) return;
    const validation = validateBanner(draft);
    if (validation) { setError(validation); return; }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await homeBannerApi.save(toPayload(draft));
      const data = response?.data;
      if (typeof data?.title !== 'string' || !Array.isArray(data.slides)) throw new Error('배너 저장 결과를 확인하지 못했습니다.');
      if (mounted.current) {
        setSaved(data);
        apply(data);
        setNotice('홈페이지 메인 배너가 저장되었습니다.');
      }
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, '배너를 저장하지 못했습니다.'));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  if (loading) return <div className="spinner" role="status">메인 배너를 불러오는 중입니다.</div>;
  if (!draft) return <section className="banner-admin"><div className="alert alert-error" role="alert">{error}</div><button type="button" className="btn btn-secondary" onClick={load}>다시 시도</button></section>;

  return (
    <form className="banner-admin" onSubmit={save}>
      <div className="admin-panel-header">
        <div>
          <h2>메인 배너 관리</h2>
          <p>홈페이지 첫 화면의 문구와 미디어를 수정합니다.</p>
        </div>
        <div className="banner-save-actions">
          <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">홈페이지 보기 ↗</a>
          <button type="submit" disabled={busy || !dirty} className="btn btn-primary">{saving ? '저장 중...' : '배너 저장'}</button>
        </div>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      <section className="banner-preview-panel">
        <div className="banner-panel-heading"><h3>공개 화면 미리보기</h3><span>{dirty ? '저장 전 변경사항' : '현재 설정'}</span></div>
        <HomeHero banner={draft} preview />
      </section>
      <section className="banner-settings-panel">
        <div className="banner-panel-heading"><h3>기본 문구</h3></div>
        <div className="banner-field">
          <label htmlFor="banner-title">메인 제목</label>
          <input id="banner-title" className="form-control" maxLength={100} required value={draft.title} disabled={busy} onChange={e => editBanner({ title: e.target.value })} />
        </div>
        <div className="banner-field">
          <label htmlFor="banner-description">메인 문구</label>
          <textarea id="banner-description" className="form-control" maxLength={500} rows={3} value={draft.description} disabled={busy} onChange={e => editBanner({ description: e.target.value })} />
        </div>
      </section>
      <section className="banner-settings-panel">
        <div className="banner-panel-heading">
          <div><h3>배너 미디어</h3><p>{draft.slides.filter(s => s.enabled).length}개 공개 · 전체 {draft.slides.length}/{MAX_BANNER_SLIDES}개</p></div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={add} disabled={busy || draft.slides.length >= MAX_BANNER_SLIDES}>+ 미디어 추가</button>
        </div>
        <div className="banner-media-workspace">
          <div className="banner-media-list" aria-label="미디어 순서">
            {draft.slides.length === 0 && <p className="banner-empty">미디어를 추가해 주세요.</p>}
            {draft.slides.map((slide, index) => (
              <article key={slide.key} className={`banner-media-item${selected === slide.key ? ' selected' : ''}`}>
                <button type="button" disabled={busy} className="banner-media-select" aria-pressed={selected === slide.key}
                  onClick={() => setSelected(slide.key)}>
                  <div className="banner-thumb"><SlideThumbnail slide={slide} /></div>
                  <div><strong>{index + 1}. {kinds[slide.type]}</strong><small>{slide.title || slide.alt || (slide.mediaPath ? '등록한 미디어' : '미디어 선택 전')}</small><span className={`badge ${slide.enabled ? 'badge-success' : 'badge-warning'}`}>{slide.enabled ? '공개' : '숨김'}</span></div>
                </button>
                <div className="banner-order-actions">
                  <button type="button" aria-label={`${index + 1}번 미디어 위로 이동`} onClick={() => move(slide.key, -1)} disabled={busy || index === 0}>↑</button>
                  <button type="button" aria-label={`${index + 1}번 미디어 아래로 이동`} onClick={() => move(slide.key, 1)} disabled={busy || index === draft.slides.length - 1}>↓</button>
                </div>
              </article>
            ))}
          </div>
          {current && (
            <div className="banner-media-edit" key={current.key}>
              <div className="banner-panel-heading"><h4>선택한 미디어 편집</h4><button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => remove(current.key)}>목록에서 제거</button></div>
              <div className="banner-field">
                <label htmlFor="banner-file">파일 업로드</label>
                <input id="banner-file" type="file" className="form-control" accept={accept} disabled={busy}
                  onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; upload(file, current.key); }} />
                <small>JPG·PNG·WEBP 5MB / GIF 10MB / MP4·WEBM 25MB 이하</small>
                {uploading && <p role="status">파일 업로드 중입니다. 잠시 기다려 주세요.</p>}
              </div>
              <div className="banner-two-fields">
                <div className="banner-field">
                  <label htmlFor="banner-kind">미디어 종류</label>
                  <select id="banner-kind" className="form-control" disabled={busy} value={current.type} onChange={e => editSlide(current.key, { type: e.target.value })}>
                    {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="banner-field">
                  <label htmlFor="banner-source">파일 위치</label>
                  <select id="banner-source" className="form-control" disabled={busy} value={current.source} onChange={e => editSlide(current.key, { source: e.target.value, mediaPath: '' })}>
                    <option value="STORAGE">Supabase 저장소</option>
                    <option value="URL">외부 HTTPS 주소</option>
                  </select>
                </div>
              </div>
              <div className="banner-field">
                <label htmlFor="banner-media-path">{current.source === 'URL' ? '미디어 주소 (HTTPS)' : '저장소 파일 경로'}</label>
                <input id="banner-media-path" className="form-control" maxLength={2000} value={current.mediaPath}
                  placeholder={current.source === 'URL' ? 'https://example.com/video.mp4' : 'spr_home/이미지.jpg'}
                  disabled={busy} onChange={e => editSlide(current.key, { mediaPath: e.target.value })} />
                <small>{current.source === 'URL' ? '이미지, GIF 또는 영상 파일의 직접 주소를 입력하세요. 일반 YouTube 페이지 주소는 사용할 수 없습니다.' : '업로드하면 자동 입력됩니다. 기존 저장소 파일 경로를 직접 입력해도 됩니다.'}</small>
              </div>
              <div className="banner-field">
                <label htmlFor="banner-existing">기존 메인 사진 선택</label>
                <select id="banner-existing" className="form-control" value="" disabled={busy} onChange={e => {
                  const original = DEFAULT_BANNER.slides.find(slide => slide.mediaPath === e.target.value);
                  if (original) editSlide(current.key, { type: 'IMAGE', source: 'STORAGE', mediaPath: original.mediaPath, alt: original.alt });
                }}>
                  <option value="">기존 사진에서 선택</option>
                  {DEFAULT_BANNER.slides.map((slide, index) => <option key={slide.mediaPath} value={slide.mediaPath}>기존 메인 사진 {index + 1}</option>)}
                </select>
              </div>
              <div className="banner-field">
                <label htmlFor="banner-alt">미디어 설명 (대체 텍스트)</label>
                <input id="banner-alt" className="form-control" maxLength={200} value={current.alt} disabled={busy} onChange={e => editSlide(current.key, { alt: e.target.value })} />
              </div>
              <div className="banner-optional-copy">
                <h4>이 미디어만의 문구 (선택)</h4>
                <div className="banner-field">
                  <label htmlFor="banner-slide-title">슬라이드 제목</label>
                  <input id="banner-slide-title" className="form-control" maxLength={100} placeholder="비우면 기본 제목 사용" value={current.title} disabled={busy} onChange={e => editSlide(current.key, { title: e.target.value })} />
                </div>
                <div className="banner-field">
                  <label htmlFor="banner-slide-description">슬라이드 문구</label>
                  <textarea id="banner-slide-description" className="form-control" maxLength={500} rows={2} placeholder="비우면 기본 문구 사용" value={current.description} disabled={busy} onChange={e => editSlide(current.key, { description: e.target.value })} />
                </div>
              </div>
              <label className="banner-visibility"><input type="checkbox" checked={current.enabled} disabled={busy} onChange={e => editSlide(current.key, { enabled: e.target.checked })} /> 홈페이지에 공개</label>
            </div>
          )}
        </div>
      </section>
      <div className="banner-footer-actions">
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { apply(DEFAULT_BANNER); setNotice('기존 배너로 복원했습니다. 저장해야 홈페이지에 반영됩니다.'); setError(''); }}>기본 배너 복원</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !dirty} onClick={() => { apply(saved); setNotice('저장하지 않은 변경사항을 취소했습니다.'); setError(''); }}>변경 취소</button>
        <span>{dirty ? '저장되지 않은 변경사항이 있습니다.' : '저장된 상태입니다.'}</span>
        <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>{saving ? '저장 중...' : '배너 저장'}</button>
      </div>
    </form>
  );
}
