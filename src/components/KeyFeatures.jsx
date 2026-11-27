import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { SectionHeader } from './SectionHeader';
import { FeatureIcon, ArrowRightIcon } from './Icons';
import { Button } from './Button';
import './KeyFeatures.css';

const FEATURE_ICONS = ['shield', 'alert', 'qr', 'sprout', 'truck', 'lock'];

export function KeyFeatures({ onOpenAuth }) {
  const { t } = useLanguage();
  const items = t('features.items');

  return (
    <section id="features" className="ot-features">
      <div className="container">
        <SectionHeader
          eyebrow={t('features.eyebrow')}
          title={t('features.title')}
          description={t('features.description')}
        />

        <div className="ot-features__grid">
          {Array.isArray(items) &&
            items.map((feature, index) => (
              <article key={feature.title} className="ot-feature-card">
                <div className="ot-feature-card__top">
                  <div className="ot-feature-card__icon" aria-hidden="true">
                    <FeatureIcon name={FEATURE_ICONS[index] || 'shield'} />
                  </div>
                  <span className="ot-feature-card__badge">{feature.badge}</span>
                </div>
                <h3 className="ot-feature-card__title">{feature.title}</h3>
                <p className="ot-feature-card__desc">{feature.description}</p>
              </article>
            ))}
        </div>

        <div className="ot-features__cta">
          <div className="ot-features__cta-text">
            <h3>{t('features.ctaTitle')}</h3>
            <p>{t('features.ctaSubtitle')}</p>
          </div>
          <div className="ot-features__cta-actions">
            <Button variant="outline" size="md" onClick={() => onOpenAuth('login')}>
              {t('features.ctaLogin')}
            </Button>
            <Button
              variant="emerald"
              size="md"
              iconRight={<ArrowRightIcon />}
              onClick={() => onOpenAuth('register')}
            >
              {t('features.ctaRegister')}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
