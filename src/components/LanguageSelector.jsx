import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { GlobeIcon, CheckCircleIcon } from './Icons';
import './LanguageSelector.css';

export function LanguageSelector({ variant = 'compact', showLabel = false }) {
  const { language, langConfig, supportedLanguages, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (variant === 'panel') {
    return (
      <div className="ot-lang-panel" role="group" aria-label={t('common.selectLanguage')}>
        <div className="ot-lang-panel__head">
          <GlobeIcon />
          <div>
            <strong>{t('common.language')}</strong>
            <span>{t('common.selectLanguage')}</span>
          </div>
        </div>
        <div className="ot-lang-panel__grid">
          {supportedLanguages.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                lang={item.htmlLang}
                aria-pressed={active}
                className={`ot-lang-panel__btn ${active ? 'is-active' : ''}`}
                onClick={() => setLanguage(item.code)}
              >
                <span className="ot-lang-panel__native">{item.nativeName}</span>
                <span className="ot-lang-panel__eng">{item.englishName}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={`ot-lang ot-lang--${variant}`}>
      <button
        type="button"
        className="ot-lang__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('common.selectLanguage')}: ${langConfig.nativeName}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <GlobeIcon className="ot-lang__icon" aria-hidden="true" />
        {showLabel && <span className="ot-lang__prefix">{t('common.language')}:</span>}
        <span className="ot-lang__current" lang={langConfig.htmlLang}>
          {langConfig.nativeName}
        </span>
        <span className="ot-lang__caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <ul
          className="ot-lang__menu"
          role="listbox"
          aria-label={t('common.selectLanguage')}
        >
          {supportedLanguages.map((item) => {
            const active = item.code === language;
            return (
              <li key={item.code} role="option" aria-selected={active}>
                <button
                  type="button"
                  lang={item.htmlLang}
                  className={`ot-lang__option ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    setLanguage(item.code);
                    setOpen(false);
                  }}
                >
                  <span className="ot-lang__option-badge" aria-hidden="true">
                    {item.shortBadge}
                  </span>
                  <span className="ot-lang__option-names">
                    <strong>{item.nativeName}</strong>
                    <small>{item.englishName}</small>
                  </span>
                  {active && <CheckCircleIcon className="ot-lang__check" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
