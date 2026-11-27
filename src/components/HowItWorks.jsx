import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { SectionHeader } from './SectionHeader';
import './HowItWorks.css';

export function HowItWorks() {
  const { t } = useLanguage();
  const steps = t('howItWorks.steps');

  return (
    <section id="how-it-works" className="ot-how">
      <div className="container">
        <SectionHeader
          eyebrow={t('howItWorks.eyebrow')}
          title={t('howItWorks.title')}
          description={t('howItWorks.description')}
          theme="dark"
        />

        <ol className="ot-how__grid">
          {Array.isArray(steps) &&
            steps.map((item) => (
              <li key={item.step} className="ot-how__card">
                <div className="ot-how__card-top">
                  <span className="ot-how__num">{item.step}</span>
                  <span className="ot-how__tag">{item.tag}</span>
                </div>
                <h3 className="ot-how__title">{item.title}</h3>
                <p className="ot-how__desc">{item.description}</p>
              </li>
            ))}
        </ol>
      </div>
    </section>
  );
}
