import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EDITOR_FONTS, getYouTubeEmbedUrl, safeRichUrl, sanitizeRichContent } from '../../utils/sanitizeRichContent';
import '../../utils/richArticle.css';
import './RichContentEditor.css';

const FONT_SIZES = ['12', '14', '16', '18', '20', '24', '28', '32', '40', '48', '56'];
const BLOCKS = [['p', '본문'], ['h1', '큰 제목'], ['h2', '제목 2'], ['h3', '제목 3'], ['h4', '제목 4'], ['blockquote', '인용문'], ['pre', '코드 블록']];
const BLOCK_SELECTOR = 'p,div,h1,h2,h3,h4,blockquote,li,pre,td,th,figcaption';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_HISTORY = 60;

function escapeText(value) {
  const node = document.createElement('span');
  node.textContent = value;
  return node.innerHTML;
}
function pathTo(root, node) {
  const path = [];
  while (node !== root && node?.parentNode) {
    path.unshift(Array.prototype.indexOf.call(node.parentNode.childNodes, node));
    node = node.parentNode;
  }
  return node === root ? path : null;
}
function nodeAt(root, path) {
  return path?.reduce((node, index) => node?.childNodes[index], root);
}
function snapshotRange(root, range) {
  if (!range || !root.contains(range.commonAncestorContainer)) return null;
  return {
    start: pathTo(root, range.startContainer), startOffset: range.startOffset,
    end: pathTo(root, range.endContainer), endOffset: range.endOffset,
  };
}
function restoreSnapshot(root, selection) {
  if (!selection) return null;
  const start = nodeAt(root, selection.start);
  const end = nodeAt(root, selection.end);
  if (!start || !end) return null;
  try {
    const range = document.createRange();
    range.setStart(start, selection.startOffset);
    range.setEnd(end, selection.endOffset);
    return range;
  } catch { return null; }
}
function selectedTexts(root, range) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue || !range.intersectsNode(node)) continue;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.nodeValue.length;
    if (end > start) texts.push({ node, start, end });
  }
  return texts;
}
function htmlContent(root) {
  if (!root) return '';
  const html = sanitizeRichContent(root.innerHTML);
  const container = document.createElement('div');
  container.innerHTML = html;
  return container.textContent.replace(/\u00a0/g, ' ').trim() || container.querySelector('img,iframe,hr,table') ? html : '';
}

function ToolButton({ children, title, disabled, onClick, active = false }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={active || undefined}
      disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}
