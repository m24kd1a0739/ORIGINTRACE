import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getDashboardPathForRole } from '../utils/roles';
import { Logo } from './Logo';
import { Button } from './Button';
import { LanguageSelector } from './LanguageSelector';
import { MenuIcon, CloseIcon } from './Icons';
import './Navbar.css';

const SECTION_LINKS = [
  { key: 'nav.about', href: '#about' },
  { key: 'nav.journey', href: '#journey' },
  { key: 'nav.howItWorks', href: '#how-it-works' },
  { key: 'nav.features', href: '#features' },
];

export function Navbar({ onOpenAuth }) {
  const { isAuthenticated, role, logout } = useAuth();
  const { t, tEnum } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState('#about');
  const mobileMenuRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleLinkClick = (href) => {
    setActiveHref(href);
    setMenuOpen(false);
  };

  const handleAuthClick = (mode) => {
    setMenuOpen(false);
    onOpenAuth(mode);
  };

  const handleDashboardClick = () => {
    setMenuOpen(false);
    navigate(getDashboardPathForRole(role));
  };

  const handleLogoutClick = async () => {
    setMenuOpen(false);
    await logout();
  };

  const localizedRole = tEnum('roles', role);

  return (
    <header className={`ot-navbar ${scrolled ? 'ot-navbar--scrolled' : ''}`}>
      <div className="container ot-navbar__inner">
        <Logo size="md" showTagline />

        <nav className="ot-navbar__nav" aria-label="Primary">
          <ul className="ot-navbar__links">
            {SECTION_LINKS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="ot-navbar__link"
                  aria-current={activeHref === item.href ? 'page' : undefined}
                  onClick={() => handleLinkClick(item.href)}
                >
                  {t(item.key)}
                </a>
              </li>
            ))}
            <li>
              <Link to="/scan" className="ot-navbar__link">
                {t('nav.scanQr')}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="ot-navbar__actions">
          <LanguageSelector variant="compact" />
          {isAuthenticated ? (
            <>
              <Button variant="ghost" size="sm" onClick={handleLogoutClick}>
                {t('common.logout')}
              </Button>
              <Button variant="primary" size="sm" onClick={handleDashboardClick}>
                {t('nav.dashboardRole', { role: localizedRole })}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => handleAuthClick('login')}>
                {t('common.login')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => handleAuthClick('register')}>
                {t('common.register')}
              </Button>
            </>
          )}
        </div>

        <div className="ot-navbar__mobile-controls">
          <LanguageSelector variant="compact" />
          <button
            type="button"
            className="ot-navbar__toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? t('nav.closeNav') : t('nav.openNav')}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
            <span className="ot-navbar__toggle-text">{t('common.menu')}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={mobileMenuRef}
          className="ot-navbar__mobile"
          role="region"
          aria-label="Mobile Navigation"
        >
          <ul className="ot-navbar__mobile-links">
            {SECTION_LINKS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="ot-navbar__mobile-link"
                  aria-current={activeHref === item.href ? 'page' : undefined}
                  onClick={() => handleLinkClick(item.href)}
                >
                  {t(item.key)}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/scan"
                className="ot-navbar__mobile-link"
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.scanQr')}
              </Link>
            </li>
          </ul>
          <div className="ot-navbar__mobile-actions">
            {isAuthenticated ? (
              <>
                <Button
                  variant="outline"
                  size="md"
                  className="ot-btn--full"
                  onClick={handleLogoutClick}
                >
                  {t('common.logout')}
                </Button>
                <Button
                  variant="emerald"
                  size="md"
                  className="ot-btn--full"
                  onClick={handleDashboardClick}
                >
                  {t('nav.dashboardRole', { role: localizedRole })}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="md"
                  className="ot-btn--full"
                  onClick={() => handleAuthClick('login')}
                >
                  {t('common.login')}
                </Button>
                <Button
                  variant="emerald"
                  size="md"
                  className="ot-btn--full"
                  onClick={() => handleAuthClick('register')}
                >
                  {t('common.register')}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
