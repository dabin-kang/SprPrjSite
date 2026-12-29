import React, { useCallback, useEffect, useRef, useState } from 'react';
import { homeYoutubeApi } from '../../api';
import { DEFAULT_YOUTUBE, MAX_HOME_VIDEOS, parseYoutubeId, prepareYoutubeSettings, youtubeEmbedUrl, youtubeThumbnailUrl, youtubeWatchUrl } from '../main/homeYoutube';
import { getErrorMessage } from './CmsShared';
import './HomeYoutubeTab.css';

function VideoPreview({ video, playing, onPlay }) {
  const id = parseYoutubeId(video.url);
  const [brokenId, setBrokenId] = useState('');
  const src = youtubeThumbnailUrl(id);
  return (
    <div className="yt-admin-preview">
      <div className="yt-admin-screen">
        {id && playing ? <iframe src={youtubeEmbedUrl(id)} title={video.title || '영상 미리보기'} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : id ? <button type="button" onClick={onPlay} className="yt-admin-play" aria-label={`${video.title || '영상'} 미리보기 재생`}>
            {brokenId !== id && <img src={src} alt="" loading="lazy" onError={() => setBrokenId(id)} />}
            <span aria-hidden="true">▶</span>
          </button>
          : <span className="yt-admin-placeholder">영상 주소를 입력하면 미리보기가 표시됩니다.</span>}
      </div>
      {id && <a className="yt-admin-external" href={youtubeWatchUrl(id)} target="_blank" rel="noopener noreferrer">YouTube에서 확인 ↗</a>}
    </div>
  );
}

