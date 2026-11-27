import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { AlertInvestigationModal } from '../../components/admin/AlertInvestigationModal';
import { PaginationBar } from '../../components/admin/PaginationBar';
import { AlertShieldIcon, SearchIcon, ShieldCheckIcon } from '../../components/Icons';
import { paginateItems } from '../../utils/adminAnalytics';
import { ANOMALY_CATEGORY_LABELS } from '../../utils/anomalyEngine';
import '../farmer/FarmerOverview.css';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

export function AdminOverview() {
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, alerts, loading, error, displayName, dataScope, setDataScope } =
    useOutletContext();

  const [searchBatchId, setSearchBatchId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [highPriorityOnly, setHighPriorityOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedAlert, setSelectedAlert] = useState(null);

  const scopedBatches = useMemo(
    () =>
      batches.filter((b) =>
        dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo
      ),
    [batches, dataScope]
  );

  const scopedAlerts = useMemo(
    () =>
      alerts.filter((a) =>
        dataScope === 'demo' ? Boolean(a.isDemo) : !a.isDemo
      ),
    [alerts, dataScope]
  );

  const batchRiskMap = useMemo(() => {
    const map = new Map();
    for (const b of scopedBatches) {
      map.set(b.batchId, {
        riskScore: Number(b.riskScore ?? 0),
        riskLevel: b.riskLevel || 'Low',
      });
    }
    return map;
  }, [scopedBatches]);

  const kpis = useMemo(() => {
    const totalBatches = scopedBatches.length;
    const totalAnomalies = scopedAlerts.length;
    const criticalAlerts = scopedAlerts.filter(
      (a) => a.severity === 'Critical' && a.resolutionStatus !== 'Resolved'
    ).length;
    const highRiskBatches = scopedBatches.filter((b) => Number(b.riskScore || 0) >= 55).length;
    const resolvedAlerts = scopedAlerts.filter((a) => a.resolutionStatus === 'Resolved').length;
    const pendingInvestigations = scopedAlerts.filter(
      (a) => a.resolutionStatus !== 'Resolved'
    ).length;

    return {
      totalBatches,
      totalAnomalies,
      criticalAlerts,
      highRiskBatches,
      resolvedAlerts,
      pendingInvestigations,
    };
  }, [scopedBatches, scopedAlerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchBatchId.trim().toLowerCase();
    return scopedAlerts.filter((a) => {
      const matchesQ =
        !q ||
        String(a.batchId || '').toLowerCase().includes(q) ||
        String(a.alertId || '').toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'All' || a.category === categoryFilter;
      const matchesSev = highPriorityOnly
        ? a.severity === 'Critical' || a.severity === 'High'
        : severityFilter === 'All' || a.severity === severityFilter;
      const matchesStatus = statusFilter === 'All' || a.resolutionStatus === statusFilter;
      return matchesQ && matchesCat && matchesSev && matchesStatus;
    });
  }, [scopedAlerts, searchBatchId, categoryFilter, severityFilter, statusFilter, highPriorityOnly]);

  const pagedAlerts = useMemo(() => paginateItems(filteredAlerts, page, 10), [filteredAlerts, page]);

  return (
    <div className="ot-f-overview animate-fade-up">
      <section className="ot-f-welcome">
        <div className="ot-f-welcome__copy">
          <span className="ot-f-welcome__eyebrow">
            <ShieldCheckIcon />
            <span>{t('admin.anomaliesEyebrow')}</span>
          </span>
          <h1 className="ot-f-welcome__title">{t('admin.anomaliesTitle')}</h1>
          <p className="ot-f-welcome__sub">
            {displayName} — {t('admin.anomaliesSub')}
          </p>
        </div>

        <div className="ot-f-welcome__actions">
          <Button
            variant={dataScope === 'production' ? 'emerald' : 'outline'}
            size="md"
            onClick={() => setDataScope('production')}
          >
            {t('common.productionRecords', {
              count: formatNumber(batches.filter((b) => !b.isDemo).length),
            })}
          </Button>
          <Button
            variant={dataScope === 'demo' ? 'emerald' : 'outline'}
            size="md"
            onClick={() => setDataScope('demo')}
          >
            {t('common.demoSandbox', {
              count: formatNumber(batches.filter((b) => Boolean(b.isDemo)).length),
            })}
          </Button>
          <Link to="/dashboard/admin/demo" className="ot-f-activity__btn">
            {t('admin.navDemo')} →
          </Link>
        </div>
      </section>

      {dataScope === 'demo' && (
        <div className="ot-alert ot-alert--warning" role="status">
          <strong>{t('admin.demoBannerTitle')}</strong> {t('admin.demoBannerText')}{' '}
          <code>ORG-2026-9001</code>–<code>9005</code>.
        </div>
      )}

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      {/* 6 Required KPI Cards */}
      <section className="ot-admin-kpis" aria-label={t('admin.anomalyHeading')}>
        <article className="ot-f-kpi ot-f-kpi--primary">
          <span className="ot-f-kpi__label">{t('admin.kpiTotalBatches')}</span>
          <strong className="ot-f-kpi__value">{loading ? '—' : formatNumber(kpis.totalBatches)}</strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiTotalAnomalies')}</span>
          <strong className="ot-f-kpi__value">{loading ? '—' : formatNumber(kpis.totalAnomalies)}</strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiCriticalAlerts')}</span>
          <strong className="ot-f-kpi__value" style={{ color: '#b91c1c' }}>
            {loading ? '—' : formatNumber(kpis.criticalAlerts)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.chartSeverity')} ({tEnum('severity', 'High')})</span>
          <strong className="ot-f-kpi__value is-amber">
            {loading ? '—' : formatNumber(kpis.highRiskBatches)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiResolvedAlerts')}</span>
          <strong className="ot-f-kpi__value is-emerald">
            {loading ? '—' : formatNumber(kpis.resolvedAlerts)}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">{t('admin.kpiPendingInv')}</span>
          <strong className="ot-f-kpi__value is-amber">
            {loading ? '—' : formatNumber(kpis.pendingInvestigations)}
          </strong>
        </article>
      </section>

      {/* Alerts Table with Search & Filters */}
      <section className="ot-f-card" aria-label={t('admin.anomaliesTitle')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('admin.anomaliesTitle')}</h2>
            <p>{t('admin.anomaliesSub')}</p>
          </div>
        </div>

        <div className="ot-admin-toolbar">
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              placeholder={t('admin.batchesSearchPlaceholder')}
              value={searchBatchId}
              onChange={(e) => {
                setSearchBatchId(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label={t('admin.chartAnomalyCat')}
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('common.all')}</option>
            {Object.entries(ANOMALY_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {tEnum('anomalyCategory', key, label)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('admin.chartSeverity')}
            value={severityFilter}
            disabled={highPriorityOnly}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('admin.allRiskLevels')}</option>
            <option value="Critical">{tEnum('severity', 'Critical')}</option>
            <option value="High">{tEnum('severity', 'High')}</option>
            <option value="Medium">{tEnum('severity', 'Medium')}</option>
            <option value="Low">{tEnum('severity', 'Low')}</option>
          </select>

          <select
            aria-label={t('farmer.allStatuses')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('farmer.allStatuses')}</option>
            <option value="Open">{tEnum('resolutionStatus', 'Open')}</option>
            <option value="Under Investigation">
              {tEnum('resolutionStatus', 'Under Investigation')}
            </option>
            <option value="Resolved">{tEnum('resolutionStatus', 'Resolved')}</option>
          </select>
        </div>

        <div style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
          <Button
            variant={highPriorityOnly ? 'emerald' : 'outline'}
            size="sm"
            onClick={() => {
              setHighPriorityOnly((prev) => !prev);
              setPage(1);
            }}
          >
            {highPriorityOnly ? t('admin.showingCriticalHigh') : t('admin.quickCriticalHigh')}
          </Button>
          <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
            {formatNumber(filteredAlerts.length)}
          </span>
        </div>

        {loading ? (
          <div className="ot-f-empty">{t('common.loading')}</div>
        ) : filteredAlerts.length === 0 ? (
          <div className="ot-f-empty">
            <AlertShieldIcon className="ot-f-empty__icon" />
            <h3>{t('admin.kpiTotalAnomalies')} (0)</h3>
            <p>{t('farmer.noMatchingDesc')}</p>
          </div>
        ) : (
          <>
            <div className="ot-f-table-wrap" style={{ display: 'block' }}>
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('farmer.colBatchId')}</th>
                    <th>{t('admin.chartAnomalyCat')}</th>
                    <th>{t('admin.chartSeverity')}</th>
                    <th>{t('admin.riskScoresTitle')}</th>
                    <th>{t('farmer.notesLabel')}</th>
                    <th>{t('farmer.colStatus')}</th>
                    <th>{t('farmer.colCreatedDate')}</th>
                    <th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedAlerts.items.map((alert) => {
                    const resClass =
                      alert.resolutionStatus === 'Resolved'
                        ? 'is-resolved'
                        : alert.resolutionStatus === 'Under Investigation'
                          ? 'is-under'
                          : '';
                    const riskInfo = batchRiskMap.get(alert.batchId);
                    return (
                      <tr key={alert.alertId}>
                        <td>
                          <span className="ot-f-batch-code">{alert.batchId}</span>
                          <div style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                            {alert.alertId}
                          </div>
                          {alert.isDemo && (
                            <div style={{ marginTop: '0.3rem' }}>
                              <span className="ot-demo-badge">DEMO</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{tEnum('anomalyCategory', alert.category, alert.categoryLabel)}</strong>
                        </td>
                        <td>
                          <span className={`ot-sev-pill is-${String(alert.severity).toLowerCase()}`}>
                            {tEnum('severity', alert.severity)}
                          </span>
                        </td>
                        <td>
                          {riskInfo ? (
                            <span className={`ot-risk-pill is-${riskInfo.riskLevel.toLowerCase()}`}>
                              {formatNumber(riskInfo.riskScore)}/100
                            </span>
                          ) : (
                            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                              —
                            </span>
                          )}
                        </td>
                        <td style={{ maxWidth: '300px', fontSize: '0.84rem' }}>
                          {alert.explanation}
                        </td>
                        <td>
                          <span className={`ot-res-pill ${resClass}`}>
                            {tEnum('resolutionStatus', alert.resolutionStatus)}
                          </span>
                        </td>
                        <td>{formatDate(alert.detectedAt, true)}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <Button
                              variant="emerald"
                              size="sm"
                              onClick={() => setSelectedAlert(alert)}
                            >
                              {t('admin.investigateBtn')}
                            </Button>
                            <Link
                              to={`/verify/${alert.batchId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ot-f-activity__btn"
                            >
                              {t('admin.verifyPageBtn')}
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={pagedAlerts.page}
              totalPages={pagedAlerts.totalPages}
              totalItems={pagedAlerts.totalItems}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      {/* Batch Risk Scores Overview */}
      <section className="ot-f-card" aria-label={t('admin.riskScoresTitle')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('admin.riskScoresTitle')}</h2>
            <p>{t('admin.riskScoresSub')}</p>
          </div>
        </div>

        {scopedBatches.length === 0 ? (
          <p className="ot-sc-empty">{t('farmer.noMatchingTitle')}</p>
        ) : (
          <div className="ot-f-table-wrap" style={{ display: 'block' }}>
            <table className="ot-f-table">
              <thead>
                <tr>
                  <th>{t('farmer.colBatchId')}</th>
                  <th>{t('farmer.colCrop')}</th>
                  <th>{t('admin.riskScoresTitle')}</th>
                  <th>{t('admin.chartSeverity')}</th>
                  <th>{t('farmer.notesLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {scopedBatches.map((b) => {
                  const score = Number(b.riskScore ?? 0);
                  const level = b.riskLevel || 'Low';
                  const reasons = Array.isArray(b.riskReasons) ? b.riskReasons : [];
                  return (
                    <tr key={b.batchId}>
                      <td>
                        <span className="ot-f-batch-code">{b.batchId}</span>
                      </td>
                      <td>
                        <strong>{b.cropName}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          {formatNumber(b.quantity)} {tEnum('units', b.unit)} •{' '}
                          {tEnum('stages', b.supplyChainStage, tEnum('status', b.status))}
                        </div>
                      </td>
                      <td>
                        <strong>{formatNumber(score)} / 100</strong>
                      </td>
                      <td>
                        <span className={`ot-risk-pill is-${level.toLowerCase()}`}>
                          {tEnum('severity', level)}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.83rem' }}>
                        {reasons.length === 0 ? '—' : reasons.join(' | ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AlertInvestigationModal
        alert={selectedAlert}
        isOpen={Boolean(selectedAlert)}
        onClose={() => setSelectedAlert(null)}
        adminName={displayName}
      />
    </div>
  );
}
