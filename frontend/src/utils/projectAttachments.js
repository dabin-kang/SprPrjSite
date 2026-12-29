export const MAX_PROJECT_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = '.pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv,.jpg,.jpeg,.png,.webp';
const EXTENSIONS = new Set(ATTACHMENT_ACCEPT.split(','));

export function attachmentExtension(name) {
  const dot = String(name || '').lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

export function validateAttachment(file) {
  if (!file || !file.size || file.size > MAX_ATTACHMENT_BYTES) return '파일은 10MB 이하의 비어 있지 않은 파일만 등록할 수 있습니다.';
  if (file.name.length > 200 || /[/\\]/.test(file.name) || Array.from(file.name).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return '올바른 파일 이름을 사용해 주세요 (200자 이내).';
  if (!EXTENSIONS.has(attachmentExtension(file.name))) return '지원되는 문서, 압축, 텍스트 또는 이미지 파일을 선택해 주세요.';
  return '';
}

export function formatAttachmentSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function saveAttachment(blob, file) {
  if (!(blob instanceof Blob) || blob.size !== file.sizeBytes) throw new Error('파일 크기가 올바르지 않습니다. 다시 시도해 주세요.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
