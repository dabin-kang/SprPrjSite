import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { magazineApi, projectApi } from '../../api';
import { useAuth } from '../../hooks/useAuth';
import { sanitizeRichContent } from '../../utils/sanitizeRichContent';
import { getPublicStorageUrl } from '../../hooks/useSignedUrl';
import { Field, FormError, getErrorMessage, ListState, Pagination, useAdminList } from './CmsShared';
import RichContentEditor from './RichContentEditor';

const todayInKorea = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
const emptyMagazine = () => ({
  title: '',
  content: '',
  category: '',
  thumbnail: '',
  status: '0',
  magazineDate: todayInKorea(),
});

const CATEGORIES = ['비즈니스', '일상', '아이디어'];

function MagazinesTab({ editorMode = false }) {
  const navigate = useNavigate();
  const contentEditorRef = useRef(null);
  const { user } = useAuth();
  const account = user?.userId ?? user?.id;
  const draftPrefix = account == null ? null : 'spr-magazine-draft:v1:' + encodeURIComponent(String(account)) + ':';
  const baseRef = useRef('');
  const [editorSession, setEditorSession] = useState(0);
  const [bodyDraft, setBodyDraft] = useState('');
  const [draftNotice, setDraftNotice] = useState('');
  const list = useAdminList(editorMode ? magazineApi.getMyMagazines : magazineApi.getAdminMagazines, 'magazines');
  const [form, setForm] = useState(emptyMagazine);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formError, setFormError] = useState('');

  const draftKey = draftPrefix ? draftPrefix + (editingId ?? 'new') : null;

  // Browser-only drafts are scoped to the signed-in author and article.
  useEffect(() => {
    if (!formOpen || !draftKey || saving) return;
    const current = { ...form, content: bodyDraft };
    if (JSON.stringify(current) === baseRef.current) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ form: current, savedAt: new Date().toISOString() }));
      setDraftNotice('이 브라우저에 임시저장됨 · 서버에는 저장되지 않았습니다.');
    } catch {
      setDraftNotice('임시저장 공간이 부족하거나 차단되어 있습니다. 저장 버튼으로 글을 보관하세요.');
    }
  }, [form, bodyDraft, formOpen, draftKey, saving]);

  const clearDraft = () => {
    if (!draftKey) return;
    try {
      localStorage.removeItem(draftKey);
      baseRef.current = JSON.stringify({ ...form, content: bodyDraft });
      setDraftNotice('기기 임시저장을 삭제했습니다. 현재 편집 내용은 유지됩니다.');
    } catch {
      setDraftNotice('기기 임시저장을 삭제하지 못했습니다.');
    }
  };

  const openForm = (id, serverForm) => {
    if (formOpen && (!draftKey || draftNotice.includes('차단')) &&
        JSON.stringify({ ...form, content: bodyDraft }) !== baseRef.current &&
        !window.confirm('임시저장하지 못한 현재 글을 닫고 다른 글을 편집할까요?')) return;
    const cleanForm = { ...serverForm, content: sanitizeRichContent(serverForm.content || '') };
    baseRef.current = JSON.stringify(cleanForm);
    let next = cleanForm;
    let notice = '';
    if (draftPrefix) {
      try {
        const stored = JSON.parse(localStorage.getItem(draftPrefix + (id ?? 'new')) || 'null');
        if (stored?.form && typeof stored.form.content === 'string' &&
            typeof stored.form.title === 'string' && typeof stored.form.magazineDate === 'string') {
          const date = new Date(stored.savedAt);
          const when = Number.isNaN(date.valueOf()) ? '' : date.toLocaleString('ko-KR');
          if (window.confirm('이 브라우저에 저장된 작성 중인 글이 있습니다. ' + when +
              '\n복구하면 현재 서버의 글 대신 임시저장 내용을 편집합니다. 복구할까요?')) {
            next = {
              title: stored.form.title,
              content: sanitizeRichContent(stored.form.content),
              category: typeof stored.form.category === 'string' ? stored.form.category : cleanForm.category,
              thumbnail: typeof stored.form.thumbnail === 'string' ? stored.form.thumbnail : cleanForm.thumbnail,
              status: ['0', '1'].includes(stored.form.status) ? stored.form.status : cleanForm.status,
              magazineDate: stored.form.magazineDate,
            };
            notice = '기기 임시저장 내용을 복구했습니다.';
          } else {
            notice = '기존 임시저장은 다음 편집까지 유지됩니다.';
          }
        }
      } catch {
        notice = '기기 임시저장을 읽을 수 없습니다.';
      }
    }
    setEditingId(id);
    setForm(next);
    setBodyDraft(next.content);
    setDraftNotice(notice);
    setFormError('');
    setEditorSession(value => value + 1);
    setFormOpen(true);
  };

  const openCreate = () => openForm(null, emptyMagazine());

  const openEdit = (magazine) => openForm(magazine.magazineId, {
    title: magazine.title || '',
    content: magazine.content || '',
    category: magazine.category || '',
    thumbnail: magazine.thumbnail || '',
    status: String(magazine.status ?? 0),
    magazineDate: magazine.magazineDate || magazine.createdAt?.slice(0, 10) || todayInKorea(),
  });

  const removeSavedDraft = () => {
    if (!draftKey) return;
    try { localStorage.removeItem(draftKey); } catch { /* Server save is already complete. */ }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || uploadingImage) return;
    setFormError('');
    const payload = {
      ...form,
      title: form.title.trim(),
      content: contentEditorRef.current?.getContent().trim() ?? form.content.trim(),
      category: form.category || null,
      thumbnail: form.thumbnail.trim() || null,
      status: Number(form.status),
      magazineDate: form.magazineDate,
    };
    // Existing schema uses MySQL TEXT, which has a 65,535-byte capacity.
    if (new TextEncoder().encode(payload.content).length > 65535) {
      setFormError('본문이 현재 데이터베이스의 저장 가능 용량(65KB)을 초과했습니다. 내용을 줄여 주세요.');
      return;
    }
    setSaving(true);
    try {
      if (editingId === null) {
        const response = await magazineApi.createMagazine(payload);
        const magazineId = response?.data;
        if (!Number.isSafeInteger(magazineId) || magazineId <= 0) {
          throw new Error('등록한 매거진 ID를 확인할 수 없습니다.');
        }
        removeSavedDraft();
        setFormOpen(false);
        if (editorMode) {
          setEditingId(null);
          await list.reload();
        } else {
          navigate(`/magazine/${magazineId}`);
        }
        return;
      }

      await magazineApi.updateMagazine(editingId, payload);
      removeSavedDraft();
      setFormOpen(false);
      setEditingId(null);
      await list.reload();
    } catch (error) {
      setFormError(getErrorMessage(error, '매거진을 저장하지 못했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  const uploadContentImage = async (file) => {
    setUploadingImage(true);
    try {
      const response = await projectApi.uploadProjectImage(file, 'magazine-content');
      if (!response?.imageUrl) throw new Error('이미지 업로드 결과를 확인할 수 없습니다.');
      const publicUrl = getPublicStorageUrl(response.imageUrl);
      if (!publicUrl) throw new Error('업로드된 이미지 주소를 확인할 수 없습니다.');
      return publicUrl;
    } finally {
      setUploadingImage(false);
    }
  };

  const uploadThumbnail = async (file) => {
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('JPG, PNG, WEBP 이미지 파일만 선택할 수 있습니다.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('썸네일은 5MB 이하로 등록해 주세요.');
      return;
    }

    setUploadingImage(true);
    setFormError('');

    try {
      const response = await projectApi.uploadProjectImage(file, 'magazine-thumbnail');
      if (!response?.imageUrl) {
        throw new Error('썸네일 업로드 결과를 확인할 수 없습니다.');
      }

      const publicUrl = getPublicStorageUrl(response.imageUrl);
      if (!publicUrl) {
        throw new Error('업로드된 썸네일 주소를 확인할 수 없습니다.');
      }

      setForm((current) => ({
        ...current,
        thumbnail: publicUrl,
      }));
    } catch (error) {
      setFormError(getErrorMessage(error, '썸네일 업로드에 실패했습니다.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDelete = async (magazineId) => {
    if (!window.confirm('이 매거진을 삭제할까요?')) return;
    try {
      await magazineApi.deleteMagazine(magazineId);
      if (draftPrefix) {
        try { localStorage.removeItem(draftPrefix + magazineId); } catch { /* Deletion succeeded on server. */ }
      }
      await list.reload();
    } catch (error) {
      list.setError(getErrorMessage(error, '매거진을 삭제하지 못했습니다.'));
    }
  };

  return (
    <section>
      <div className="admin-panel-header">
        <div>
          <h2>{editorMode ? '내 매거진 관리' : '매거진 관리'}</h2>
          <p>{editorMode ? '본인이 작성한 매거진만 표시됩니다.' : `총 ${list.total}개`}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate} disabled={saving || uploadingImage}>
          매거진 등록
        </button>
      </div>

      {formOpen && (
        <form className="card admin-editor magazine-editor-form" onSubmit={handleSave}>
          <div className="card-body">
            <h3>{editingId === null ? '새 매거진 등록' : '매거진 수정'}</h3>
            {editingId === null && (
              <p className="admin-editor-hint">{editorMode ? '등록 완료 후 내 매거진 목록으로 돌아갑니다.' : '등록이 완료되면 매거진 상세 페이지로 이동합니다.'}</p>
            )}
            <Field label="제목">
              <input
                className="form-control magazine-title-input"
                placeholder="매거진 제목을 입력하세요"
                aria-label="매거진 제목"
                maxLength={200}
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Field>
            <div className="admin-form-grid">
              <Field label="게시 날짜">
                <input
                  className="form-control"
                  type="date"
                  required
                  value={form.magazineDate}
                  onChange={(e) => setForm({ ...form, magazineDate: e.target.value })}
                />
              </Field>
              <Field label="카테고리">
                <select
                  className="form-control"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="">선택 안 함</option>
                  {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </Field>
              <Field label="공개 상태">
                <select
                  className="form-control"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="0">비공개</option>
                  <option value="1">공개</option>
                </select>
              </Field>
            </div>
            <Field label="매거진 대표 썸네일">
              <div className="magazine-thumbnail-editor">
                {form.thumbnail ? (
                  <div className="magazine-thumbnail-preview">
                    <img
                      src={getPublicStorageUrl(form.thumbnail) || form.thumbnail}
                      alt={form.title ? `${form.title} 썸네일 미리보기` : '매거진 썸네일 미리보기'}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        setForm((current) => ({ ...current, thumbnail: '' }));
                        setFormError('');
                      }}
                      disabled={uploadingImage || saving}
                    >
                      이미지 제거
                    </button>
                  </div>
                ) : (
                  <div className="magazine-thumbnail-empty">
                    <span>선택한 썸네일이 없습니다.</span>
                  </div>
                )}
                <input
                  className="form-control"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="매거진 썸네일 이미지 파일 선택"
                  disabled={uploadingImage || saving}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    uploadThumbnail(file);
                  }}
                />
                <p className="admin-editor-hint">JPG, PNG, WEBP 이미지 / 최대 5MB</p>
                {uploadingImage && <p role="status">썸네일 업로드 중...</p>}
              </div>
            </Field>
            <Field label="내용">
              <RichContentEditor
                key={editorSession}
                ref={contentEditorRef}
                initialContent={form.content}
                disabled={saving || uploadingImage}
                onUploadImage={uploadContentImage}
                onContentChange={setBodyDraft}
              />
            </Field>
            <div className="magazine-draft-status" role="status">
              <span>{draftNotice || '작성한 내용은 현재 브라우저에 임시저장됩니다.'}</span>
              {draftKey && <button type="button" className="btn btn-sm btn-secondary" onClick={clearDraft} disabled={saving || uploadingImage}>기기 임시저장 삭제</button>}
            </div>
            <FormError>{formError}</FormError>
            <div className="admin-form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => {
                if ((!draftKey || draftNotice.includes('차단')) && JSON.stringify({ ...form, content: bodyDraft }) !== baseRef.current &&
                    !window.confirm('작성 중인 내용을 닫을까요?')) return;
                setFormOpen(false);
              }} disabled={saving || uploadingImage}>
                취소
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving || uploadingImage}>
                {uploadingImage ? '이미지 업로드 중...' : saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </form>
      )}

      <ListState loading={list.loading} error={list.error} empty={list.rows.length === 0 && '등록된 매거진이 없습니다.'}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>ID</th><th>제목</th><th>카테고리</th><th>조회수</th><th>상태</th><th>관리</th></tr>
            </thead>
            <tbody>
              {list.rows.map((magazine) => (
                <tr key={magazine.magazineId}>
                  <td>{magazine.magazineId}</td>
                  <td>{magazine.title}</td>
                  <td>{magazine.category || '-'}</td>
                  <td>{magazine.viewCount ?? 0}</td>
                  <td>{magazine.status === 1 ? '공개' : '비공개'}</td>
                  <td>
                    <div className="action-buttons">
                      {!editorMode && (
                        <Link
                          className="btn btn-sm btn-secondary"
                          to={`/magazine/${magazine.magazineId}`}
                        >
                          상세
                        </Link>
                      )}
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => openEdit(magazine)} disabled={saving || uploadingImage}>수정</button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(magazine.magazineId)} disabled={saving || uploadingImage || formOpen}>삭제</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ListState>
      <Pagination page={list.page} totalPages={list.totalPages} onChange={list.setPage} />
    </section>
  );
}

export default MagazinesTab;
