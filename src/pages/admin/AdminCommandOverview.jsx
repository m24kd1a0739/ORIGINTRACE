import React, { useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelector } from '../../components/LanguageSelector';
import { computeAdminOverviewStats } from '../../utils/adminAnalytics';
import { ShieldCheckIcon } from '../../components/Icons';
import '../farmer/FarmerOverview.css';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

function KpiSkeleton() {
  return (
    <div className="ot-f-kpi ot-skeleton" aria-hidden="true">
      <span className="ot-skeleton__line is-short" />
      <span className="ot-skeleton__line is-tall" />
    </div>
  );
}

export function AdminCommandOverview() {
  const { t, formatDate, formatNumber } = useLanguage();
  const {
    users,
    batches,
    alerts,
    auditLogs,
    loading,
    error,
    displayName,
    dataScope,
    setDataScope,
  } = useOutletContext();

  const scopedBatches = useMemo(
    () => batches.filter((b) => (dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo)),
    [batches, dataScope]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => (dataScope === 'demo' ? Boolean(a.isDemo) : !a.isDemo)),
    [alerts, dataScope]
  );

  const stats = useMemo(
    () =>
      computeAdminOverviewStats({
        users,
        batches: scopedBatches,
        alerts: scopedAlerts,
      }),
    [users, scopedBatches, scopedAlerts]
  );

  return (
    <div className="ot-f-overview animate-fade-up">
      <section className="ot-f-welcome">
        <div className="ot-f-welcome__copy">
          <span className="ot-f-welcome__eyebrow">
            <ShieldCheckIcon />
            <span>{t('admin.overviewEyebrow')}</span>
          </span>
          <h1 className="ot-f-welcome__title">{t('admin.welcome', { name: displayName })}</h1>
          <p className="ot-f-welcome__sub">{t('admin.overviewSub')}</p>
        </div>

        <div className="ot-f-welcome__actions">
          <Link to="/dashboard/admin/anomalies" className="ot-verify-emerald-btn">
            {t('admin.anomalyCenterBtn', { count: formatNumber(stats.pendingInvestigations) })}
          </Link>
          <Link to="/dashboard/admin/users" className="ot-verify-outline-btn">
            {t('admin.userMgmtBtn')}
          </Link>
          <Link to="/dashboard/admin/reports" className="ot-verify-outline-btn">
            {t('admin.exportReportsBtn')}
          </Link>
        </div>
      </section>

      {dataScope === 'demo' && (
        <div className="ot-alert ot-alert--warning" role="status">
          <strong>{t('admin.demoBannerTitle')}</strong> {t('admin.demoBannerText')}{' '}
          <button
            type="button"
            className="ot-auth-link-btn"
            onClick={() => setDataScope('production')}
          >
            {t('admin.switchToProd')}
          </button>
        </div>
      )}

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      {/* Stakeholder KPIs */}
      <section aria-label={t('admin.stakeholderHeading')}>
        <h2 className="ot-cmd-section-title">{t('admin.stakeholderHeading')}</h2>
        <div className="ot-f-kpis">
          {loading ? (
            <>
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
            </>
          ) : (
            <>
              <article className="ot-f-kpi ot-f-kpi--primary">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalUsers')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.totalUsers)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalUsersMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalFarmers')}</span>
                <strong className="ot-f-kpi__value is-emerald">
                  {formatNumber(stats.totalFarmers)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalFarmersMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalDistributors')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.totalDistributors)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalDistributorsMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalRetailers')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.totalRetailers)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalRetailersMeta')}</span>
              </article>
            </>
          )}
        </div>
      </section>

      {/* Supply-Chain Batch KPIs */}
      <section aria-label={t('admin.batchHeading')}>
        <h2 className="ot-cmd-section-title">{t('admin.batchHeading')}</h2>
        <div className="ot-f-kpis">
          {loading ? (
            <>
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
            </>
          ) : (
            <>
              <article className="ot-f-kpi ot-f-kpi--primary">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalBatches')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.totalBatches)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalBatchesMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiActiveBatches')}</span>
                <strong className="ot-f-kpi__value is-emerald">
                  {formatNumber(stats.activeBatches)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiActiveBatchesMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiCompletedBatches')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.completedBatches)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiCompletedBatchesMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiInTransitBatches')}</span>
                <strong className="ot-f-kpi__value is-amber">
                  {formatNumber(stats.inTransitBatches)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiInTransitBatchesMeta')}</span>
              </article>
            </>
          )}
        </div>
      </section>

      {/* Anomaly KPIs */}
      <section aria-label={t('admin.anomalyHeading')}>
        <h2 className="ot-cmd-section-title">{t('admin.anomalyHeading')}</h2>
        <div className="ot-f-kpis">
          {loading ? (
            <>
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
            </>
          ) : (
            <>
              <article className="ot-f-kpi ot-f-kpi--primary">
                <span className="ot-f-kpi__label">{t('admin.kpiTotalAnomalies')}</span>
                <strong className="ot-f-kpi__value">{formatNumber(stats.totalAnomalies)}</strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiTotalAnomaliesMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiCriticalAlerts')}</span>
                <strong className="ot-f-kpi__value" style={{ color: '#b91c1c' }}>
                  {formatNumber(stats.criticalAlerts)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiCriticalAlertsMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiPendingInv')}</span>
                <strong className="ot-f-kpi__value is-amber">
                  {formatNumber(stats.pendingInvestigations)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiPendingInvMeta')}</span>
              </article>
              <article className="ot-f-kpi">
                <span className="ot-f-kpi__label">{t('admin.kpiResolvedAlerts')}</span>
                <strong className="ot-f-kpi__value is-emerald">
                  {formatNumber(stats.resolvedAlerts)}
                </strong>
                <span className="ot-f-kpi__meta">{t('admin.kpiResolvedAlertsMeta')}</span>
              </article>
            </>
          )}
        </div>
      </section>

      {/* Recent Admin Audit Preview */}
      <section className="ot-f-card" aria-label={t('admin.recentAuditHeading')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('admin.recentAuditHeading')}</h2>
            <p>{t('admin.recentAuditSub')}</p>
          </div>
          <Link to="/dashboard/admin/audit" className="ot-f-panel__more">
            {t('admin.fullAuditBtn')}
          </Link>
        </div>

        {auditLogs.length === 0 ? (
          <div className="ot-f-empty">{t('admin.noAuditEntries')}</div>
        ) : (
          <ul className="ot-f-activity">
            {auditLogs.slice(0, 5).map((log) => (
              <li key={log.logId} className="ot-f-activity__item">
                <div className="ot-f-activity__left">
                  <span className="ot-f-activity__id">{log.targetType.toUpperCase()}</span>
                  <div>
                    <strong className="ot-f-activity__crop">{log.action}</strong>
                    <span className="ot-f-activity__meta">
                      {log.targetId} • {log.reason || '—'}
                    </span>
                  </div>
                </div>
                <div className="ot-f-activity__right">
                  <span className="ot-f-activity__time">
                    {log.adminName} • {formatDate(log.createdAt, true)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LanguageSelector variant="panel" />
    </div>
  );
}
