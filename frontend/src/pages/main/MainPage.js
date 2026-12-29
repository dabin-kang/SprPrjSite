import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import './MainPage.css';

import { useSignedUrls } from '../../hooks/useSignedUrl';

import { projectApi, homeBannerApi } from '../../api';
import { DEFAULT_BANNER } from './homeBanner';
import HomeHero from './HomeHero';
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

  const [banner, setBanner] = useState(DEFAULT_BANNER);
  useEffect(() => {
    let active = true;
    homeBannerApi.getPublic().then(response => {
      const data = response?.data;
      if (active && typeof data?.title === 'string' && Array.isArray(data.slides)) setBanner(data);
    }).catch(() => { /* Preserve the existing home page during an API outage. */ });
    return () => { active = false; };
  }, []);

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
      <HomeHero banner={banner} />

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
