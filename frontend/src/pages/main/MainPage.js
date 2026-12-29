import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import './MainPage.css';

import { useSignedUrls } from '../../hooks/useSignedUrl';

import { homeProjectsApi, homeBannerApi, homeYoutubeApi } from '../../api';
import { DEFAULT_BANNER } from './homeBanner';
import HomeHero from './HomeHero';
import HomeYoutubeSection from './HomeYoutubeSection';
import { resolveHomeProjectView } from '../../utils/homeProjects';

function MainPage() {
  const [displayedProjects, setDisplayedProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState(false);

  useEffect(() => {
    let active = true;
    homeProjectsApi.getPublic().then(response => {
      if (active) setDisplayedProjects(resolveHomeProjectView(response?.data));
    }).catch(() => {
      // Do not restore old cards when a saved selection cannot be loaded.
      if (active) setProjectsError(true);
    }).finally(() => {
      if (active) setProjectsLoading(false);
    });
    return () => { active = false; };
  }, []);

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


  const [youtube, setYoutube] = useState(null);
  useEffect(() => {
    let active = true;
    homeYoutubeApi.getPublic().then(response => {
      const data = response?.data;
      if (active && typeof data?.title === 'string' && Array.isArray(data.videos)) setYoutube(data);
    }).catch(() => { /* Do not restore old videos during an outage: they may now be private. */ });
    return () => { active = false; };
  }, []);


  return (
    <div className="main-page">
      <HomeHero banner={banner} />

      {(projectsLoading || projectsError || displayedProjects.length > 0) && <section className="section projects-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">말랑뮤즈의 프로젝트</h2>
              <p className="section-subtitle">지역의 이야기와 아이디어로 새로운 경험들을 만들어갑니다.</p>
            </div>
            <Link to="/projects" className="section-more">전체 프로젝트 <span aria-hidden="true">↗</span></Link>
          </div>
          {projectsLoading && <p role="status">프로젝트를 불러오는 중입니다.</p>}
          {projectsError && <p role="status">메인 프로젝트를 불러오지 못했습니다. 전체 프로젝트에서 확인해 주세요.</p>}
          <div className="preview-cards">
            {displayedProjects.map(project => {
              const storagePath = project.storage?.paths?.[0];
              const projectImage = (storagePath ? projectImageMap[storagePath] : null) || project.image;
              return (
                <article key={project.id} className="preview-card card">
                  <Link to={project.link || `/projects/${project.id}`} className="preview-img" aria-label={project.title}>
                    {projectImage ? <img src={projectImage} alt="" loading="lazy" />
                      : <div className="preview-img-loading">이미지를 준비 중입니다.</div>}
                  </Link>
                  <div className="card-body">
                    {project.number && <span className="project-index">PROJECT {project.number}</span>}
                    <h3 className="card-title">{project.title}</h3>
                    <p className="card-text">{project.description}</p>
                    <Link to={project.link || `/projects/${project.id}`} className="project-detail-button">자세히 보기 <span aria-hidden="true">↗</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>}

      <HomeYoutubeSection settings={youtube} />
    </div>
  );
}

export default MainPage;
