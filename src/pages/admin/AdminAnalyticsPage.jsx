import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { computeAnalyticsSeries } from '../../utils/adminAnalytics';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

const DATE_RANGES = [
  { key: '7d', labelKey: 'admin.range7d' },
  { key: '30d', labelKey: 'admin.range30d' },
  { key: '90d', labelKey: 'admin.range90d' },
  { key: 'all', labelKey: 'admin.rangeAll' },
];

function EmptyChartState({ message }) {
  return (
    <div className="ot-sc-empty" style={{ padding: '1.25rem 0.5rem' }}>
      {message}
    </div>
  );
}

function BatchesTimelineChart({ series }) {
  if (!series || series.length === 0) {
    return <EmptyChartState message="No batch creation records found in this date range." />;
  }

  const maxCount = Math.max(...series.map((d) => d.count), 1);
  const width = Math.max(460, series.length * 64);
  const height = 190;
  const plotHeight = 130;
  const baseLineY = 152;
  const barWidth = 34;

  return (
    <div className="ot-chart-svg-wrap">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Batches created over time bar chart"
      >
        <line
          x1="24"
          y1={baseLineY}
          x2={width - 16}
          y2={baseLineY}
          stroke="#d1e3da"
          strokeWidth="1.5"
        />
        {series.map((pt, idx) => {
          const barH = Math.max(6, Math.round((pt.count / maxCount) * plotHeight));
          const x = 36 + idx * 62;
          const y = baseLineY - barH;
          return (
            <g key={pt.date}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="6"
                fill="url(#otEmeraldGrad)"
              />
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#0b3b28"
              >
                {pt.count}
              </text>
              <text
                x={x + barWidth / 2}
                y={baseLineY + 18}
                textAnchor="middle"
                fontSize="10"
                fill="#4d6b5d"
              >
                {pt.date.slice(5)}
              </text>
            </g>
          );
        })}
        <defs>
          <linearGradient id="otEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#0f4c36" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function HorizontalBarCard({ title, rows, emptyMessage, showPercent = true, formatNumber }) {
  return (
    <section className="ot-f-card">
      <h2 className="ot-cmd-section-title" style={{ marginBottom: '1rem' }}>
        {title}
      </h2>
      {!rows || rows.length === 0 ? (
        <EmptyChartState message={emptyMessage} />
      ) : (
        <div className="ot-bar-list">
          {rows.map((row) => (
            <div key={row.key || row.label}>
              <div className="ot-bar-row__top">
                <span>{row.label}</span>
                <strong>
                  {formatNumber ? formatNumber(row.count) : row.count}
                  {showPercent ? ` (${formatNumber ? formatNumber(row.pct) : row.pct}%)` : ''}
                </strong>
              </div>
              <div className="ot-bar-track">
                <div className="ot-bar-fill" style={{ width: `${row.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminAnalyticsPage() {
  const { t, formatNumber } = useLanguage();
  const { users, batches, alerts, discrepancies, loading, error, dataScope } = useOutletContext();
  const [rangeKey, setRangeKey] = useState('all');

  const scopedBatches = useMemo(
    () => batches.filter((b) => (dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo)),
    [batches, dataScope]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => (dataScope === 'demo' ? Boolean(a.isDemo) : !a.isDemo)),
    [alerts, dataScope]
  );

  const scopedDiscrepancies = useMemo(
    () => discrepancies.filter((d) => (dataScope === 'demo' ? Boolean(d.isDemo) : !d.isDemo)),
    [discrepancies, dataScope]
  );

  const analytics = useMemo(
    () =>
      computeAnalyticsSeries({
        users,
        batches: scopedBatches,
        alerts: scopedAlerts,
        discrepancies: scopedDiscrepancies,
        rangeKey,
      }),
    [users, scopedBatches, scopedAlerts, scopedDiscrepancies, rangeKey]
  );

  const discMaxVariance = useMemo(
    () => Math.max(...analytics.discrepancyTrends.map((d) => d.totalAbsVariance), 1),
    [analytics.discrepancyTrends]
  );

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.analyticsEyebrow')}</span>
          <h1 className="ot-f-page__title">
            {t('admin.analyticsTitle')} (
            {dataScope === 'demo'
              ? t('common.demoSandbox', { count: formatNumber(scopedBatches.length) })
              : t('common.productionRecords', { count: formatNumber(scopedBatches.length) })}
            )
          </h1>
          <p className="ot-f-page__sub">{t('admin.analyticsSub')}</p>
        </div>

        <div className="ot-date-pills" role="group" aria-label={t('admin.analyticsTitle')}>
          {DATE_RANGES.map((r) => (
            <Button
              key={r.key}
              variant={rangeKey === r.key ? 'emerald' : 'outline'}
              size="sm"
              onClick={() => setRangeKey(r.key)}
            >
              {t(r.labelKey)}
            </Button>
          ))}
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="ot-f-kpis" style={{ marginBottom: '0.25rem' }}>
        <article className="ot-f-kpi ot-f-kpi--primary">
          <span className="ot-f-kpi__label">{t('admin.kpiTotalBatches')}</span>
          <strong className="ot-f-kpi__value">
            {loading ? '—' : formatNumber(analytics.counts.batches)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiTotalAnomalies')}</span>
          <strong className="ot-f-kpi__value">
            {loading ? '—' : formatNumber(analytics.counts.alerts)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.chartDiscrepancies')}</span>
          <strong className="ot-f-kpi__value is-amber">
            {loading ? '—' : formatNumber(analytics.counts.discrepancies)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiTotalUsers')}</span>
          <strong className="ot-f-kpi__value is-emerald">
            {loading ? '—' : formatNumber(analytics.counts.users)}
          </strong>
        </article>
      </div>

      <section className="ot-f-card">
        <h2 className="ot-cmd-section-title" style={{ marginBottom: '0.75rem' }}>
          {t('admin.chartBatchesTime')}
        </h2>
        <BatchesTimelineChart series={analytics.batchesOverTime} />
      </section>

      <div className="ot-analytics-grid">
        <HorizontalBarCard
          title={t('admin.chartCropCat')}
          rows={analytics.cropCategoryDistribution}
          emptyMessage={t('farmer.noMatchingTitle')}
          formatNumber={formatNumber}
        />

        <HorizontalBarCard
          title={t('admin.chartStage')}
          rows={analytics.stageDistribution}
          emptyMessage={t('farmer.noMatchingTitle')}
          formatNumber={formatNumber}
        />

        <HorizontalBarCard
          title={t('admin.chartAnomalyCat')}
          rows={analytics.anomalyCategoryDistribution}
          emptyMessage={t('farmer.noMatchingTitle')}
          formatNumber={formatNumber}
        />

        <HorizontalBarCard
          title={t('admin.chartSeverity')}
          rows={analytics.severityDistribution}
          emptyMessage={t('farmer.noMatchingTitle')}
          formatNumber={formatNumber}
        />

        <HorizontalBarCard
          title={t('admin.chartUserRole')}
          rows={analytics.userRoleDistribution}
          emptyMessage={t('farmer.noMatchingTitle')}
          formatNumber={formatNumber}
        />

        <section className="ot-f-card">
          <h2 className="ot-cmd-section-title" style={{ marginBottom: '1rem' }}>
            {t('admin.chartDiscrepancies')}
          </h2>
          {analytics.discrepancyTrends.length === 0 ? (
            <EmptyChartState message={t('farmer.noMatchingTitle')} />
          ) : (
            <div className="ot-bar-list">
              {analytics.discrepancyTrends.map((row) => {
                const pct = Math.max(
                  8,
                  Math.round((row.totalAbsVariance / discMaxVariance) * 100)
                );
                return (
                  <div key={row.date}>
                    <div className="ot-bar-row__top">
                      <span>{row.date}</span>
                      <strong>
                        {formatNumber(row.count)} • {formatNumber(row.totalAbsVariance)}{' '}
                        {t('common.kg')}
                      </strong>
                    </div>
                    <div className="ot-bar-track">
                      <div className="ot-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
