import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { SectionHeader } from './SectionHeader';
import { FeatureIcon, CheckCircleIcon } from './Icons';
import './JourneyIllustration.css';

const STAGE_ICONS = ['sprout', 'shield', 'truck', 'alert', 'qr'];

export function JourneyIllustration() {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const stages = t('journey.stages');
  const safeStages = Array.isArray(stages) ? stages : [];
  const activeStage = safeStages[activeIndex] || safeStages[0] || {};

  return (
    <section id="journey" className="ot-journey">
      <div className="container">
        <SectionHeader
          eyebrow={t('journey.eyebrow')}
          title={t('journey.title')}
          description={t('journey.description')}
        />

        <div className="ot-journey__board">
          <div className="ot-journey__scene" aria-hidden="true">
            <svg
              viewBox="0 0 1100 220"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="ot-journey__svg"
            >
              <path
                d="M0 175C140 135 280 135 420 172C580 212 760 128 930 156C1010 169 1060 162 1100 150V220H0V175Z"
                fill="#E6F4EC"
              />
              <path
                d="M0 192C190 166 370 198 560 174C740 151 920 184 1100 168V220H0V192Z"
                fill="#D4ECDD"
              />
              <g transform="translate(45, 76)">
                <circle cx="28" cy="48" r="22" fill="#10B981" opacity="0.22" />
                <circle cx="28" cy="48" r="14" fill="#059669" />
                <rect x="25" y="60" width="6" height="22" rx="3" fill="#0D2B1D" />
                <path d="M58 55L86 34L114 55V84H58V55Z" fill="#0D2B1D" />
                <path d="M52 57L86 30L120 57" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
                <rect x="78" y="62" width="16" height="22" rx="3" fill="#ECFDF5" />
              </g>
              <path
                d="M175 130 C 310 55, 430 175, 550 112 C 675 48, 800 165, 935 108"
                stroke="#10B981"
                strokeWidth="3.5"
                strokeDasharray="8 8"
                strokeLinecap="round"
              />
              {[175, 362, 550, 742, 935].map((cx, idx) => {
                const cyList = [130, 108, 112, 112, 108];
                const isSelected = idx === activeIndex;
                return (
                  <g key={cx}>
                    {isSelected && (
                      <circle cx={cx} cy={cyList[idx]} r="18" fill="#10B981" opacity="0.22" />
                    )}
                    <circle
                      cx={cx}
                      cy={cyList[idx]}
                      r={isSelected ? 10 : 7}
                      fill={isSelected ? '#059669' : '#FFFFFF'}
                      stroke="#0D2B1D"
                      strokeWidth="3"
                    />
                  </g>
                );
              })}
              <g transform="translate(955, 68)">
                <path d="M10 48L46 20L82 48V88H10V48Z" fill="#FFFFFF" stroke="#0D2B1D" strokeWidth="3" />
                <path d="M4 50L46 16L88 50" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
                <circle cx="46" cy="58" r="14" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
                <path d="M40 58L44 62L53 53" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </svg>
          </div>

          <div className="ot-journey__nodes" role="tablist" aria-label="Supply-chain stages">
            {safeStages.map((stage, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`ot-journey__node ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(index)}
                >
                  <span className="ot-journey__node-top">
                    <span className="ot-journey__step">{stage.step}</span>
                    <span className="ot-journey__node-icon">
                      <FeatureIcon name={STAGE_ICONS[index] || 'sprout'} />
                    </span>
                  </span>
                  <span className="ot-journey__node-actor">{stage.actor}</span>
                  <span className="ot-journey__node-title">{stage.title}</span>
                </button>
              );
            })}
          </div>

          <div className="ot-journey__detail" role="tabpanel" aria-live="polite">
            <div className="ot-journey__detail-main">
              <span className="ot-journey__detail-badge">
                <CheckCircleIcon />
                <span>
                  {activeStage.step}: {activeStage.status}
                </span>
              </span>
              <h3 className="ot-journey__detail-title">
                {activeStage.actor} — {activeStage.title}
              </h3>
              <p className="ot-journey__detail-desc">{activeStage.summary}</p>
            </div>
            <div className="ot-journey__detail-record">
              <span className="ot-journey__record-label">{t('journey.sampleRecordLabel')}</span>
              <code className="ot-journey__record-code">{activeStage.recordSample}</code>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
