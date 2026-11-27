import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { SectionHeader } from './SectionHeader';
import { AlertShieldIcon, ShieldCheckIcon } from './Icons';
import './About.css';

export function About() {
  const { t } = useLanguage();
  const metrics = t('about.metrics');

  return (
    <section id="about" className="ot-about">
      <div className="container">
        <div className="ot-about__layout">
          <div className="ot-about__story">
            <SectionHeader
              align="left"
              eyebrow={t('about.eyebrow')}
              title={t('about.title')}
              description={t('about.description')}
            />

            <div className="ot-about__cards">
              <article className="ot-about__callout ot-about__callout--risk">
                <div className="ot-about__callout-icon" aria-hidden="true">
                  <AlertShieldIcon />
                </div>
                <div>
                  <h3>{t('about.riskTitle')}</h3>
                  <p>{t('about.riskDesc')}</p>
                </div>
              </article>

              <article className="ot-about__callout ot-about__callout--solution">
                <div className="ot-about__callout-icon" aria-hidden="true">
                  <ShieldCheckIcon />
                </div>
                <div>
                  <h3>{t('about.solutionTitle')}</h3>
                  <p>{t('about.solutionDesc')}</p>
                </div>
              </article>
            </div>
          </div>

          <div className="ot-about__metrics" aria-label="Platform key metrics">
            {Array.isArray(metrics) &&
              metrics.map((metric) => (
                <div key={metric.label} className="ot-about__metric-card">
                  <span className="ot-about__metric-value">{metric.value}</span>
                  <h3 className="ot-about__metric-label">{metric.label}</h3>
                  <p className="ot-about__metric-detail">{metric.detail}</p>
                </div>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}
