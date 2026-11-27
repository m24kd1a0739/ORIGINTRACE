import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import './Logo.css';

export function Logo({ tone = 'light', showTagline = true, size = 'md' }) {
  const { t } = useLanguage();

  return (
    <Link
      to="/"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`ot-logo ot-logo--${tone} ot-logo--${size}`}
      aria-label={`ORIGINTRACE — ${t('common.tagline')}`}
    >
      <span className="ot-logo__mark" aria-hidden="true">
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="44" height="44" rx="12" className="ot-logo__bg" />
          <path
            d="M31.5 12.5C21 12.5 13 19.2 13 30c5.5 0 12.2-2.7 15.6-8.8 2.1-3.5 2.9-6.2 2.9-8.7Z"
            className="ot-logo__leaf"
          />
          <path
            d="M13 30c4.2-4.8 9-8.7 15.2-11.5"
            className="ot-logo__vein"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="31.5" cy="12.5" r="3" className="ot-logo__node" />
          <circle cx="13" cy="30" r="2.3" className="ot-logo__node-origin" />
        </svg>
      </span>
      <span className="ot-logo__text">
        <span className="ot-logo__name">
          ORIGIN<span>TRACE</span>
        </span>
        {showTagline && <span className="ot-logo__tagline">{t('common.tagline')}</span>}
      </span>
    </Link>
  );
}
