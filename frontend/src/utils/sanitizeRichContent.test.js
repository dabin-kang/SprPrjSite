import { sanitizeRichContent } from './sanitizeRichContent';

describe('sanitizeRichContent', () => {
  it('preserves supported text styling', () => {
    const result = sanitizeRichContent(
      '<p><span style="font-size:24px;letter-spacing:2px;font-weight:700">제목</span>' +
      '<span style="line-height:1.5">본문</span></p>'
    );

    expect(result).toContain('font-size:24px');
    expect(result).toContain('letter-spacing:2px');
    expect(result).toContain('font-weight:700');
    expect(result).toContain('제목');
    expect(result).toContain('line-height:1.5');
    expect(result).toContain('본문');
  });

  it('keeps secure image sources and removes unsafe image URLs', () => {
    const result = sanitizeRichContent(
      '<p><img src="https://images.example.test/photo.png" alt="사진">' +
      '<img src="javascript:alert(1)" alt="위험"></p>'
    );

    expect(result).toContain('https://images.example.test/photo.png');
    expect(result).toContain('alt="사진"');
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('위험');
  });

  it('removes active content, event attributes, and unsupported styles', () => {
    const result = sanitizeRichContent(
      '<p onclick="alert(1)" style="font-size:100px;color:red">본문' +
      '<script>alert(1)</script><img src="x" onerror="alert(2)"></p>'
    );

    expect(result).toContain('본문');
    expect(result).not.toContain('script');
    expect(result).not.toContain('onclick');
    expect(result).not.toContain('onerror');
    expect(result).not.toContain('font-size');
    expect(result).not.toContain('color');
  });
});

describe('expanded rich magazine content', () => {
  it('preserves article structures, safe formatting and accessible images', () => {
    const result = sanitizeRichContent(
      '<h1>제목</h1><p style="text-align:center;line-height:2"><em>기울임</em><s>취소선</s>' +
      '<span style="color:#336699;background-color:#ffeeaa;font-family:Georgia, serif">강조</span></p>' +
      '<ul data-checklist="true"><li data-checked="true">완료</li></ul>' +
      '<figure><img src="https://example.test/photo.png" alt="설명" style="width:50%;margin-left:0px;margin-right:auto"><figcaption>캡션</figcaption></figure>' +
      '<table><tbody><tr><th colspan="2">제목 셀</th></tr><tr><td>A</td><td>B</td></tr></tbody></table>' +
      '<div data-callout="true">알림</div><pre><code>sample</code></pre><hr>'
    );
    expect(result).toContain('<h1>제목</h1>');
    expect(result).toContain('text-align:center');
    expect(result).toContain('line-height:2');
    expect(result).toContain('<s>취소선</s>');
    expect(result).toContain('color:');
    expect(result).toContain('background-color:');
    expect(result).toContain('font-family:georgia, serif');
    expect(result).toContain('data-checklist="true"');
    expect(result).toContain('data-checked="true"');
    expect(result).toContain('width:50%');
    expect(result).toContain('<figcaption>캡션</figcaption>');
    expect(result).toContain('colspan="2"');
    expect(result).toContain('data-callout="true"');
    expect(result).toContain('<pre><code>sample</code></pre>');
  });

  it('allows only safe links and canonical YouTube embeds', () => {
    const result = sanitizeRichContent(
      '<a href="https://example.test/article" onclick="evil()">링크</a>' +
      '<a href="javascript:alert(1)">위험 링크</a>' +
      '<a href="/\\evil.test">역슬래시</a>' +
      '<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk" srcdoc="<script>evil()</script>"></iframe>' +
      '<iframe src="https://example.test/embed/abcdefghijk"></iframe>' +
      '<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1"></iframe>'
    );
    expect(result).toContain('href="https://example.test/article"');
    expect(result).toContain('rel="noopener noreferrer"');
    expect(result).toContain('src="https://www.youtube-nocookie.com/embed/abcdefghijk"');
    expect(result).toContain('sandbox=');
    expect(result.match(/<iframe/g)).toHaveLength(1);
    expect(result).not.toContain('onclick');
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('srcdoc');
    expect(result).not.toContain('evil.test');
  });

  it('drops foreign namespaces, unsafe CSS, attributes and image sources', () => {
    const result = sanitizeRichContent(
      '<svg><foreignObject><p>foreign</p></foreignObject></svg>' +
      '<div style="position:fixed;z-index:9999;background-image:url(https://evil.test/a)" id="evil" onmouseover="evil()">본문</div>' +
      '<img src="//evil.test/image.png"><img src="data:image/svg+xml,test">' +
      '<table><tr><td colspan="9999">셀</td></tr></table>'
    );
    expect(result).toContain('본문');
    expect(result).toContain('셀');
    for (const bad of ['foreign', 'position', 'z-index', 'background-image', 'onmouseover', 'evil', 'colspan', '<img']) {
      expect(result).not.toContain(bad);
    }
  });
});
