import React, { useState } from 'react';
import { attachmentExtension, formatAttachmentSize, saveAttachment } from '../utils/projectAttachments';
import './ProjectAttachmentList.css';

function AttachmentDownload({ file, fetchFile, disabled }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setError('');
    try { saveAttachment(await fetchFile(file.fileId), file); }
    catch (e) { setError(typeof e === 'string' ? e : (e?.message || '다운로드에 실패했습니다. 다시 시도해 주세요.')); }
    finally { setDownloading(false); }
  };
  return (
    <div className="attachment-download">
      <button type="button" className="btn btn-sm btn-secondary" disabled={disabled || downloading} onClick={download} aria-label={`${file.fileName} 다운로드`}>
        {downloading ? '받는 중…' : '↓ 다운로드'}
      </button>
      {error && <small role="alert" className="attachment-error">{error}</small>}
    </div>
  );
}

export default function ProjectAttachmentList({ files = [], fetchFile, disabled = false, onRemove, onMove }) {
  if (!files.length) return null;
  return (
    <ul className="project-attachment-list">
      {files.map((file, index) => (
        <li key={file.fileId} className="project-attachment-item">
          <span className="attachment-type" aria-hidden="true">{attachmentExtension(file.fileName).slice(1).toUpperCase() || 'FILE'}</span>
          <div className="attachment-info">
            <strong>{file.fileName}</strong>
            <small>{formatAttachmentSize(file.sizeBytes)}</small>
          </div>
          <div className="attachment-actions">
            <AttachmentDownload file={file} fetchFile={fetchFile} disabled={disabled} />
            {onMove && <div className="attachment-order">
              <button type="button" aria-label={`${file.fileName} 위로 이동`} disabled={disabled || index === 0} onClick={() => onMove(index, -1)}>↑</button>
              <button type="button" aria-label={`${file.fileName} 아래로 이동`} disabled={disabled || index === files.length - 1} onClick={() => onMove(index, 1)}>↓</button>
            </div>}
            {onRemove && <button type="button" className="btn btn-sm btn-danger" disabled={disabled} aria-label={`${file.fileName} 제거`} onClick={() => onRemove(file)}>제거</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}
