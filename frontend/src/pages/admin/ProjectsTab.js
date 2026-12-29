import React, { useEffect, useRef, useState } from 'react';
import { projectApi, projectAttachmentApi } from '../../api';
import ProjectAttachmentList from '../../components/ProjectAttachmentList';
import { ATTACHMENT_ACCEPT, MAX_PROJECT_ATTACHMENTS, validateAttachment } from '../../utils/projectAttachments';
import { getPublicStorageUrl } from '../../hooks/useSignedUrl';
import { Field, FormError, getErrorMessage, ListState, Pagination, useAdminList } from './CmsShared';
import RichContentEditor from './RichContentEditor';

const emptySection = () => ({
  title: '',
  content: '',
  sectionType: 'TEXT',
  sortOrder: 0,
  images: [],
});

const emptyProject = () => ({
  title: '',
  description: '',
  slug: '',
  projectNo: '',
  category: '',
  techStack: '',
  projectUrl: '',
  imageUrl: '',
  sortOrder: 0,
  status: '0',
  sections: [],
  attachments: [],
});

function ProjectsTab() {
  const sectionEditorRefs = useRef(new Map());
  const attachmentInput = useRef(null);
  const pendingAttachments = useRef(new Set());
  const mounted = useRef(false);
  const savingRef = useRef(false);
  const [attaching, setAttaching] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const list = useAdminList(projectApi.getAdminProjects, 'projects');
  const [form, setForm] = useState(emptyProject);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  const discardPending = () => {
    for (const id of pendingAttachments.current) projectAttachmentApi.discard(id).catch(() => {});
    pendingAttachments.current.clear();
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!savingRef.current) {
        for (const id of pendingAttachments.current) projectAttachmentApi.discard(id).catch(() => {});
        pendingAttachments.current.clear();
      }
    };
  }, []);

  const openCreate = () => {
    discardPending();
    setAttachmentNotice('');
    setAttachmentError('');
    setEditingId(null);
    setForm(emptyProject());
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = async (projectId) => {
    setLoadingProject(true);
    setFormError('');
    try {
      const response = await projectApi.getAdminProject(projectId);
      const project = response?.data;
      if (!project?.projectId) throw new Error('프로젝트 상세 응답이 올바르지 않습니다.');
      discardPending();
      setAttachmentNotice('');
      setAttachmentError('');
      setEditingId(project.projectId);
      setForm({
        title: project.title || '',
        description: project.description || '',
        slug: project.slug || '',
        projectNo: String(project.projectNo ?? ''),
        category: project.category || '',
        techStack: project.techStack || '',
        projectUrl: project.projectUrl || '',
        imageUrl: project.imageUrl || '',
        sortOrder: Number(project.sortOrder ?? 0),
        status: String(project.status ?? 0),
        attachments: project.attachments || [],
        sections: (project.sections || []).map((section, index) => ({
          title: section.title || '',
          content: section.content || '',
          sectionType: section.sectionType || 'TEXT',
          sortOrder: Number(section.sortOrder ?? index),
          images: (section.images || []).map((image, imageIndex) => ({
            imageUrl: image.imageUrl || '',
            imageAlt: image.imageAlt || '',
            imageType: image.imageType || 'CONTENT',
            sortOrder: Number(image.sortOrder ?? imageIndex),
          })),
        })),
      });
      setFormOpen(true);
    } catch (error) {
      list.setError(getErrorMessage(error, '프로젝트 정보를 불러오지 못했습니다.'));
    } finally {
      setLoadingProject(false);
    }
  };

  const uploadImage = async (file, onComplete) => {
    if (!file) return;
    if (!form.slug.trim()) {
      setFormError('이미지를 올리기 전에 프로젝트 URL 식별자를 입력해 주세요.');
      return;
    }
    setUploading(true);
    setFormError('');
    try {
      const response = await projectApi.uploadProjectImage(file, form.slug.trim());
      if (!response?.imageUrl) throw new Error(response?.message || '업로드 결과를 확인할 수 없습니다.');
      onComplete(response.imageUrl);
    } catch (error) {
      setFormError(getErrorMessage(error, '이미지를 업로드하지 못했습니다.'));
    } finally {
      setUploading(false);
    }
  };

  const uploadInlineImage = async (file) => {
    if (!form.slug.trim()) {
      throw new Error('본문 이미지를 올리기 전에 프로젝트 URL 식별자를 입력해 주세요.');
    }

    setUploading(true);
    try {
      const response = await projectApi.uploadProjectImage(file, form.slug.trim());
      if (!response?.imageUrl) throw new Error('이미지 업로드 결과를 확인할 수 없습니다.');
      const publicUrl = getPublicStorageUrl(response.imageUrl);
      if (!publicUrl) throw new Error('업로드된 이미지 주소를 확인할 수 없습니다.');
      return publicUrl;
    } finally {
      setUploading(false);
    }
  };

  const uploadAttachments = async (files) => {
    if (attaching || uploading || saving || !files.length) return;
    const selected = Array.from(files);
    setAttachmentError('');
    setAttachmentNotice('');
    if (selected.length + form.attachments.length > MAX_PROJECT_ATTACHMENTS) {
      setAttachmentError('첨부파일은 최대 10개까지 등록할 수 있습니다.');
      return;
    }
    for (const file of selected) {
      const error = validateAttachment(file);
      if (error) { setAttachmentError(`${file.name}: ${error}`); return; }
    }
    setAttaching(true);
    let uploaded = 0;
    try {
      for (const file of selected) {
        if (!mounted.current) break;
        const response = await projectAttachmentApi.upload(file);
        const item = response?.data;
        if (!item?.fileId || !item.fileName || item.sizeBytes !== file.size) throw new Error('첨부파일 업로드 결과를 확인할 수 없습니다.');
        if (!mounted.current) { await projectAttachmentApi.discard(item.fileId).catch(() => {}); break; }
        pendingAttachments.current.add(item.fileId);
        setForm(current => ({ ...current, attachments: [...current.attachments, item] }));
        uploaded++;
      }
      if (mounted.current && uploaded) setAttachmentNotice(`${uploaded}개 파일이 첨부되었습니다. 프로젝트를 저장하면 다운로드할 수 있습니다.`);
    } catch (error) {
      if (mounted.current) setAttachmentError(getErrorMessage(error, '첨부파일을 업로드하지 못했습니다.'));
    } finally {
      if (mounted.current) setAttaching(false);
    }
  };
  const removeAttachment = item => {
    setForm(current => ({ ...current, attachments: current.attachments.filter(file => file.fileId !== item.fileId) }));
    setAttachmentNotice('프로젝트를 저장하면 파일 목록에 반영됩니다.');
    if (pendingAttachments.current.delete(item.fileId)) {
      projectAttachmentApi.discard(item.fileId).catch(() => {});
    }
  };
  const moveAttachment = (index, delta) => {
    setForm(current => {
      const attachments = [...current.attachments];
      const target = index + delta;
      if (target < 0 || target >= attachments.length) return current;
      [attachments[index], attachments[target]] = [attachments[target], attachments[index]];
      return { ...current, attachments };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || uploading || attaching) return;
    savingRef.current = true;
    setSaving(true);
    setFormError('');
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      slug: form.slug.trim(),
      projectNo: Number(form.projectNo),
      category: form.category.trim(),
      techStack: form.techStack.trim(),
      projectUrl: form.projectUrl.trim(),
      imageUrl: form.imageUrl.trim(),
      sortOrder: Number(form.sortOrder),
      status: Number(form.status),
      attachmentIds: form.attachments.map(file => file.fileId),
      sections: form.sections.map((section, index) => ({
        ...section,
        title: section.title.trim(),
        content: sectionEditorRefs.current.get(index)?.getContent().trim() ?? section.content.trim(),
        sortOrder: Number(section.sortOrder ?? index),
        images: section.images.map((image, imageIndex) => ({
          ...image,
          imageUrl: image.imageUrl.trim(),
          imageAlt: image.imageAlt.trim(),
          sortOrder: Number(image.sortOrder ?? imageIndex),
        })),
      })),
    };
    try {
      if (editingId === null) await projectApi.createProject(payload);
      else await projectApi.updateProject(editingId, payload);
      pendingAttachments.current.clear();
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyProject());
      await list.reload();
    } catch (error) {
      setFormError(getErrorMessage(error, '프로젝트를 저장하지 못했습니다.'));
    } finally {
      savingRef.current = false;
      if (!mounted.current) discardPending();
      else setSaving(false);
    }
  };

  const deleteProject = async (project) => {
    if (!window.confirm(`"${project.title}" 프로젝트를 삭제할까요?`)) return;
    try {
      await projectApi.deleteProject(project.projectId);
      await list.reload();
    } catch (error) {
      list.setError(getErrorMessage(error, '프로젝트를 삭제하지 못했습니다.'));
    }
  };

  const updateSection = (sectionIndex, changes) => {
    setForm((current) => ({
      ...current,
      sections: current.sections.map((section, index) =>
        index === sectionIndex ? { ...section, ...changes } : section),
    }));
  };

  const updateImage = (sectionIndex, imageIndex, changes) => {
    const sections = form.sections.map((section, index) => (
      index === sectionIndex
        ? {
          ...section,
          images: section.images.map((image, currentImageIndex) =>
            currentImageIndex === imageIndex ? { ...image, ...changes } : image),
        }
        : section
    ));
    setForm({ ...form, sections });
  };

  return (
    <section>
      <div className="admin-panel-header">
        <div>
          <h2>프로젝트 관리</h2>
          <p>총 {list.total}개</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate} disabled={saving || uploading || attaching || loadingProject}>
          프로젝트 등록
        </button>
      </div>

      {loadingProject && <div className="spinner" role="status">프로젝트를 불러오는 중...</div>}

      {formOpen && (
        <form className="card admin-editor" onSubmit={handleSave}>
          <div className="card-body">
            <h3>{editingId === null ? '새 프로젝트 등록' : '프로젝트 수정'}</h3>
            <div className="admin-form-grid">
              <Field label="제목">
                <input className="form-control" maxLength={200} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label="URL 식별자">
                <input className="form-control" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              </Field>
              <Field label="표시 번호">
                <input className="form-control" type="number" min="1" required value={form.projectNo} onChange={(e) => setForm({ ...form, projectNo: e.target.value })} />
              </Field>
              <Field label="분류">
                <input className="form-control" maxLength={100} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </Field>
              <Field label="기술·태그">
                <input className="form-control" maxLength={500} value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} />
              </Field>
              <Field label="외부 프로젝트 URL">
                <input className="form-control" type="url" maxLength={500} value={form.projectUrl} onChange={(e) => setForm({ ...form, projectUrl: e.target.value })} />
              </Field>
              <Field label="정렬 순서">
                <input className="form-control" type="number" min="0" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} />
              </Field>
              <Field label="공개 상태">
                <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="0">임시 저장</option>
                  <option value="1">공개</option>
                  <option value="2">비공개</option>
                </select>
              </Field>
            </div>
            <Field label="요약">
              <textarea className="form-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Field label="대표 이미지 경로">
              <input className="form-control" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
              <input
                className="form-control"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading || saving || attaching}
                onChange={(e) => uploadImage(e.target.files?.[0], (imageUrl) => setForm((current) => ({ ...current, imageUrl })))}
              />
            </Field>

            <section className="project-attachments" aria-label="프로젝트 첨부파일">
              <div className="attachment-heading">
                <div><h4>첨부파일</h4><p>{form.attachments.length} / {MAX_PROJECT_ATTACHMENTS}개 · 파일당 최대 10MB</p></div>
                <button type="button" className="btn btn-secondary btn-sm" disabled={saving || uploading || attaching || form.attachments.length >= MAX_PROJECT_ATTACHMENTS}
                  onClick={() => attachmentInput.current?.click()}>{attaching ? '파일 업로드 중…' : '+ 파일 첨부'}</button>
              </div>
              <input ref={attachmentInput} className="attachment-file-input" type="file" accept={ATTACHMENT_ACCEPT} multiple aria-label="프로젝트 첨부파일 선택"
                disabled={saving || uploading || attaching} onChange={event => { const files = Array.from(event.target.files || []); event.target.value = ''; uploadAttachments(files); }} />
              {attachmentError && <div className="alert alert-error" role="alert">{attachmentError}</div>}
              {attachmentNotice && <div className="alert alert-success" role="status">{attachmentNotice}</div>}
              {!form.attachments.length && <div className="attachment-empty">프로젝트 방문자에게 제공할 파일을 추가하세요.</div>}
              <ProjectAttachmentList files={form.attachments} fetchFile={projectAttachmentApi.downloadAdmin}
                disabled={saving || attaching || uploading} onRemove={removeAttachment} onMove={moveAttachment} />
              <p className="attachment-help">PDF, 한글(HWP/HWPX), Word, Excel, PowerPoint, ZIP, TXT, CSV, 이미지 파일 · 공개 프로젝트에서만 다운로드할 수 있습니다.</p>
            </section>

            <div className="admin-section-heading">
              <h4>상세 콘텐츠 섹션</h4>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setForm({ ...form, sections: [...form.sections, emptySection()] })}>
                섹션 추가
              </button>
            </div>
            {form.sections.map((section, sectionIndex) => (
              <fieldset className="admin-section-editor" key={`section-${sectionIndex}`}>
                <legend>섹션 {sectionIndex + 1}</legend>
                <div className="admin-form-grid">
                  <Field label="섹션 제목">
                    <input className="form-control" maxLength={200} required value={section.title} onChange={(e) => updateSection(sectionIndex, { title: e.target.value })} />
                  </Field>
                  <Field label="섹션 유형">
                    <select className="form-control" value={section.sectionType} onChange={(e) => updateSection(sectionIndex, { sectionType: e.target.value })}>
                      <option value="TEXT">텍스트</option>
                      <option value="GALLERY">이미지 갤러리</option>
                    </select>
                  </Field>
                  <Field label="정렬 순서">
                    <input className="form-control" type="number" min="0" value={section.sortOrder} onChange={(e) => updateSection(sectionIndex, { sortOrder: Number(e.target.value) })} />
                  </Field>
                </div>
                <Field label="본문">
                  <RichContentEditor
                    ref={(editor) => {
                      if (editor) sectionEditorRefs.current.set(sectionIndex, editor);
                      else sectionEditorRefs.current.delete(sectionIndex);
                    }}
                    initialContent={section.content}
                    disabled={saving || uploading || attaching}
                    onUploadImage={uploadInlineImage}
                    onAttachFile={form.attachments.length < MAX_PROJECT_ATTACHMENTS ? () => attachmentInput.current?.click() : undefined}
                  />
                </Field>
                <div className="admin-section-heading">
                  <strong>섹션 이미지</strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => updateSection(sectionIndex, {
                      images: [...section.images, { imageUrl: '', imageAlt: '', imageType: 'CONTENT', sortOrder: section.images.length }],
                    })}
                  >
                    이미지 추가
                  </button>
                </div>
                {section.images.map((image, imageIndex) => (
                  <div className="admin-image-row" key={`image-${imageIndex}`}>
                    <Field label="이미지 경로">
                      <input className="form-control" required value={image.imageUrl} onChange={(e) => updateImage(sectionIndex, imageIndex, { imageUrl: e.target.value })} />
                      <input
                        className="form-control"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading || saving || attaching}
                        onChange={(e) => uploadImage(e.target.files?.[0], (imageUrl) => updateImage(sectionIndex, imageIndex, { imageUrl }))}
                      />
                    </Field>
                    <Field label="대체 텍스트">
                      <input className="form-control" maxLength={300} value={image.imageAlt} onChange={(e) => updateImage(sectionIndex, imageIndex, { imageAlt: e.target.value })} />
                    </Field>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => updateSection(sectionIndex, { images: section.images.filter((_, index) => index !== imageIndex) })}
                    >
                      이미지 제거
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => setForm({
                    ...form,
                    sections: form.sections.filter((_, index) => index !== sectionIndex),
                  })}
                >
                  섹션 제거
                </button>
              </fieldset>
            ))}

            <FormError>{formError}</FormError>
            <div className="admin-form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => { discardPending(); setFormOpen(false); }} disabled={saving || uploading || attaching}>
                취소
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving || uploading || attaching}>
                {attaching ? '파일 업로드 중...' : uploading ? '이미지 업로드 중...' : saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </form>
      )}

      <ListState loading={list.loading} error={list.error} empty={list.rows.length === 0 && '등록된 프로젝트가 없습니다.'}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>번호</th><th>프로젝트</th><th>URL</th><th>분류</th><th>상태</th><th>관리</th></tr>
            </thead>
            <tbody>
              {list.rows.map((project) => (
                <tr key={project.projectId}>
                  <td>{project.projectNo ?? '-'}</td>
                  <td>{project.title}</td>
                  <td>{project.slug || '-'}</td>
                  <td>{project.category || '-'}</td>
                  <td>{project.status === 1 ? '공개' : project.status === 2 ? '비공개' : '임시 저장'}</td>
                  <td>
                    <div className="action-buttons">
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => openEdit(project.projectId)} disabled={loadingProject || saving || uploading || attaching}>수정</button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => deleteProject(project)} disabled={saving || uploading || attaching}>삭제</button>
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

export default ProjectsTab;
