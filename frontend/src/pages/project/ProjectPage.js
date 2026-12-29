
import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import './ProjectPage.css';

import { useSignedUrls } from '../../hooks/useSignedUrl.js';
import { projectApi } from '../../api';
import { fetchPublicProjectRows, mergeProjectList, projectPageOf, projectPageNumbers } from '../../utils/projectPagination';

import ChangwonBiennale from './data/ChangwonBiennale.js';
import BulmosanGoods from './data/BulmosanGoods.js';

// 기존 정적 프로젝트
const staticProjects = [
  {
    ...ChangwonBiennale,
    number: '01',
  },
  {
    ...BulmosanGoods,
    number: '02',
  },
  {
    id: 'lantern-project',
    number: '03',
    title: '인터넷 소원연등',
    description: '인터넷 소원연등 프로젝트',
    image: null,
    storage: {
      bucket: 'spr_sg',
      paths: [
        '56PPlbSdz0Xk59Mfsl_EVBYcBWxDHmjokGB7k676N07ISlHbCSgOnkth7u12Ww8yZWg2qwUteIxt3qDutv5s-RgGpCacRDPMzb2Ud3fWmYyPohpUJqHjxShq3ny3I4QDvm7kqRUThxtlbJq28zEA10GhNbq1vqtu_nFKSnrft8fUNdvJIOcMSq5ZjNuLCDVW.jpg',
      ],
    },
    link: '/lantern',
  },
];

function ProjectPage() {
  const [dbProjects, setDbProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const listTop = useRef(null);

  // 공개 프로젝트 조회: 정적/DB 프로젝트 모두 같은 페이지네이션에 포함
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchPublicProjectRows(projectApi.getProjects, () => active)
      .then(rows => {
        if (!active) return;
        setDbProjects(rows.map(item => ({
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
        })));
      })
      .catch(() => {
        if (active) {
          setDbProjects([]);
          setError('일부 프로젝트를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const projects = mergeProjectList(staticProjects, dbProjects);
  const requestedPage = searchParams.get('page');
  const { page, totalPages, items: visibleProjects, offset } = projectPageOf(projects, requestedPage);

  // Refresh/back navigation retains the page. Invalid or out-of-range links
  // settle on the closest valid page without adding a history entry.
  useEffect(() => {
    if (loading || error || requestedPage === null || requestedPage === String(page)) return;
    const next = new URLSearchParams(searchParams);
    next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [loading, error, requestedPage, page, searchParams, setSearchParams]);

  const goToPage = (nextPage) => {
    if (nextPage === page || nextPage < 1 || nextPage > totalPages) return;
    const next = new URLSearchParams(searchParams);
    if (nextPage === 1) next.delete('page');
    else next.set('page', String(nextPage));
    setSearchParams(next);
    listTop.current?.focus({ preventScroll: true });
    listTop.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  };

  // Only resolve thumbnails for the four cards currently visible.
  const storagePaths = (loading ? [] : visibleProjects).flatMap(project => project.storage?.paths || []);

  const signedUrls = useSignedUrls(storagePaths);

  // 이미지 경로와 실제 URL 연결
  const signedUrlMap = signedUrls.reduce((map, item) => {
    if (item?.path && item?.signedUrl) {
      map[item.path] = item.signedUrl;
    }

    return map;
  }, {});

  return (
    <main className="projects-page">

      <section className="page-header">
        <div className="container">
          <h1>프로젝트</h1>
          <p>지역의 이야기와 공간을 바탕으로 만든 다양한 프로젝트.</p>
        </div>
      </section>

      {loading ? (
        <p className="project-loading" role="status">프로젝트를 불러오는 중입니다.</p>
      ) : (
        <>
          {error && (
            <div className="project-list-error container" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRetry(n => n + 1)}>다시 시도</button>
            </div>
          )}
          <div className="project-list-summary container" ref={listTop} tabIndex={-1} aria-live="polite">
            <span>총 {projects.length.toLocaleString()}개 프로젝트</span>
            <span>{offset + 1}–{offset + visibleProjects.length} / {projects.length}개</span>
          </div>
          <section className="projects-grid container" aria-label="프로젝트 목록">
            {visibleProjects.map((project) => {
              const storagePath =
                project.storage?.paths?.[0];

              const imageSrc = storagePath
                ? signedUrlMap[storagePath]
                : project.image;

              return (
                <Link
                  key={project.id}
                  to={project.link || `/projects/${project.id}`}
                  className="proj-card"
                >
                  <div className="proj-thumbnail">

                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt={project.title}
                        loading="lazy"
                      />
                    ) : (
                      <div className="proj-thumbnail-loading">
                        <span>이미지를 준비 중입니다.</span>
                      </div>
                    )}

                    {project.number && <span className="proj-num">{String(project.number).padStart(2, '0')}</span>}

                  </div>

                  <div className="proj-card-body">
                    <h2>{project.title}</h2>

                    <p>{project.description}</p>

                    <span className="project-more">
                      프로젝트 보기 ↗
                    </span>
                  </div>
                </Link>
              );
            })}
          </section>
          {totalPages > 1 && (
            <nav className="project-pagination container" aria-label="프로젝트 페이지 이동">
              <button type="button" className="project-page-button project-page-direction" disabled={page === 1}
                onClick={() => goToPage(page - 1)} aria-label="이전 페이지">← 이전</button>
              <div className="project-page-numbers">
                {projectPageNumbers(page, totalPages).map(number =>
                  typeof number === 'number' ? (
                    <button type="button" key={number} className="project-page-button"
                      aria-label={`${number} 페이지`} aria-current={number === page ? 'page' : undefined}
                      onClick={() => goToPage(number)}>{number}</button>
                  ) : <span className="project-page-gap" key={number} aria-hidden="true">…</span>
                )}
              </div>
              <button type="button" className="project-page-button project-page-direction" disabled={page === totalPages}
                onClick={() => goToPage(page + 1)} aria-label="다음 페이지">다음 →</button>
            </nav>
          )}
        </>
      )}

    </main>
  );
}

export default ProjectPage;
