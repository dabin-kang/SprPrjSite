import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { magazineApi } from '../../api';
import './MagazinePage.css';

const PAGE_SIZE = 9;
const CATEGORIES = ['전체', '비즈니스', '일상', '아이디어'];
const COVER_COLORS = {
  비즈니스: '#b7bca0',
  일상: '#d8b671',
  아이디어: '#bd8d79',
};

function getErrorMessage(error, fallback) {
  if (typeof error === 'string') return error;
  return error?.response?.data?.message || error?.message || fallback;
}

function MagazinePage() {
  const [magazines, setMagazines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [years, setYears] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    magazineApi.getMagazines(page, PAGE_SIZE, category, year, month)
      .then((response) => {
        const data = response?.data;
        if (!Array.isArray(data?.magazines) || !Number.isFinite(data?.total)) {
          throw new Error('매거진 응답 형식이 올바르지 않습니다.');
        }
        if (active) {
          setMagazines(data.magazines);
          setTotal(data.total);
        }
      })
      .catch((requestError) => {
        if (active) {
          setMagazines([]);
          setTotal(0);
          setError(getErrorMessage(requestError, '매거진을 불러오지 못했습니다.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, category, year, month, retryCount]);

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory === '전체' ? '' : nextCategory);
    setPage(1);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  useEffect(() => {
    magazineApi.getPublishedYears()
      .then((response) => setYears(Array.isArray(response?.data) ? response.data : []))
      .catch(() => setYears([]));
  }, []);

  return (
    <div className="magazine-page">
      <header className="page-header">
        <div className="container">
          <h1>매거진</h1>
          <p>말랑뮤즈의 일상, 아이디어와 인사이트를 기록합니다.</p>
        </div>
      </header>

      <section className="section">
        <div className="container magazine-layout">
          <aside className="magazine-archive-filter" aria-label="매거진 연월 검색">
            <h2>날짜로 찾기</h2>
            <div className="archive-filter-group">
              <span className="archive-filter-label">연도</span>
              <div className="archive-filter-buttons">
                <button
                  type="button"
                  className={year === '' ? 'archive-filter-btn active' : 'archive-filter-btn'}
                  aria-pressed={year === ''}
                  onClick={() => { setYear(''); setPage(1); }}
                >
                  전체
                </button>
                {years.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={String(year) === String(item) ? 'archive-filter-btn active' : 'archive-filter-btn'}
                    aria-pressed={String(year) === String(item)}
                    onClick={() => { setYear(String(item)); setPage(1); }}
                  >
                    {item}년
                  </button>
                ))}
              </div>
            </div>
            <div className="archive-filter-group archive-month-group">
              <span className="archive-filter-label">월</span>
              <div className="archive-filter-buttons">
                <button
                  type="button"
                  className={month === '' ? 'archive-filter-btn active' : 'archive-filter-btn'}
                  aria-pressed={month === ''}
                  onClick={() => { setMonth(''); setPage(1); }}
                >
                  전체
                </button>
                {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={String(month) === String(item) ? 'archive-filter-btn active' : 'archive-filter-btn'}
                    aria-pressed={String(month) === String(item)}
                    onClick={() => { setMonth(String(item)); setPage(1); }}
                  >
                    {item}월
                  </button>
                ))}
              </div>
            </div>
            {(year || month) && (
              <button
                type="button"
                className="archive-reset-btn"
                onClick={() => { setYear(''); setMonth(''); setPage(1); }}
              >
                날짜 초기화
              </button>
            )}
          </aside>
          <div className="magazine-results">
          <div className="magazine-results-top">
          <div className="category-filter" role="group" aria-label="매거진 카테고리">
            {CATEGORIES.map((item) => {
              const active = (item === '전체' && !category) || category === item;
              return (
                <button
                  key={item}
                  type="button"
                  className={`cat-btn ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(item)}
                >
                  {item}
                </button>
              );
            })}
          </div>
          {!loading && !error && <span className="magazine-result-count" aria-live="polite">총 {total.toLocaleString()}편</span>}
          </div>

          {loading ? (
            <div className="spinner" role="status">매거진을 불러오는 중입니다.</div>
          ) : error ? (
            <div className="magazine-error" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn-secondary" onClick={() => setRetryCount((current) => current + 1)}>
                다시 시도
              </button>
            </div>
          ) : magazines.length === 0 ? (
            <p className="magazine-empty">{year || month || category ? "선택한 조건에 해당하는 매거진이 없습니다." : "등록된 매거진이 없습니다."}</p>
          ) : (
            <>
              <div className="magazines-grid">
                {magazines.map((magazine) => (
                  <Link
                    key={magazine.magazineId}
                    to={`/magazine/${magazine.magazineId}`}
                    className="mag-card card"
                  >
                    <div className="mag-thumbnail" style={{ backgroundColor: COVER_COLORS[magazine.category] || 'var(--ochre)' }}>
                      <div className="mag-cover-pattern" aria-hidden="true" />
                      {magazine.thumbnail && (
                        <img src={magazine.thumbnail} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />
                      )}
                    </div>
                    <div className="card-body">
                      <div className="mag-meta">
                        <span className="mag-category-badge">{magazine.category || '미분류'}</span>
                        <time dateTime={magazine.magazineDate || magazine.createdAt}>
                          {magazine.magazineDate || magazine.createdAt?.split('T')[0] || '날짜 미정'}
                        </time>
                      </div>
                      <h2 className="card-title">{magazine.title}</h2>
                      <div className="mag-card-bottom">
                        <span>조회 {magazine.viewCount?.toLocaleString() || 0}</span>
                        <span className="mag-read">읽기 <span aria-hidden="true">↗</span></span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="magazine-pagination" aria-label="매거진 페이지">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    이전
                  </button>
                  <span>{page} / {totalPages}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    다음
                  </button>
                </nav>
              )}
            </>
          )}
          </div>
        </div>
      </section>

    </div>
  );
}

export default MagazinePage;
