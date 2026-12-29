import { attachmentExtension, validateAttachment, formatAttachmentSize, saveAttachment, MAX_ATTACHMENT_BYTES } from './projectAttachments';

test('accepts supported file types and case-insensitive extensions', () => {
  for (const name of ['자료.PDF', '계획서.hwp', '보고서.hwpx', 'a.docx', 'a.xlsx', 'a.pptx', 'a.zip', 'a.csv', 'a.png']) {
    expect(validateAttachment({ name, size: 10 })).toBe('');
  }
  expect(attachmentExtension('x.PDF')).toBe('.pdf');
});
test('rejects empty, too large, unsupported and unsafe file names', () => {
  for (const file of [
    { name: 'empty.pdf', size: 0 }, { name: 'big.pdf', size: MAX_ATTACHMENT_BYTES + 1 },
    { name: 'script.html', size: 10 }, { name: '../a.pdf', size: 10 },
    { name: 'bad\\path.pdf', size: 10 },
  ]) expect(validateAttachment(file)).not.toBe('');
});
test('formats sizes and rejects an incomplete download', () => {
  expect(formatAttachmentSize(1024)).toBe('1.0 KB');
  expect(formatAttachmentSize(1024 * 1024)).toBe('1.0 MB');
  expect(() => saveAttachment(new Blob(['short']), { sizeBytes: 10, fileName: 'a.pdf' })).toThrow('크기');
});
