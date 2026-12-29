import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_BANNER, mediaUrl } from './homeBanner';
import './HomeHero.css';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function BannerTitle({ title }) {
  return title.endsWith('.') ? <>{title.slice(0, -1)}<span>.</span></> : title;
}

/** The same renderer is used by both the actual home page and the live CMS preview. */
export default function HomeHero({ banner = DEFAULT_BANNER, preview = false }) {
  const slides = (banner.slides || []).filter(s => s.enabled && mediaUrl(s));
  const [index, setIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(() => !preview && !reducedMotion());
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [failedKey, setFailedKey] = useState('');
  const start = useRef(null);
  const activeIndex = index < slides.length ? index : 0;
  const slide = slides[activeIndex];
  const url = mediaUrl(slide);
  const slideKey = slide ? `${activeIndex}:${slide.type}:${url}` : '';
  const failed = Boolean(slideKey) && failedKey === slideKey;
  const isVideo = slide?.type === 'VIDEO';
  const moving = autoPlay && !hovering && !focused;
  const title = slide?.title?.trim() || banner.title || DEFAULT_BANNER.title;
  const description = slide?.description?.trim() || banner.description || '';

  useEffect(() => { if (index >= slides.length) setIndex(0); }, [index, slides.length]);
  useEffect(() => { setFailedKey(''); }, [slideKey]);
  useEffect(() => {
    if (slides.length <= 1 || !moving || (isVideo && !failed)) return undefined;
    const timer = setTimeout(() => setIndex(i => (i + 1) % slides.length), failed ? 3500 : 5000);
    return () => clearTimeout(timer);
  }, [slides.length, moving, slideKey, failed, isVideo]);

  const go = offset => setIndex(i => (i + offset + slides.length) % slides.length);
  function handlePointerDown(event) {
    if (event.button !== 0 || isVideo || slides.length <= 1) return;
    start.current = event.clientX;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  function handlePointerUp(event) {
    if (start.current === null) return;
    const delta = event.clientX - start.current;
    start.current = null;
    if (Math.abs(delta) > 50) go(delta > 0 ? -1 : 1);
  }

  return (
    <section className={`hero-feature${preview ? ' hero-feature-preview' : ''}`} aria-label="메인 배너">
      <div className="hero-copy">
        {preview ? <h2><BannerTitle title={title} /></h2> : <h1><BannerTitle title={title} /></h1>}
        {description && <p>{description}</p>}
        <div className="hero-actions">
          {preview ? <>
            <span className="btn btn-primary">프로젝트 둘러보기 ↗</span>
            <span className="hero-magazine-link">매거진 읽기 →</span>
          </> : <>
            <Link to="/projects" className="btn btn-primary">프로젝트 둘러보기 <span aria-hidden="true">↗</span></Link>
            <Link to="/magazine" className="hero-magazine-link">매거진 읽기 <span aria-hidden="true">→</span></Link>
          </>}
        </div>
      </div>
      <div className={`hero-slider${isVideo && !failed ? ' is-video' : ''}`}
        onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}
        onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
        aria-label="메인 미디어 슬라이드">
        <div className="slider-window" onPointerDown={handlePointerDown} onPointerUp={handlePointerUp}
          onPointerCancel={() => { start.current = null; }}>
          {slide && !failed ? isVideo ? (
            <video key={slideKey} src={url} className="hero-media" autoPlay={autoPlay} muted playsInline controls
              loop={slides.length === 1 || !autoPlay} preload="metadata" aria-label={slide.alt || '메인 배너 영상'}
              onEnded={() => { if (moving && slides.length > 1) go(1); }}
              onError={() => setFailedKey(slideKey)} />
          ) : (
            <img key={slideKey} className="hero-media" src={url} alt={slide.alt || '말랑뮤즈 메인 배너'} draggable="false"
              onError={() => setFailedKey(slideKey)} />
          ) : (
            <div className="slide-empty" role="status">{failed ? '미디어를 불러오지 못했습니다.' : preview ? '공개할 미디어를 추가해 주세요.' : '말랑뮤즈.'}</div>
          )}
        </div>
        {slides.length > 1 && (
          <div className="slider-bottom">
            <div className="slider-counter" aria-live="off">
              <strong>{String(activeIndex + 1).padStart(2, '0')}</strong>
              <span>/ {String(slides.length).padStart(2, '0')}</span>
            </div>
            <div className="slider-controls">
              <button type="button" className="slider-button" onClick={() => setAutoPlay(value => !value)}
                aria-label={autoPlay ? '자동 슬라이드 일시정지' : '자동 슬라이드 재생'}>{autoPlay ? 'Ⅱ' : '▷'}</button>
              <button type="button" className="slider-button" onClick={() => go(-1)} aria-label="이전 미디어">←</button>
              <button type="button" className="slider-button" onClick={() => go(1)} aria-label="다음 미디어">→</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
