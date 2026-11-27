import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../Logo';
import { LanguageSelector } from '../LanguageSelector';
import { ArrowLeftIcon, CheckCircleIcon, ShieldCheckIcon } from '../Icons';
import './AuthLayout.css';

export function AuthLayout({ badge, title, subtitle, children }) {
  const { t } = useLanguage();

  return (
    <div className="ot-auth-page">
      <aside className="ot-auth-page__aside">
        <div className="ot-auth-page__aside-top">
          <Logo tone="dark" size="lg" showTagline />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <LanguageSelector variant="left" />
            <Link to="/" className="ot-auth-page__back">
              <ArrowLeftIcon />
              <span>{t('common.backToHome')}</span>
            </Link>
          </div>
        </div>

        <div className="ot-auth-page__aside-body">
          <div className="ot-auth-page__ag-pill">
            <ShieldCheckIcon />
            <span>{t('auth.agPill')}</span>
          </div>
          <h2 className="ot-auth-page__aside-title">{t('auth.asideTitle')}</h2>
          <p className="ot-auth-page__aside-copy">{t('auth.asideCopy')}</p>

          <ul className="ot-auth-page__assurances">
            <li>
              <CheckCircleIcon />
              <span>{t('auth.assurance1')}</span>
            </li>
            <li>
              <CheckCircleIcon />
              <span>{t('auth.assurance2')}</span>
            </li>
            <li>
              <CheckCircleIcon />
              <span>{t('auth.assurance3')}</span>
            </li>
          </ul>
        </div>

        <p className="ot-auth-page__aside-foot">
          {t('common.brandName')} — {t('common.tagline')}
        </p>
      </aside>

      <main className="ot-auth-page__main">
        <div className="ot-auth-page__mobile-bar">
          <Logo tone="light" size="sm" showTagline />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LanguageSelector variant="compact" />
            <Link to="/" className="ot-auth-page__mobile-back">
              <ArrowLeftIcon />
              <span>{t('common.home')}</span>
            </Link>
          </div>
        </div>

        <div className="ot-auth-card animate-fade-up">
          <div className="ot-auth-card__header">
            <span className="ot-auth-card__badge">{badge || t('auth.layoutBadge')}</span>
            <h1 className="ot-auth-card__title">{title}</h1>
            {subtitle && <p className="ot-auth-card__subtitle">{subtitle}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