function ToolSelect({ label, options, disabled, onChange }) {
  return (
    <select aria-label={label} title={label} value="" disabled={disabled}
      onChange={event => { if (event.target.value) onChange(event.target.value); }}>
      <option value="">{label}</option>
      {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select>
  );
}

function RichContentEditor({ initialContent, disabled = false, onUploadImage, onContentChange, onAttachFile }, ref) {
  const editorRef = useRef(null);
  const fileRef = useRef(null);
  const rangeRef = useRef(null);
  const historyRef = useRef({ items: [], index: 0, typedAt: 0 });
  const composingRef = useRef(false);
  const commandRef = useRef(false);
  const selectedImageRef = useRef(null);
  const aliveRef = useRef(true);
  const uploadRef = useRef(false);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [panel, setPanel] = useState('');
  const [panelValues, setPanelValues] = useState({});
  const [previewMode, setPreviewMode] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [fullScreen, setFullScreen] = useState(false);
  const [stats, setStats] = useState({ chars: 0, words: 0 });
  const [historyStatus, setHistoryStatus] = useState({ undo: false, redo: false });

  useImperativeHandle(ref, () => ({ getContent: () => htmlContent(editorRef.current) }), []);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);
  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    root.innerHTML = sanitizeRichContent(initialContent || '');
    rangeRef.current = null;
    selectedImageRef.current = null;
    historyRef.current = { items: [{ html: root.innerHTML, selection: null }], index: 0, typedAt: 0 };
    const text = root.textContent.trim();
    setStats({ chars: Array.from(text).length, words: text ? text.split(/\s+/).length : 0 });
    setHistoryStatus({ undo: false, redo: false });
    setPreviewMode('');
    setPanel('');
  }, [initialContent]);

  const saveSelection = () => {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) rangeRef.current = range.cloneRange();
  };
  const getRange = () => {
    const root = editorRef.current;
    if (!root) return null;
    if (rangeRef.current && root.contains(rangeRef.current.commonAncestorContainer)) return rangeRef.current.cloneRange();
    const range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    return range;
  };
  const setRange = (range, focus = true) => {
    if (!range || !editorRef.current) return;
    if (focus) editorRef.current.focus();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    rangeRef.current = range.cloneRange();
  };
  const emit = () => {
    const root = editorRef.current;
    if (!root) return;
    const text = (root.innerText || root.textContent || '').trim();
    setStats({ chars: Array.from(text).length, words: text ? text.split(/\s+/).length : 0 });
    onContentChange?.(htmlContent(root));
  };
  const record = (typing = false) => {
    const root = editorRef.current;
    if (!root) return;
    saveSelection();
    const history = historyRef.current;
    const entry = { html: root.innerHTML, selection: snapshotRange(root, rangeRef.current) };
    if (history.items[history.index]?.html !== entry.html) {
      const now = Date.now();
      const group = typing && history.typedAt && now - history.typedAt < 700 && history.index > 0 && history.index === history.items.length - 1;
      history.items = history.items.slice(0, history.index + 1);
      if (group) history.items[history.index] = entry;
      else {
        history.items.push(entry);
        if (history.items.length > MAX_HISTORY) history.items.shift();
        history.index = history.items.length - 1;
      }
      history.typedAt = typing ? now : 0;
    } else if (!typing) history.typedAt = 0;
    setHistoryStatus({ undo: history.index > 0, redo: history.index < history.items.length - 1 });
    emit();
  };
  const historyMove = delta => {
    const root = editorRef.current;
    const history = historyRef.current;
    const next = history.index + delta;
    if (!root || next < 0 || next >= history.items.length) return;
    history.index = next;
    history.typedAt = 0;
    root.innerHTML = history.items[next].html;
    rangeRef.current = null;
    selectedImageRef.current = null;
    setRange(restoreSnapshot(root, history.items[next].selection) || getRange());
    setHistoryStatus({ undo: next > 0, redo: next < history.items.length - 1 });
    setPanel('');
    emit();
  };

  const command = (name, value = null) => {
    const range = getRange();
    if (!range) return;
    setRange(range);
    commandRef.current = true;
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(name, false, value);
    } finally { commandRef.current = false; }
    setMessage('');
    record();
  };
  const styleSelection = (property, value) => {
    const range = getRange();
    if (!range || range.collapsed) {
      setMessage('서식을 바꿀 글자를 먼저 선택하세요.');
      return;
    }
    const texts = selectedTexts(editorRef.current, range);
    if (!texts.length) return;
    const nodes = [];
    for (const { node, start, end } of texts.reverse()) {
      const piece = document.createRange();
      piece.setStart(node, start);
      piece.setEnd(node, end);
      const span = document.createElement('span');
      span.style[property] = value;
      piece.surroundContents(span);
      nodes.unshift(span);
    }
    const next = document.createRange();
    next.setStartBefore(nodes[0]);
    next.setEndAfter(nodes[nodes.length - 1]);
    setRange(next);
    setMessage('');
    record();
  };
  const blockStyle = (property, value) => {
    const root = editorRef.current;
    let range = getRange();
    if (!range) return;
    const findBlock = node => {
      const el = node.nodeType === 1 ? node : node.parentElement;
      const block = el?.closest(BLOCK_SELECTOR);
      return block && block !== root && root.contains(block) ? block : null;
    };
    if (!findBlock(range.startContainer)) {
      setRange(range);
      document.execCommand('formatBlock', false, 'p');
      saveSelection();
      range = getRange();
    }
    const blocks = new Set(selectedTexts(root, range).map(({ node }) => findBlock(node)).filter(Boolean));
    const start = findBlock(range.startContainer);
    if (start) blocks.add(start);
    for (const block of blocks) {
      block.style[property] = typeof value === 'function' ? value(block) : value;
    }
    setRange(range);
    record();
  };
  const cursorElement = () => {
    const node = getRange()?.startContainer;
    return node?.nodeType === 1 ? node : node?.parentElement;
  };
  const currentCell = () => {
    const cell = cursorElement()?.closest('td,th');
    return cell && editorRef.current.contains(cell) ? cell : null;
  };
  const closestInEditor = selector => {
    const el = cursorElement()?.closest(selector);
    return el && editorRef.current.contains(el) && el !== editorRef.current ? el : null;
  };
  const insertHtml = (html, preferredRange = null) => {
    const range = preferredRange && editorRef.current.contains(preferredRange.commonAncestorContainer)
      ? preferredRange : getRange();
    if (!range) return;
    setRange(range);
    const safe = sanitizeRichContent(html);
    if (!safe) return;
    commandRef.current = true;
    let inserted;
    try { inserted = document.execCommand('insertHTML', false, safe); }
    finally { commandRef.current = false; }
    if (!inserted) {
      range.deleteContents();
      const fragment = range.createContextualFragment(safe);
      const last = fragment.lastChild;
      range.insertNode(fragment);
      if (last) { range.setStartAfter(last); range.collapse(true); setRange(range); }
    }
    setMessage('');
    record();
  };
  const formatBlock = tag => {
    const range = getRange();
    if (!range) return;
    command('formatBlock', tag);
  };
  const checklist = () => {
    const list = closestInEditor('ul');
    if (list) {
      if (list.dataset.checklist === 'true') {
        delete list.dataset.checklist;
        Array.from(list.children).forEach(li => delete li.dataset.checked);
      } else {
        list.dataset.checklist = 'true';
        Array.from(list.children).forEach(li => { li.dataset.checked = 'false'; });
      }
      record();
      return;
    }
    command('insertUnorderedList');
    const created = closestInEditor('ul');
    if (created) {
      created.dataset.checklist = 'true';
      Array.from(created.children).forEach(li => { li.dataset.checked = 'false'; });
      record();
    }
  };
  const toggleCheck = () => {
    const li = closestInEditor('ul[data-checklist="true"] > li');
    if (!li) { setMessage('체크리스트 항목에 커서를 놓아 주세요.'); return; }
    li.dataset.checked = li.dataset.checked === 'true' ? 'false' : 'true';
    record();
  };
  const tableAction = action => {
    const cell = currentCell();
    if (!cell) { setMessage('먼저 표의 셀을 클릭하세요.'); return; }
    const table = cell.closest('table');
    const row = cell.parentElement;
    const hasMerged = Array.from(table.querySelectorAll('td,th')).some(td => td.colSpan > 1 || td.rowSpan > 1);
    if (['row+', 'row-', 'col+', 'col-'].includes(action) && hasMerged) {
      setMessage('행·열을 변경하려면 병합된 셀을 먼저 분할하세요.');
      return;
    }
    if (action === 'delete') {
      const range = document.createRange();
      range.setStartBefore(table); range.collapse(true);
      table.remove(); setRange(range);
    } else if (action === 'row+') {
      const added = row.parentElement.insertRow(row.sectionRowIndex + 1);
      Array.from(row.cells).forEach(() => { added.insertCell().innerHTML = '<br>'; });
    } else if (action === 'row-') {
      if (table.rows.length <= 1) { setMessage('마지막 행은 표 삭제 버튼으로 제거하세요.'); return; }
      row.remove();
    } else if (action === 'col+') {
      const index = cell.cellIndex + 1;
      if (row.cells.length >= 20) { setMessage('표는 최대 20열까지 편집할 수 있습니다.'); return; }
      Array.from(table.rows).forEach(tr => {
        const added = document.createElement(tr.cells[0]?.tagName === 'TH' ? 'th' : 'td');
        added.innerHTML = '<br>';
        tr.insertBefore(added, tr.cells[index] || null);
      });
    } else if (action === 'col-') {
      const index = cell.cellIndex;
      if (row.cells.length <= 1) { setMessage('마지막 열은 표 삭제 버튼으로 제거하세요.'); return; }
      Array.from(table.rows).forEach(tr => tr.cells[index]?.remove());
    } else if (action === 'header') {
      const tag = cell.tagName === 'TH' ? 'td' : 'th';
      const replacement = document.createElement(tag);
      for (const attr of cell.attributes) replacement.setAttribute(attr.name, attr.value);
      while (cell.firstChild) replacement.appendChild(cell.firstChild);
      cell.replaceWith(replacement);
      const range = document.createRange(); range.selectNodeContents(replacement); range.collapse(true); setRange(range);
    } else if (action === 'merge') {
      const right = cell.nextElementSibling;
      if (!right || cell.rowSpan !== 1 || right.rowSpan !== 1 || cell.colSpan + right.colSpan > 20) {
        setMessage('오른쪽에 병합할 수 있는 셀이 없습니다.'); return;
      }
      if (right.textContent.trim() || right.querySelector('img,iframe,table')) {
        cell.appendChild(document.createElement('br'));
        while (right.firstChild) cell.appendChild(right.firstChild);
      }
      cell.colSpan += right.colSpan; right.remove();
    } else if (action === 'split') {
      if (cell.colSpan <= 1 || cell.rowSpan !== 1) { setMessage('가로로 병합된 셀을 선택하세요.'); return; }
      const count = cell.colSpan;
      cell.removeAttribute('colspan');
      for (let i = 1; i < count; i += 1) {
        const added = document.createElement(cell.tagName.toLowerCase());
        added.innerHTML = '<br>';
        cell.after(added);
      }
    }
    setMessage('');
    record();
  };
  const openPanel = type => {
    if (type === 'image') {
      const image = selectedImageRef.current;
      if (!image || !editorRef.current.contains(image)) { setMessage('본문 이미지를 클릭한 후 이미지 편집을 선택하세요.'); return; }
      setPanelValues({
        alt: image.alt || '', caption: image.closest('figure')?.querySelector('figcaption')?.textContent || '',
        width: image.style.width || '100%',
        align: image.style.marginLeft === '0px' ? 'left' : image.style.marginRight === '0px' ? 'right' : 'center',
      });
    } else if (type === 'link') {
      const link = closestInEditor('a');
      setPanelValues({ url: link?.getAttribute('href') || '', text: link?.textContent || getRange()?.toString() || '' });
    } else if (type === 'table') setPanelValues({ rows: '3', columns: '3', header: true });
    else setPanelValues({ url: '', alt: '' });
    setPanel(type);
    setMessage('');
  };
  const updatePanel = (key, value) => setPanelValues(current => ({ ...current, [key]: value }));
  const applyPanel = () => {
    const values = panelValues;
    if (panel === 'link') {
      const url = safeRichUrl(values.url);
      if (!url) { setMessage('https:// 주소 또는 사이트 내부 경로를 입력하세요.'); return; }
      const existing = closestInEditor('a');
      if (existing) {
        existing.setAttribute('href', url);
        existing.setAttribute('target', '_blank');
        existing.setAttribute('rel', 'noopener noreferrer');
        if (values.text.trim() && values.text !== existing.textContent) existing.textContent = values.text;
        record();
      } else {
        const range = getRange();
        if (range && !range.collapsed && values.text === range.toString()) command('createLink', url);
        else {
          const link = document.createElement('a'); link.href = url; link.textContent = values.text.trim() || url;
          insertHtml(link.outerHTML);
        }
      }
    } else if (panel === 'video') {
      const url = getYouTubeEmbedUrl(values.url);
      if (!url) { setMessage('올바른 YouTube 동영상 주소를 입력하세요.'); return; }
      insertHtml('<div><iframe src="' + url + '"></iframe></div><p><br></p>');
    } else if (panel === 'imageUrl') {
      const url = safeRichUrl(values.url, { image: true });
      if (!url) { setMessage('HTTPS 이미지 주소를 입력하세요.'); return; }
      const img = document.createElement('img'); img.src = url; img.alt = values.alt || '';
      insertHtml(img.outerHTML + '<p><br></p>');
    } else if (panel === 'table') {
      const rows = Number(values.rows);
      const columns = Number(values.columns);
      if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || rows > 20 || columns < 1 || columns > 10) {
        setMessage('행 1~20개, 열 1~10개 범위에서 입력하세요.'); return;
      }
      const table = document.createElement('table');
      const body = table.createTBody();
      for (let i = 0; i < rows; i += 1) {
        const row = body.insertRow();
        for (let j = 0; j < columns; j += 1) {
          const cell = document.createElement(i === 0 && values.header ? 'th' : 'td');
          cell.innerHTML = '<br>';
          row.appendChild(cell);
        }
      }
      insertHtml(table.outerHTML + '<p><br></p>');
    } else if (panel === 'image') {
      const image = selectedImageRef.current;
      if (!image || !editorRef.current.contains(image)) { setPanel(''); return; }
      image.alt = values.alt.slice(0, 300);
      image.style.width = values.width;
      image.style.marginLeft = values.align === 'left' ? '0px' : 'auto';
      image.style.marginRight = values.align === 'right' ? '0px' : 'auto';
      let figure = image.closest('figure');
      if (values.caption.trim()) {
        if (!figure) {
          figure = document.createElement('figure');
          const parent = image.parentElement;
          if (parent?.tagName === 'P') {
            parent.after(figure);
            figure.appendChild(image);
            if (!parent.textContent.trim() && !parent.querySelector('img,iframe,table')) parent.remove();
          } else {
            image.before(figure);
            figure.appendChild(image);
          }
        }
        let caption = figure.querySelector('figcaption');
        if (!caption) { caption = document.createElement('figcaption'); figure.appendChild(caption); }
        caption.textContent = values.caption;
      } else figure?.querySelector('figcaption')?.remove();
      record();
    }
    setPanel('');
    setMessage('');
  };
  const removeImage = () => {
    const image = selectedImageRef.current;
    if (image && editorRef.current.contains(image)) {
      (image.closest('figure') || image).remove();
      selectedImageRef.current = null; setPanel(''); record();
    }
  };
  const uploadImage = async file => {
    if (!file || !onUploadImage || uploadRef.current || disabled) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage('JPG, PNG, WEBP 이미지(5MB 이하)만 추가할 수 있습니다.'); return;
    }
    const range = getRange();
    uploadRef.current = true;
    setUploading(true);
    setMessage('');
    try {
      const url = safeRichUrl(await onUploadImage(file), { image: true });
      if (!url) throw new Error('이미지 주소를 확인할 수 없습니다.');
      if (aliveRef.current) {
        const image = document.createElement('img'); image.src = url; image.alt = file.name;
        insertHtml(image.outerHTML + '<p><br></p>', range);
      }
    } catch (error) {
      if (aliveRef.current) setMessage(typeof error === 'string' ? error : error?.message || '이미지를 추가하지 못했습니다.');
    } finally {
      uploadRef.current = false;
      if (aliveRef.current) setUploading(false);
    }
  };
  const handlePaste = event => {
    event.preventDefault();
    if (disabled) return;
    saveSelection();
    const file = Array.from(event.clipboardData.files || []).find(item => IMAGE_TYPES.includes(item.type));
    if (file && onUploadImage) { uploadImage(file); return; }
    const html = event.clipboardData.getData('text/html');
    const plain = event.clipboardData.getData('text/plain');
    insertHtml(html ? sanitizeRichContent(html) : escapeText(plain).replace(/\r?\n/g, '<br>'));
  };
  const handleDrop = event => {
    event.preventDefault();
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file && onUploadImage) {
      const range = document.caretRangeFromPoint?.(event.clientX, event.clientY);
      if (range && editorRef.current.contains(range.commonAncestorContainer)) setRange(range);
      uploadImage(file);
    } else setMessage('이미지 파일을 끌어 놓거나 텍스트는 붙여넣기를 사용하세요.');
  };
  const handleKeyDown = event => {
    if (event.isComposing || composingRef.current) return;
    if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      historyMove(event.key.toLowerCase() === 'y' || event.shiftKey ? 1 : -1);
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); saveSelection(); openPanel('link');
    }
    if (event.key === 'Escape' && fullScreen) setFullScreen(false);
  };
  const selectPreview = mode => {
    setPreviewHtml(htmlContent(editorRef.current));
    setPreviewMode(mode);
    setPanel('');
  };
  const busy = disabled || uploading;
  const locked = busy || Boolean(previewMode);
  const tools = (items, forceDisabled = locked) => items.map(([title, label, handler, unavailable]) => (
    <ToolButton key={title} title={title} disabled={forceDisabled || unavailable} onClick={handler}>{label}</ToolButton>
  ));
  return (
    <div className={'rich-content-editor' + (fullScreen ? ' rich-editor-fullscreen' : '')}>
      <div className="rich-editor-topbar">
        <strong>본문 편집</strong>
        <div className="rich-editor-view-tools">
          <ToolButton title="편집" active={!previewMode} disabled={busy} onClick={() => setPreviewMode('')}>편집</ToolButton>
          <ToolButton title="PC 미리보기" active={previewMode === 'pc'} disabled={busy} onClick={() => selectPreview('pc')}>PC 미리보기</ToolButton>
          <ToolButton title="모바일 미리보기" active={previewMode === 'mobile'} disabled={busy} onClick={() => selectPreview('mobile')}>모바일</ToolButton>
          <ToolButton title={fullScreen ? '전체 화면 닫기' : '전체 화면'} onClick={() => setFullScreen(!fullScreen)}>{fullScreen ? '닫기' : '⛶ 전체 화면'}</ToolButton>
        </div>
      </div>
      <div className="rich-editor-toolbar" role="group" aria-label="본문 서식 도구">
        <div className="rich-editor-tools">
          {tools([
            ['실행 취소 (Ctrl+Z)', '↶', () => historyMove(-1), !historyStatus.undo],
            ['다시 실행 (Ctrl+Shift+Z)', '↷', () => historyMove(1), !historyStatus.redo],
          ])}
        </div>
        <div className="rich-editor-tools">
          <ToolSelect label="문단 스타일" disabled={locked} options={BLOCKS} onChange={formatBlock} />
          <ToolSelect label="글꼴" disabled={locked} options={EDITOR_FONTS.map(font => [font.value, font.label])} onChange={value => command('fontName', value)} />
          <ToolSelect label="글자 크기" disabled={locked} options={FONT_SIZES.map(size => [size, size + 'px'])} onChange={size => styleSelection('fontSize', size + 'px')} />
          {tools([
            ['굵게 (Ctrl+B)', <b>B</b>, () => command('bold')],
            ['기울임 (Ctrl+I)', <i>I</i>, () => command('italic')],
            ['밑줄 (Ctrl+U)', <u>U</u>, () => command('underline')],
            ['취소선', <s>S</s>, () => command('strikeThrough')],
            ['위 첨자', 'x²', () => command('superscript')],
            ['아래 첨자', 'x₂', () => command('subscript')],
            ['글자 서식 제거', 'Tx', () => command('removeFormat')],
          ])}
          <label className="rich-editor-color">글자색<input type="color" aria-label="글자색" defaultValue="#414438" disabled={locked} onChange={event => command('foreColor', event.target.value)} /></label>
          <label className="rich-editor-color">형광펜<input type="color" aria-label="형광펜" defaultValue="#fff1a6" disabled={locked} onChange={event => command('hiliteColor', event.target.value)} /></label>
          <ToolButton title="형광펜 적용 (노란색)" disabled={locked} onClick={() => command('hiliteColor', '#fff1a6')}>강조</ToolButton>
        </div>
        <div className="rich-editor-tools">
          {tools([
            ['왼쪽 정렬', '≡ 왼쪽', () => command('justifyLeft')],
            ['가운데 정렬', '≡ 중앙', () => command('justifyCenter')],
            ['오른쪽 정렬', '≡ 오른쪽', () => command('justifyRight')],
            ['양쪽 정렬', '≡ 양쪽', () => command('justifyFull')],
            ['들여쓰기 줄이기', '←', () => blockStyle('marginLeft', block => Math.max(0, (parseInt(block.style.marginLeft, 10) || 0) - 20) + 'px')],
            ['들여쓰기 늘리기', '→', () => blockStyle('marginLeft', block => Math.min(160, (parseInt(block.style.marginLeft, 10) || 0) + 20) + 'px')],
          ])}
          <ToolSelect label="줄 간격" disabled={locked} options={['1', '1.2', '1.5', '1.8', '2', '2.5', '3'].map(value => [value, value])} onChange={value => blockStyle('lineHeight', value)} />
          <ToolSelect label="자간" disabled={locked} options={['normal', '-1px', '0px', '1px', '2px', '4px'].map(value => [value, value === 'normal' ? '기본' : value])} onChange={value => styleSelection('letterSpacing', value)} />
        </div>
        <div className="rich-editor-tools">
          {tools([
            ['글머리 기호', '• 목록', () => command('insertUnorderedList')],
            ['번호 목록', '1. 번호', () => command('insertOrderedList')],
            ['체크리스트', '☐ 체크', checklist],
            ['체크 항목 완료/해제', '☑ 완료', toggleCheck],
            ['인용문', '❝ 인용', () => formatBlock('blockquote')],
            ['구분선', '― 구분선', () => command('insertHorizontalRule')],
            ['강조 상자', '▣ 상자', () => insertHtml('<div data-callout="true">' + escapeText(getRange()?.toString() || '강조할 내용을 입력하세요.') + '</div><p><br></p>')],
            ['인라인 코드', '</> 코드', () => {
              const range = getRange();
              if (!range || range.collapsed) { setMessage('코드로 표시할 글자를 선택하세요.'); return; }
              insertHtml('<code>' + escapeText(range.toString()) + '</code>');
            }],
            ['코드 블록', '코드 블록', () => formatBlock('pre')],
          ])}
        </div>
        <div className="rich-editor-tools">
          {tools([
            ['링크 추가/수정 (Ctrl+K)', '🔗 링크', () => openPanel('link')],
            ['링크 제거', '링크 해제', () => command('unlink')],
            ['이미지 업로드', uploading ? '업로드 중…' : '＋ 이미지', () => fileRef.current?.click(), !onUploadImage],
            ...(onAttachFile ? [['프로젝트 파일 첨부', '＋ 파일 첨부', onAttachFile]] : []),
            ['이미지 URL 추가', '이미지 URL', () => openPanel('imageUrl')],
            ['이미지 크기·정렬·캡션', '이미지 편집', () => openPanel('image')],
            ['YouTube 동영상 삽입', '▶ 동영상', () => openPanel('video')],
            ['표 삽입', '▦ 표', () => openPanel('table')],
          ])}
          <ToolSelect label="표 편집" disabled={locked} options={[
            ['row+', '아래 행 추가'], ['row-', '행 삭제'], ['col+', '오른쪽 열 추가'], ['col-', '열 삭제'],
            ['header', '제목 셀 전환'], ['merge', '오른쪽 셀 병합'], ['split', '셀 분할'], ['delete', '표 삭제'],
          ]} onChange={tableAction} />
          <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(',')} aria-label="본문 이미지 업로드" className="rich-editor-file-input" disabled={locked} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ''; uploadImage(file);
          }} />
        </div>
      </div>
      {panel && !previewMode && (
        <div className="rich-editor-panel" onKeyDown={event => { if (event.key === 'Enter' && event.target.tagName === 'INPUT') { event.preventDefault(); if (!busy) applyPanel(); } }}>
          {['link', 'video', 'imageUrl'].includes(panel) && (
            <label>{panel === 'video' ? 'YouTube 주소' : panel === 'imageUrl' ? '이미지 주소' : '링크 주소'}
              <input type="text" inputMode="url" value={panelValues.url || ''} placeholder="https://" disabled={busy} onChange={event => updatePanel('url', event.target.value)} />
            </label>
          )}
          {panel === 'link' && <label>링크 텍스트<input value={panelValues.text || ''} disabled={busy} onChange={event => updatePanel('text', event.target.value)} /></label>}
          {['image', 'imageUrl'].includes(panel) && <label>이미지 설명(대체 텍스트)<input maxLength={300} disabled={busy} value={panelValues.alt || ''} onChange={event => updatePanel('alt', event.target.value)} /></label>}
          {panel === 'image' && <>
            <label>이미지 캡션<input value={panelValues.caption || ''} disabled={busy} onChange={event => updatePanel('caption', event.target.value)} /></label>
            <label>너비<select aria-label="너비" value={panelValues.width} disabled={busy} onChange={event => updatePanel('width', event.target.value)}>
              {['25%', '50%', '75%', '100%'].map(width => <option key={width}>{width}</option>)}
              {!['25%', '50%', '75%', '100%'].includes(panelValues.width) && <option>{panelValues.width}</option>}
            </select></label>
            <label>정렬<select aria-label="이미지 정렬" value={panelValues.align} disabled={busy} onChange={event => updatePanel('align', event.target.value)}>
              <option value="left">왼쪽</option><option value="center">가운데</option><option value="right">오른쪽</option>
            </select></label>
            <button type="button" onClick={removeImage} disabled={busy}>이미지 삭제</button>
          </>}
          {panel === 'table' && <>
            <label>행<input aria-label="행 수" type="text" inputMode="numeric" value={panelValues.rows} disabled={busy} onChange={event => updatePanel('rows', event.target.value)} /></label>
            <label>열<input aria-label="열 수" type="text" inputMode="numeric" value={panelValues.columns} disabled={busy} onChange={event => updatePanel('columns', event.target.value)} /></label>
            <label className="rich-editor-check"><input type="checkbox" checked={!!panelValues.header} disabled={busy} onChange={event => updatePanel('header', event.target.checked)} />첫 행을 제목으로</label>
          </>}
          <button type="button" className="rich-editor-apply" disabled={busy} onClick={applyPanel}>적용</button>
          <button type="button" onClick={() => { setPanel(''); setMessage(''); }}>닫기</button>
        </div>
      )}
      <div className="rich-editor-canvas">
        <div
          ref={editorRef}
          className="rich-editor-surface rich-article-content"
          hidden={Boolean(previewMode)}
          contentEditable={!locked}
          role="textbox"
          aria-label="본문 편집기"
          aria-multiline="true"
          aria-readonly={locked}
          data-placeholder="매거진 본문을 작성하세요."
          suppressContentEditableWarning
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onFocus={saveSelection}
          onClick={event => {
            if (event.target.tagName === 'IMG') {
              selectedImageRef.current = event.target;
              const range = document.createRange(); range.selectNode(event.target); setRange(range);
              openPanel('image');
            } else selectedImageRef.current = null;
            if (event.target.closest('a')) event.preventDefault();
          }}
          onInput={event => {
            setMessage('');
            if (!composingRef.current && !commandRef.current) record(['insertText', 'deleteContentBackward', 'deleteContentForward'].includes(event.nativeEvent.inputType));
          }}
          onCompositionStart={() => { composingRef.current = true; }}
          onCompositionEnd={() => { composingRef.current = false; record(true); }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onDragOver={event => event.preventDefault()}
          onDrop={handleDrop}
        />
        {previewMode && <div className={'rich-editor-preview rich-article-content ' + (previewMode === 'mobile' ? 'is-mobile' : '')}
          aria-label="본문 미리보기" dangerouslySetInnerHTML={{ __html: previewHtml || '<p>작성한 내용이 없습니다.</p>' }} />}
      </div>
      {message && <p className="rich-editor-message" role="status">{message}</p>}
      <div className="rich-editor-footer">
        <span>{stats.chars.toLocaleString()}자 · {stats.words.toLocaleString()}단어 · 약 {stats.chars ? Math.max(1, Math.ceil(stats.chars / 500)) : 0}분 읽기</span>
        <span>{uploading ? '이미지 업로드 중…' : '이미지 클릭 시 편집 · Ctrl+Z 실행 취소'}</span>
      </div>
    </div>
  );
}

export default forwardRef(RichContentEditor);
