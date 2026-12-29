import React, { useState } from 'react';
import './AdminPage.css';
import DashboardTab from './DashboardTab';
import HomeBannerTab from './HomeBannerTab';
import HomeYoutubeTab from './HomeYoutubeTab';
import HomeProjectsTab from './HomeProjectsTab';
import EventsTab from './EventsTab';
import InquiriesTab from './InquiriesTab';
import MagazinesTab from './MagazinesTab';
import ProjectsTab from './ProjectsTab';
import CoverImagesTab from './CoverImagesTab';
import UsersTab from './UsersTab';

const HOME_TABS = [
  { key: 'home-banner', label: '메인 배너 관리', Component: HomeBannerTab },
  { key: 'home-youtube', label: '메인 유튜브 관리', Component: HomeYoutubeTab },
  { key: 'home-projects', label: '메인 프로젝트 관리', Component: HomeProjectsTab },
];

const NAV_ITEMS = [
  { key: 'dashboard', label: '대시보드', Component: DashboardTab },
  { key: 'home', label: '메인페이지 관리', children: HOME_TABS },
  { key: 'users', label: '회원 관리', Component: UsersTab },
  { key: 'events', label: '이벤트 관리', Component: EventsTab },
  { key: 'projects', label: '프로젝트 관리', Component: ProjectsTab },
  { key: 'cover-images', label: '월간이미지 관리', Component: CoverImagesTab },
  { key: 'inquiries', label: '문의 관리', Component: InquiriesTab },
  { key: 'magazines', label: '매거진 관리', Component: MagazinesTab },
];
const TABS = NAV_ITEMS.flatMap(item => item.children || [item]);

function AdminPage() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [homeExpanded, setHomeExpanded] = useState(true);
  const active = TABS.find((tab) => tab.key === activeTab);
  const ActiveTab = active.Component;
  const isHomeTab = HOME_TABS.some(tab => tab.key === activeTab);

  const renderTab = (tab, child = false) => (
    <button
      key={tab.key}
      type="button"
      className={`admin-nav-item ${child ? 'admin-nav-child' : ''} ${tab.key === 'dashboard' ? 'admin-nav-dashboard' : ''} ${activeTab === tab.key ? 'active' : ''}`}
      aria-current={activeTab === tab.key ? 'page' : undefined}
      onClick={() => setActiveTab(tab.key)}
    >
      <span>{tab.label}</span>
      <span className="admin-nav-arrow" aria-hidden="true">›</span>
    </button>
  );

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
          {NAV_ITEMS.map(item => item.children ? (
            <div className="admin-nav-group" key={item.key}>
              <button type="button" className={`admin-nav-item admin-nav-parent ${isHomeTab ? 'is-current' : ''}`}
                aria-expanded={homeExpanded} aria-controls="admin-home-submenu"
                onClick={() => setHomeExpanded(open => !open)}>
                <span>{item.label}</span>
                <span className="admin-nav-arrow admin-nav-chevron" aria-hidden="true">{homeExpanded ? '⌄' : '›'}</span>
              </button>
              <div className="admin-nav-submenu" id="admin-home-submenu" hidden={!homeExpanded}>
                {item.children.map(tab => renderTab(tab, true))}
              </div>
            </div>
          ) : renderTab(item))}
        </nav>
      </aside>

      <main className="admin-content">
        <header className="admin-topbar">
          <div>
            <p className="admin-breadcrumb">관리자 콘솔 <span>/</span> {isHomeTab && <>메인페이지 관리 <span>/</span> </>}{active.label}</p>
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
