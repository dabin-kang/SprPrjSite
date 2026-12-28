import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">말랑뮤즈</Link>
          <p className="footer-copyright">© 2024 Sprevn. All rights reserved.</p>
        </div>
        <nav className="footer-links" aria-label="하단 메뉴">
          <Link to="/about">소개</Link>
          <Link to="/projects">프로젝트</Link>
          <Link to="/magazine">매거진</Link>
          <Link to="/inquiry">문의하기</Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
