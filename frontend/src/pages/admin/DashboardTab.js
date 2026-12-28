import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api';
import { getErrorMessage } from './CmsShared';

const cards = [
  { key: 'totalUsers', label: '총 회원 수', color: '#686e50' },
  { key: 'totalEvents', label: '총 이벤트', color: '#b08c40' },
  { key: 'totalProjects', label: '총 프로젝트', color: '#765746' },
  { key: 'unansweredInquiries', label: '미답변 문의', color: '#9b402c' },
];

function DashboardTab() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminApi.getStats()
      .then((response) => {
        if (active) setStats(response?.data);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, '통계를 불러오지 못했습니다.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <div className="spinner" role="status">불러오는 중...</div>;
  if (error) return <div className="alert alert-error" role="alert">{error}</div>;

  return (
    <section>
      <div className="stats-cards">
        {cards.map((card) => (
          <article
            key={card.key}
            className="stat-card"
            style={{ borderLeftColor: card.color }}
          >
            <div className="stat-card-label">{card.label}</div>
            <div className="stat-card-value">{stats?.[card.key] ?? 0}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default DashboardTab;
