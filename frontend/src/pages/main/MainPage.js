import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import './MainPage.css';

import { useSignedUrls } from '../../hooks/useSignedUrl';

import { projectApi } from '../../api';
import ChangwonBiennale from '../project/data/ChangwonBiennale';
import BulmosanGoods from '../project/data/BulmosanGoods';


// ======================================================
// 프로젝트 데이터
// ======================================================

// 기존에 직접 작성한 프로젝트는 계속 유지
const staticProjects = [
  ChangwonBiennale,
  BulmosanGoods,
];


// ======================================================
// MainPage
// ======================================================

function MainPage() {
    // MySQL에서 가져온 프로젝트
  const [dbProjects, setDbProjects] = useState([]);

  // 공개 프로젝트 목록 불러오기
  useEffect(() => {
    const loadProjects = async () => {
      try {
        const response = await projectApi.getProjects(1, 3);

        const rows = response?.data?.projects || [];

        const convertedProjects = rows.map((item) => ({
          id: String(item.projectId),
          slug: item.slug,
          number: String(item.projectNo || ''),
          title: item.title,
          description: item.description || '',
          image: null,
          storage: {
            bucket: 'spr_sg',
            paths: item.imageUrl ? [item.imageUrl] : [],
          },
        }));

        setDbProjects(convertedProjects);
      } catch (error) {
        console.error('메인 프로젝트 조회 실패:', error);
        setDbProjects([]);
      }
    };

    loadProjects();
  }, []);

  // 기존 프로젝트와 DB 프로젝트 결합
  const projects = [
    ...staticProjects.filter(
      (staticProject) =>
        !dbProjects.some(
          (dbProject) =>
            dbProject.slug === staticProject.id
        )
    ),
    ...dbProjects,
  ];

  // 메인 페이지에는 최신 프로젝트 최대 3개만 노출
  const displayedProjects = projects.slice(0, 3);

  // ====================================================
  // 메인 슬라이드 이미지
  // Supabase Storage
  // 버킷: spr_sg
  // ====================================================

  const imagePaths = [
    'KakaoTalk_2026_bs.jpg',
    'spr_home/captured-image-1749302385996.jpg',
    '20260927_215436(0).jpg',
  ];

  const mainImages = useSignedUrls(imagePaths);


  // ====================================================
  // 프로젝트 카드 이미지
  // Supabase Storage
  // ====================================================

  const projectImagePaths = displayedProjects
    .map((project) => project.storage?.paths?.[0])
    .filter(Boolean);

  const projectImages = useSignedUrls(projectImagePaths);


  // ====================================================
  // 프로젝트 이미지 URL Map
  // ====================================================

  const projectImageMap = projectImages.reduce((map, item) => {

    if (item?.path && item?.signedUrl) {
      map[item.path] = item.signedUrl;
    }

    return map;

  }, {});


  // ====================================================
  // 슬라이드 상태
  // ====================================================

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [autoPlay, setAutoPlay] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [isDragging, setIsDragging] = useState(false);


  // ====================================================
  // 드래그 / 터치
  // ====================================================

  const sliderRef = useRef(null);
  const startXRef = useRef(0);
  const currentXRef = useRef(0);


  // ====================================================
  // 실제 사용할 수 있는 메인 이미지
  // ====================================================

  const slides = mainImages.filter(
    (image) => image && image.signedUrl
  );


  // ====================================================
  // 다음 슬라이드
  // ====================================================

  const nextSlide = () => {

    if (slides.length === 0) {
      return;
    }

    setCurrentIndex((prev) => {

      if (prev >= slides.length - 1) {
        return 0;
      }

      return prev + 1;
    });
  };


  // ====================================================
  // 이전 슬라이드
  // ====================================================

  const prevSlide = () => {

    if (slides.length === 0) {
      return;
    }

    setCurrentIndex((prev) => {

      if (prev <= 0) {
        return slides.length - 1;
      }

      return prev - 1;
    });
  };


  // ====================================================
  // 자동 슬라이드
  // 4초마다 다음 이미지
  // ====================================================

  useEffect(() => {

    if (
      slides.length <= 1 ||
      !autoPlay ||
      isPaused ||
      isDragging
    ) {
      return;
    }

    const timer = setInterval(() => {

      setCurrentIndex((prev) => {

        if (prev >= slides.length - 1) {
          return 0;
        }

        return prev + 1;
      });

    }, 4000);

    return () => {
      clearInterval(timer);
    };

  }, [slides.length, autoPlay, isPaused, isDragging]);


  // ====================================================
  // 이미지 개수가 변경되었을 때
  // 잘못된 index 방지
  // ====================================================

  useEffect(() => {

    if (slides.length === 0) {
      setCurrentIndex(0);
      return;
    }

    if (currentIndex >= slides.length) {
      setCurrentIndex(0);
    }

  }, [slides.length, currentIndex]);


  // ====================================================
  // 마우스 드래그 시작
  // ====================================================

  const handleMouseDown = (e) => {

    if (slides.length <= 1) {
      return;
    }

    setIsDragging(true);

    startXRef.current = e.clientX;
    currentXRef.current = e.clientX;

    if (sliderRef.current) {
      sliderRef.current.classList.add('dragging');
    }
  };


  // ====================================================
  // 마우스 이동
  // ====================================================

  const handleMouseMove = (e) => {

    if (!isDragging) {
      return;
    }

    currentXRef.current = e.clientX;
  };


  // ====================================================
  // 마우스 드래그 종료
  // ====================================================

  const handleMouseUp = () => {

    if (!isDragging) {
      return;
    }

    const diff =
      currentXRef.current -
      startXRef.current;

    if (Math.abs(diff) > 50) {

      if (diff < 0) {
        nextSlide();
      } else {
        prevSlide();
      }
    }

    setIsDragging(false);

    if (sliderRef.current) {
      sliderRef.current.classList.remove('dragging');
    }
  };


  // ====================================================
  // 마우스가 영역을 벗어났을 때
  // ====================================================

  const handleMouseLeave = () => {

    if (isDragging) {
      handleMouseUp();
    }
  };


  // ====================================================
  // 터치 시작
  // ====================================================

  const handleTouchStart = (e) => {

    if (slides.length <= 1) {
      return;
    }

    setIsDragging(true);

    startXRef.current =
      e.touches[0].clientX;

    currentXRef.current =
      e.touches[0].clientX;
  };


  // ====================================================
  // 터치 이동
  // ====================================================

  const handleTouchMove = (e) => {

    if (!isDragging) {
      return;
    }

    currentXRef.current =
      e.touches[0].clientX;
  };


  // ====================================================
  // 터치 종료
  // ====================================================

  const handleTouchEnd = () => {

    if (!isDragging) {
      return;
    }

    const diff =
      currentXRef.current -
      startXRef.current;

    if (Math.abs(diff) > 50) {

      if (diff < 0) {
        nextSlide();
      } else {
        prevSlide();
      }
    }

    setIsDragging(false);
  };


  // ====================================================
  // 특정 슬라이드 선택
  // ====================================================

  const goToSlide = (index) => {
    setCurrentIndex(index);
  };


  // ====================================================
  // 화면
  // ====================================================

const youtubeVideos = [
  {
    id: 'YUH_5Hgew44',
    title: '영상 01',
    type: 'youtube',
  },
  {
    id: '5zVFVevvXbQ',
    title: '영상 02',
    type: 'youtube',
  },
  {
    id: 'fDubY-AAg0o',
    title: '영상 03',
    type: 'youtube',
  },
];

  return (
    <div className="main-page">
      <section className="hero-feature container" aria-label="말랑뮤즈 소개">
        <div className="hero-copy">
          <h1>말랑뮤즈<span aria-hidden="true">.</span></h1>
          <p>창의적인 아이디어와 이야기를<br className="hero-linebreak" /> 새로운 경험으로 만들어갑니다.</p>
          <div className="hero-actions">
            <Link to="/projects" className="btn btn-primary">프로젝트 둘러보기 <span aria-hidden="true">↗</span></Link>
            <Link to="/magazine" className="hero-magazine-link">매거진 읽기 <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div
          className="hero-slider"
          ref={sliderRef}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => { setIsPaused(false); handleMouseLeave(); }}
          onFocus={() => setIsPaused(true)}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false); }}
          aria-label="메인 사진 슬라이드"
        >
          <div className="slider-window"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
          >
            {slides.length ? (
              <div className="slider-track" style={{ transform: `translateX(-${currentIndex * 100}%)` }}>
                {slides.map((image, index) => (
                  <div className="slide" key={image.path || index} aria-hidden={index !== currentIndex}>
                    <img src={image.signedUrl} alt={`말랑뮤즈 메인 이미지 ${index + 1}`} draggable="false" />
                  </div>
                ))}
              </div>
            ) : <div className="slide-empty">이미지를 불러오는 중입니다.</div>}
          </div>
          {slides.length > 1 && (
            <div className="slider-bottom">
              <div className="slider-counter" aria-live="off">
                <strong>{String(currentIndex + 1).padStart(2, '0')}</strong>
                <span>/ {String(slides.length).padStart(2, '0')}</span>
              </div>
              <div className="slider-dots">
                {slides.map((_, index) => (
                  <button type="button" key={index} className={`slider-dot ${index === currentIndex ? 'active' : ''}`}
                    onClick={() => goToSlide(index)} aria-label={`${index + 1}번 이미지`} aria-current={index === currentIndex ? 'true' : undefined} />
                ))}
              </div>
              <div className="slider-controls">
                <button type="button" className="slider-button" onClick={() => setAutoPlay(value => !value)}
                  aria-label={autoPlay ? '자동 슬라이드 일시정지' : '자동 슬라이드 재생'}>{autoPlay ? 'Ⅱ' : '▷'}</button>
                <button type="button" className="slider-button slider-button-prev" onClick={prevSlide} aria-label="이전 이미지">←</button>
                <button type="button" className="slider-button slider-button-next" onClick={nextSlide} aria-label="다음 이미지">→</button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="section projects-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">말랑뮤즈의 프로젝트</h2>
              <p className="section-subtitle">지역의 이야기와 아이디어로 새로운 경험들을 만들어갑니다.</p>
            </div>
            <Link to="/projects" className="section-more">전체 프로젝트 <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="preview-cards">
            {displayedProjects.map(project => {
              const storagePath = project.storage?.paths?.[0];
              const projectImage = (storagePath ? projectImageMap[storagePath] : null) || project.image;
              return (
                <article key={project.id} className="preview-card card">
                  <Link to={`/projects/${project.id}`} className="preview-img" aria-label={project.title}>
                    {projectImage ? <img src={projectImage} alt="" loading="lazy" />
                      : <div className="preview-img-loading">이미지를 준비 중입니다.</div>}
                  </Link>
                  <div className="card-body">
                    {project.number && <span className="project-index">PROJECT {project.number}</span>}
                    <h3 className="card-title">{project.title}</h3>
                    <p className="card-text">{project.description}</p>
                    <Link to={`/projects/${project.id}`} className="project-detail-button">자세히 보기 <span aria-hidden="true">↗</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="youtube-section section">
        <div className="container youtube-container">
          <div className="section-header youtube-header">
            <div>
              <h2 className="section-title">영상으로 만나는 말랑뮤즈</h2>
              <p className="section-subtitle">말랑뮤즈의 작업과 이야기를 영상으로 만나보세요.</p>
            </div>
            <a href="https://www.youtube.com/@Bangmoon_bookstore" className="section-more" target="_blank" rel="noopener noreferrer">
              유튜브 채널 바로가기 <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="youtube-grid">
            {youtubeVideos.map(video => (
              <article key={video.id} className="youtube-card">
                <div className="youtube-video">
                  <iframe src={`https://www.youtube.com/embed/${video.id}`} title={video.title} loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
                </div>
                <div className="youtube-info"><h3>{video.title}</h3></div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default MainPage;
