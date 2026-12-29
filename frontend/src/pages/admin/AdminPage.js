import React, { useState } from 'react';
import './AdminPage.css';
import DashboardTab from './DashboardTab';
import HomeBannerTab from './HomeBannerTab';
import HomeYoutubeTab from './HomeYoutubeTab';
import EventsTab from './EventsTab';
import InquiriesTab from './InquiriesTab';
import MagazinesTab from './MagazinesTab';
import ProjectsTab from './ProjectsTab';
import CoverImagesTab from './CoverImagesTab';
import UsersTab from './UsersTab';

const TABS = [
  { key: 'dashboard', label: '대시보드', Component: DashboardTab },
  { key: 'home-banner', label: '메인 배너 관리', Component: HomeBannerTab },
  { key: 'home-youtube', label: '메인 유튜브 관리', Component: HomeYoutubeTab },
  { key: 'users', label: '회원 관리', Component: UsersTab },
  { key: 'events', label: '이벤트 관리', Component: EventsTab },
  { key: 'projects', label: '프로젝트 관리', Component: ProjectsTab },
  { key: 'cover-images', label: '월간이미지 관리', Component: CoverImagesTab },
  { key: 'inquiries', label: '문의 관리', Component: InquiriesTab },
  { key: 'magazines', label: '매거진 관리', Component: MagazinesTab },
];

function AdminPage() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const active = TABS.find((tab) => tab.key === activeTab);
  const ActiveTab = active.Component;

  return (
    <div className="admin-page">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">M</span>
          <span className="admin-brand-copy">
            <strong>말랑뮤즈</strong>
            <small>관리자</small>
          </span>
        </div>
        <nav className="admin-nav" aria-label="관리자 메뉴">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`admin-nav-item ${activeTab === tab.key ? 'active' : ''}`}
              aria-current={activeTab === tab.key ? 'page' : undefined}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="admin-nav-arrow" aria-hidden="true">›</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="admin-content">
        <header className="admin-topbar">
          <div>
            <p className="admin-breadcrumb">관리자 콘솔 <span>/</span> {active.label}</p>
            <h1>{active.label}</h1>
          </div>
          <div className="admin-profile">
            <span className="admin-profile-avatar">관</span>
            <span>
              <strong>관리자</strong>
            </span>
          </div>
        </header>
        <div className="admin-body">
          <ActiveTab />
        </div>
      </main>
    </div>
  );
}

export default AdminPage;
