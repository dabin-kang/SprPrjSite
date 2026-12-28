import React from "react";
import { Link } from "react-router-dom";
import "./about.css";

function AboutPage() {
  return (
    <div className="about-page">
      <header className="page-header">
        <div className="container">
          <h1>소개</h1>
          <p>말랑뮤즈의 포트폴리오 사이트입니다.</p>
        </div>
      </header>
      <div className="container about-content">
        <div className="about-paper">
          <h2>만들고 싶은 것들을<br />만들고 기록합니다.</h2>
          <p>지역의 이야기와 아이디어를 새로운 경험으로 만들어가는 말랑뮤즈의 활동을 만나보세요.</p>
          <div className="about-actions">
            <Link to="/projects" className="btn btn-primary">프로젝트 둘러보기</Link>
            <Link to="/magazine" className="btn btn-secondary">매거진 읽기</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AboutPage;
