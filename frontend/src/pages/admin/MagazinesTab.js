import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { magazineApi, projectApi } from '../../api';
import { getPublicStorageUrl } from '../../hooks/useSignedUrl';
import { Field, FormError, getErrorMessage, ListState, Pagination, useAdminList } from './CmsShared';
import RichContentEditor from './RichContentEditor';

const EMPTY_MAGAZINE = {
  title: '',
  content: '',
  category: '',
  thumbnail: '',
  status: '0',
  magazineDate: new Date().toISOString().slice(0, 10),
};

const CATEGORIES = ['비즈니스', '일상', '아이디어'];

function MagazinesTab({ editorMode = false }) {
  const navigate = useNavigate();
  const contentEditorRef = useRef(null);
  const list = useAdminList(editorMode ? magazineApi.getMyMagazines : magazineApi.getAdminMagazines, 'magazines');
  const [form, setForm] = useState(EMPTY_MAGAZINE);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_MAGAZINE });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (magazine) => {
    setEditingId(magazine.magazineId);
    setForm({
      title: magazine.title || '',
      content: magazine.content || '',
      category: magazine.category || '',
      thumbnail: magazine.thumbnail || '',
      status: String(magazine.status ?? 0),
      magazineDate: magazine.magazineDate || magazine.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || uploadingImage) return;
    setSaving(true);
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
    try {
      if (editingId === null) {
        const response = await magazineApi.createMagazine(payload);
        const magazineId = response?.data;
        if (!Number.isSafeInteger(magazineId) || magazineId <= 0) {
          throw new Error('등록한 매거진 ID를 확인할 수 없습니다.');
        }
        if (editorMode) {
          setFormOpen(false);
          setEditingId(null);
          await list.reload();
        } else {
          navigate(`/magazine/${magazineId}`);
        }
        return;
      }

      await magazineApi.updateMagazine(editingId, payload);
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
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          매거진 등록
        </button>
      </div>

      {formOpen && (
        <form className="card admin-editor" onSubmit={handleSave}>
          <div className="card-body">
            <h3>{editingId === null ? '새 매거진 등록' : '매거진 수정'}</h3>
            {editingId === null && (
              <p className="admin-editor-hint">등록이 완료되면 매거진 상세 페이지로 이동합니다.</p>
            )}
            <Field label="제목">
              <input
                className="form-control"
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
                ref={contentEditorRef}
                initialContent={form.content}
                disabled={saving || uploadingImage}
                onUploadImage={uploadContentImage}
              />
            </Field>
            <FormError>{formError}</FormError>
            <div className="admin-form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)} disabled={saving || uploadingImage}>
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
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => openEdit(magazine)}>수정</button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(magazine.magazineId)}>삭제</button>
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
