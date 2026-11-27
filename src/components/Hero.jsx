import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Button } from './Button';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  SproutIcon,
} from './Icons';
import './Hero.css';

export function Hero({ onOpenAuth }) {
  const { t } = useLanguage();

  return (
    <section id="top" className="ot-hero">
      <div className="ot-hero__backdrop" aria-hidden="true" />
      <div className="container ot-hero__grid">
        <div className="ot-hero__content animate-fade-up">
          <div className="ot-hero__badge">
            <span className="ot-hero__badge-code">{t('hero.badgeCode')}</span>
            <span>{t('hero.badgeText')}</span>
          </div>

          <h1 className="ot-hero__title">
            {t('hero.titleLead')}{' '}
            <span className="ot-hero__title-accent">{t('hero.titleAccent')}</span>
          </h1>

          <p className="ot-hero__subtitle">{t('hero.subtitle')}</p>

          <div className="ot-hero__cta-row">
            <Button
              variant="emerald"
              size="lg"
              iconRight={<ArrowRightIcon />}
              onClick={() => onOpenAuth('register')}
            >
              {t('hero.ctaStart')}
            </Button>
            <Button variant="outline" size="lg" href="#journey">
              {t('hero.ctaJourney')}
            </Button>
          </div>

          <ul className="ot-hero__trust-list" aria-label="Platform highlights">
            <li>
              <CheckCircleIcon className="ot-hero__trust-icon" />
              <span>{t('hero.trust1')}</span>
            </li>
            <li>
              <CheckCircleIcon className="ot-hero__trust-icon" />
              <span>{t('hero.trust2')}</span>
            </li>
            <li>
              <CheckCircleIcon className="ot-hero__trust-icon" />
              <span>{t('hero.trust3')}</span>
            </li>
          </ul>
        </div>

        <div className="ot-hero__visual animate-fade-up-delay-1" aria-label="Sample batch verification preview">
          <div className="ot-passport">
            <div className="ot-passport__header">
              <div className="ot-passport__chip">
                <ShieldCheckIcon />
                <span>{t('hero.sampleVerifiedChip')}</span>
              </div>
              <span className="ot-passport__id">#OT-2026-8841</span>
            </div>

            <div className="ot-passport__crop">
              <div className="ot-passport__crop-icon" aria-hidden="true">
                <SproutIcon />
              </div>
              <div>
                <h2 className="ot-passport__crop-name">{t('hero.sampleCropName')}</h2>
                <p className="ot-passport__crop-meta">{t('hero.sampleCropMeta')}</p>
              </div>
            </div>

            <div className="ot-passport__checks">
              <div className="ot-passport__check-row">
                <span>{t('hero.checkLicenseLabel')}</span>
                <strong className="is-good">{t('hero.checkLicenseVal')}</strong>
              </div>
              <div className="ot-passport__check-row">
                <span>{t('hero.checkYieldLabel')}</span>
                <strong className="is-good">{t('hero.checkYieldVal')}</strong>
              </div>
              <div className="ot-passport__check-row">
                <span>{t('hero.checkAlertsLabel')}</span>
                <strong className="is-good">{t('hero.checkAlertsVal')}</strong>
              </div>
            </div>

            <div className="ot-passport__footer">
              <div className="ot-passport__qr-box" aria-hidden="true">
                <QrCodeIcon className="ot-passport__qr-svg" />
                <span className="ot-passport__scan-line" />
              </div>
              <div className="ot-passport__score">
                <span className="ot-passport__score-label">{t('hero.trustScoreLabel')}</span>
                <div className="ot-passport__score-value">
                  99.4<span>/100</span>
                </div>
                <span className="ot-passport__score-sub">{t('hero.trustScoreSub')}</span>
              </div>
            </div>
          </div>

          <div className="ot-hero__floating-pill animate-fade-up-delay-2">
            <span className="ot-hero__pulse" aria-hidden="true" />
            <span>{t('hero.floatingPill')}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