export default function HomeYoutubeTab() {
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(null);
  const serial = useRef(0);
  const mounted = useRef(false);
  const errorRef = useRef(null);
  const focusVideo = useRef(null);

  const makeDraft = useCallback(settings => ({
    title: settings.title,
    description: settings.description || '',
    channelUrl: settings.channelUrl || '',
    videos: settings.videos.map(video => ({ key: ++serial.current, url: youtubeWatchUrl(video.id), title: video.title, enabled: video.enabled })),
  }), []);
  const apply = useCallback(settings => {
    const next = makeDraft(settings);
    setSaved(next);
    setDraft(next);
    setPlaying(null);
  }, [makeDraft]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await homeYoutubeApi.getAdmin();
      if (typeof response?.data?.title !== 'string' || !Array.isArray(response.data.videos)) throw new Error('영상 설정을 불러오지 못했습니다.');
      if (mounted.current) apply(response.data);
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, '유튜브 영상 설정을 불러오지 못했습니다.'));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  useEffect(() => {
    if (focusVideo.current !== null) {
      document.getElementById(`yt-url-${focusVideo.current}`)?.focus();
      focusVideo.current = null;
    }
  }, [draft]);

  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved));
  const edit = patch => {
    setDraft(previous => ({ ...previous, ...patch }));
    setNotice('');
    setError('');
  };
  const editVideo = (key, patch) => {
    if ('url' in patch) setPlaying(null);
    edit({ videos: draft.videos.map(video => video.key === key ? { ...video, ...patch } : video) });
  };
  const add = () => {
    if (draft.videos.length >= MAX_HOME_VIDEOS) return;
    const key = ++serial.current;
    focusVideo.current = key;
    edit({ videos: [...draft.videos, { key, url: '', title: '', enabled: true }] });
  };
  const move = (index, delta) => {
    const videos = [...draft.videos];
    const target = index + delta;
    if (target < 0 || target >= videos.length) return;
    [videos[index], videos[target]] = [videos[target], videos[index]];
    edit({ videos });
  };
  const remove = key => {
    if (playing === key) setPlaying(null);
    edit({ videos: draft.videos.filter(video => video.key !== key) });
  };

  const save = async event => {
    event.preventDefault();
    if (!dirty || saving) return;
    setError('');
    let settings;
    try {
      settings = prepareYoutubeSettings(draft);
    } catch (e) {
      setError(e.message);
      return;
    }
    setSaving(true);
    setNotice('');
    try {
      const response = await homeYoutubeApi.save(settings);
      if (typeof response?.data?.title !== 'string' || !Array.isArray(response.data.videos)) throw new Error('저장 결과를 확인하지 못했습니다.');
      if (mounted.current) {
        apply(response.data);
        setNotice('메인 유튜브 영상 설정이 저장되었습니다.');
      }
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, '유튜브 영상 설정을 저장하지 못했습니다.'));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  if (loading) return <div className="spinner" role="status">영상 설정을 불러오는 중입니다.</div>;
  if (!draft) return <div className="yt-admin"><div className="alert alert-error" role="alert">{error}</div><button type="button" className="btn btn-secondary" onClick={load}>다시 시도</button></div>;
  const publicCount = draft.videos.filter(video => video.enabled).length;

  return (
    <form className="yt-admin" onSubmit={save} noValidate>
      <div className="admin-panel-header">
        <div><p>홈페이지 영상 목록과 채널 링크를 관리합니다.</p></div>
        <div className="yt-admin-actions">
          <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">홈페이지 보기 ↗</a>
          <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>{saving ? '저장 중...' : '영상 설정 저장'}</button>
        </div>
      </div>
      {error && <div className="alert alert-error" role="alert" ref={errorRef} tabIndex={-1}>{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      <section className="yt-admin-panel">
        <div className="yt-admin-section-heading"><h3>영상 영역 설정</h3></div>
        <div className="yt-admin-settings-fields">
        <div className="yt-admin-field"><label htmlFor="yt-section-title">영역 제목</label><input id="yt-section-title" className="form-control" value={draft.title} maxLength={100} disabled={saving} onChange={e => edit({ title: e.target.value })} /></div>
        <div className="yt-admin-field"><label htmlFor="yt-section-description">영역 설명</label><input id="yt-section-description" className="form-control" value={draft.description} maxLength={300} disabled={saving} onChange={e => edit({ description: e.target.value })} /></div>
        </div>
        <div className="yt-admin-field"><label htmlFor="yt-channel">유튜브 채널 주소</label><input id="yt-channel" className="form-control" value={draft.channelUrl} maxLength={500} disabled={saving} onChange={e => edit({ channelUrl: e.target.value })} placeholder="https://www.youtube.com/@채널이름" /><small>주소를 비우면 채널 바로가기 버튼이 표시되지 않습니다.</small></div>
      </section>
      <section className="yt-admin-panel">
        <div className="yt-admin-section-heading">
          <div><h3>영상 목록</h3><p>전체 {draft.videos.length} / {MAX_HOME_VIDEOS}개 · 공개 {publicCount}개</p></div>
          <button type="button" className="btn btn-secondary" disabled={saving || draft.videos.length >= MAX_HOME_VIDEOS} onClick={add}>+ 영상 추가</button>
        </div>
        {!draft.videos.length && <div className="yt-admin-empty">등록한 영상이 없습니다. 영상을 추가해 주세요.</div>}
        <div className="yt-admin-list">
          {draft.videos.map((video, index) => (
            <article className="yt-admin-item" key={video.key}>
              <div className="yt-admin-item-heading">
                <strong>영상 {index + 1}</strong>
                <span className={`yt-admin-status${video.enabled ? ' is-public' : ''}`}>{video.enabled ? '공개' : '비공개'}</span>
                <div className="yt-admin-order">
                  <button type="button" aria-label={`영상 ${index + 1} 위로 이동`} disabled={saving || index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" aria-label={`영상 ${index + 1} 아래로 이동`} disabled={saving || index === draft.videos.length - 1} onClick={() => move(index, 1)}>↓</button>
                  <button type="button" className="yt-admin-remove" aria-label={`영상 ${index + 1} 삭제`} disabled={saving} onClick={() => remove(video.key)}>삭제</button>
                </div>
              </div>
              <div className="yt-admin-item-body">
                <VideoPreview video={video} playing={playing === video.key} onPlay={() => setPlaying(video.key)} />
                <div className="yt-admin-fields">
                  <div className="yt-admin-field">
                    <label htmlFor={`yt-url-${video.key}`}>유튜브 영상 주소</label>
                    <input className="form-control" id={`yt-url-${video.key}`} value={video.url} maxLength={2000} placeholder="일반 영상, Shorts 또는 공유 링크 붙여넣기" disabled={saving} onChange={e => editVideo(video.key, { url: e.target.value })} />
                    {video.url && !parseYoutubeId(video.url) && <small className="yt-admin-invalid">올바른 유튜브 영상 주소를 입력해 주세요.</small>}
                  </div>
                  <div className="yt-admin-field"><label htmlFor={`yt-title-${video.key}`}>영상 제목</label><input className="form-control" id={`yt-title-${video.key}`} value={video.title} maxLength={150} placeholder="홈페이지에 표시할 제목" disabled={saving} onChange={e => editVideo(video.key, { title: e.target.value })} /></div>
                  <label className="yt-admin-check"><input type="checkbox" checked={video.enabled} disabled={saving} onChange={e => editVideo(video.key, { enabled: e.target.checked })} />홈페이지에 공개</label>
                </div>
              </div>
            </article>
          ))}
        </div>
        <small className="yt-admin-help">등록 순서대로 홈페이지에 표시됩니다. 유튜브에서 공개 또는 퍼가기 허용된 영상만 사이트 내 재생이 가능합니다. 모든 영상을 비공개하거나 삭제하면 영상 영역이 숨겨집니다.</small>
      </section>
      <div className="yt-admin-actions yt-admin-footer">
        <span>{dirty ? '저장하지 않은 변경사항이 있습니다.' : '현재 저장된 설정입니다.'}</span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={saving} onClick={() => { setDraft(makeDraft(DEFAULT_YOUTUBE)); setPlaying(null); setNotice('기본 설정을 불러왔습니다. 저장해야 홈페이지에 반영됩니다.'); setError(''); }}>기존 기본 영상 불러오기</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={saving || !dirty} onClick={() => { setDraft(saved); setPlaying(null); setNotice('변경사항을 취소했습니다.'); setError(''); }}>변경 취소</button>
        <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>{saving ? '저장 중...' : '영상 설정 저장'}</button>
      </div>
    </form>
  );
}
