import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from './Logo';
import './Footer.css';

const FOOTER_LINKS = [
  { key: 'nav.about', href: '#about' },
  { key: 'nav.journey', href: '#journey' },
  { key: 'nav.howItWorks', href: '#how-it-works' },
  { key: 'nav.features', href: '#features' },
];

export function Footer({ onOpenAuth }) {
  const { t } = useLanguage();
  const stakeholders = t('footer.stakeholders');

  return (
    <footer className="ot-footer">
      <div className="container">
        <div className="ot-footer__grid">
          <div className="ot-footer__brand">
            <Logo tone="dark" size="lg" showTagline />
            <p className="ot-footer__summary">{t('footer.summary')}</p>
            <div className="ot-footer__pill">{t('footer.problemPill')}</div>
          </div>

          <div className="ot-footer__col">
            <h3 className="ot-footer__heading">{t('footer.colExplore')}</h3>
            <ul className="ot-footer__list">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{t(link.key)}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="ot-footer__col">
            <h3 className="ot-footer__heading">{t('footer.colStakeholders')}</h3>
            <ul className="ot-footer__list">
              {Array.isArray(stakeholders) &&
                stakeholders.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>

          <div className="ot-footer__col">
            <h3 className="ot-footer__heading">{t('footer.colAccess')}</h3>
            <ul className="ot-footer__list">
              <li>
                <button type="button" className="ot-footer__link-btn" onClick={() => onOpenAuth('login')}>
                  {t('footer.loginPortal')}
                </button>
              </li>
              <li>
                <button type="button" className="ot-footer__link-btn" onClick={() => onOpenAuth('register')}>
                  {t('footer.registerOrg')}
                </button>
              </li>
            </ul>
            <p className="ot-footer__stage-note">{t('footer.stageNote')}</p>
          </div>
        </div>

        <div className="ot-footer__bottom">
          <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
          <p>{t('footer.builtWith')}</p>
        </div>
      </div>
    </footer>
  );
}
