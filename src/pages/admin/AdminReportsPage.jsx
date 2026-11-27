import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { FileTextIcon } from '../../components/Icons';
import { getBatchReportBundle } from '../../services/adminService';
import { mapFirestoreError } from '../../services/farmerService';
import { exportToCsv } from '../../utils/csvExport';
import { formatFirestoreDate } from '../../utils/farmerValidation';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

export function AdminReportsPage() {
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, alerts, dataScope } = useOutletContext();
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [bundle, setBundle] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState('');

  const scopedBatches = useMemo(
    () => batches.filter((b) => (dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo)),
    [batches, dataScope]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => (dataScope === 'demo' ? Boolean(a.isDemo) : !a.isDemo)),
    [alerts, dataScope]
  );

  const handleLoadBatchReport = async (batchId) => {
    setSelectedBatchId(batchId);
    setReportError('');
    if (!batchId) {
      setBundle(null);
      return;
    }

    setLoadingReport(true);
    try {
      const data = await getBatchReportBundle(batchId);
      if (!data) {
        setReportError(`Batch ${batchId} was not found in Firestore.`);
        setBundle(null);
      } else {
        setBundle(data);
      }
    } catch (err) {
      setReportError(mapFirestoreError(err, t));
    } finally {
      setLoadingReport(false);
    }
  };

  const handleExportAllBatchesCsv = () => {
    const headers = [
      'Batch ID',
      'Crop Name',
      'Crop Category',
      'Farmer Name',
      'Original Quantity',
      'Current Available Quantity',
      'Unit',
      'Supply-Chain Stage',
      'Traceability Status',
      'Risk Score',
      'Risk Level',
      'Certification Name',
      'Certification ID',
      'Farm Location',
      'Created At',
    ];
    const rows = scopedBatches.map((b) => [
      b.batchId,
      b.cropName || 'Unavailable',
      b.cropCategory || 'Unavailable',
      b.farmerName || 'Unavailable',
      b.quantity ?? 0,
      b.availableQtyForDispatch ?? b.retailerReceivedQty ?? b.distributorReceivedQty ?? b.quantity ?? 0,
      b.unit || 'kg',
      b.supplyChainStage || b.status || 'Batch Created',
      b.status || 'Active',
      Number(b.riskScore ?? 0),
      b.riskLevel || 'Low',
      b.certificationName || 'Not provided',
      b.certificationId || 'Not provided',
      b.farmLocation || 'Unavailable',
      formatFirestoreDate(b.createdAt, true),
    ]);
    exportToCsv(`origintrace-batches-${dataScope}.csv`, headers, rows);
  };

  const handleExportAllAlertsCsv = () => {
    const headers = [
      'Alert ID',
      'Batch ID',
      'Category',
      'Severity',
      'Resolution Status',
      'Explanation',
      'Reviewed By',
      'Resolution Notes',
      'Detected At',
    ];
    const rows = scopedAlerts.map((a) => [
      a.alertId,
      a.batchId,
      a.categoryLabel || a.category,
      a.severity,
      a.resolutionStatus,
      a.explanation,
      a.reviewedBy || 'Pending review',
      a.resolutionNotes || 'No resolution notes recorded',
      formatFirestoreDate(a.detectedAt, true),
    ]);
    exportToCsv(`origintrace-anomalies-${dataScope}.csv`, headers, rows);
  };

  const handleExportSingleBatchCsv = () => {
    if (!bundle?.batch) return;
    const b = bundle.batch;
    const headers = ['Section', 'Timestamp / Actor', 'Field / Event Type', 'Details / Values'];
    const rows = [
      ['Batch Summary', b.farmerName || 'Farmer', 'Batch ID / Crop', `${b.batchId} — ${b.cropName || 'Unavailable'}`],
      ['Batch Summary', formatFirestoreDate(b.createdAt, true), 'Original vs Available Quantity', `${b.quantity ?? 0} ${b.unit || 'kg'} original / ${b.availableQtyForDispatch ?? b.retailerReceivedQty ?? b.distributorReceivedQty ?? b.quantity ?? 0} ${b.unit || 'kg'} available`],
      ['Batch Summary', b.supplyChainStage || b.status, 'Traceability Risk Score', `${Number(b.riskScore ?? 0)}/100 (${b.riskLevel || 'Low'})`],
      ['Certification', b.farmingMethod || 'Unavailable', 'Certification Name / ID', `${b.certificationName || 'Not provided'} / ${b.certificationId || 'Not provided'}`],
    ];

    for (const ev of bundle.events) {
      rows.push([
        'Supply-Chain Event',
        `${formatFirestoreDate(ev.eventTimestamp || ev.createdAt, true)} (${ev.responsibleUserName || ev.actorName || ev.responsibleRole || 'Actor'})`,
        ev.eventType,
        `Qty: ${ev.quantity ?? 'N/A'} ${b.unit || 'kg'} | Location: ${ev.location || 'Unavailable'} | Notes: ${ev.notes || 'None'}`,
      ]);
    }
    for (const d of bundle.discrepancies) {
      rows.push([
        'Quantity Reconciliation',
        formatFirestoreDate(d.createdAt, true),
        d.stage || 'Transfer',
        `Expected: ${d.expectedQuantity ?? 'N/A'} | Actual: ${d.actualQuantity ?? 'N/A'} | Diff: ${d.difference ?? 0}`,
      ]);
    }
    for (const a of bundle.alerts) {
      rows.push([
        'Anomaly & Investigation',
        formatFirestoreDate(a.detectedAt, true),
        `${a.categoryLabel || a.category} (${a.severity})`,
        `Status: ${a.resolutionStatus} | Notes: ${a.resolutionNotes || 'Pending'} | ${a.explanation}`,
      ]);
    }

    exportToCsv(`origintrace-report-${b.batchId}.csv`, headers, rows);
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.reportsEyebrow')}</span>
          <h1 className="ot-f-page__title">
            {t('admin.reportsTitle')} (
            {dataScope === 'demo'
              ? t('common.demoSandbox', { count: formatNumber(scopedBatches.length) })
              : t('common.productionRecords', { count: formatNumber(scopedBatches.length) })}
            )
          </h1>
          <p className="ot-f-page__sub">{t('admin.reportsSub')}</p>
        </div>

        <div className="ot-f-welcome__actions">
          <Button variant="outline" size="md" onClick={handleExportAllBatchesCsv} disabled={scopedBatches.length === 0}>
            {t('admin.exportBatchesCsv')}
          </Button>
          <Button variant="outline" size="md" onClick={handleExportAllAlertsCsv} disabled={scopedAlerts.length === 0}>
            {t('admin.exportAlertsCsv')}
          </Button>
        </div>
      </div>

      <section className="ot-f-card">
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('admin.reportsTitle')}</h2>
            <p>{t('admin.reportsSub')}</p>
          </div>
          {bundle?.batch && (
            <Button variant="emerald" size="md" onClick={handleExportSingleBatchCsv}>
              {t('admin.downloadBatchCsv')}
            </Button>
          )}
        </div>

        <div className="ot-admin-toolbar" style={{ gridTemplateColumns: '1fr' }}>
          <select
            aria-label={t('distributor.selectBatchLabel')}
            className="ot-f-select"
            value={selectedBatchId}
            onChange={(e) => handleLoadBatchReport(e.target.value)}
          >
            <option value="">
              -- {t('farmer.colBatchId')} ({formatNumber(scopedBatches.length)}) --
            </option>
            {scopedBatches.map((b) => (
              <option key={b.batchId} value={b.batchId}>
                {b.batchId} — {b.cropName} ({b.farmerName || t('common.unavailable')})
              </option>
            ))}
          </select>
        </div>

        {reportError && (
          <div className="ot-alert ot-alert--error" role="alert">
            {reportError}
          </div>
        )}

        {loadingReport ? (
          <div className="ot-f-empty">{t('common.loading')}</div>
        ) : !bundle ? (
          <div className="ot-f-empty">
            <FileTextIcon className="ot-f-empty__icon" />
            <h3>{t('distributor.selectBatchLabel')}</h3>
            <p>{t('admin.reportsSub')}</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.25rem' }}>
            {/* 1. Batch Summary & Certification */}
            <div className="ot-sc-qty-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
              <div className="ot-sc-qty-cell">
                <span>{t('farmer.colBatchId')}</span>
                <strong>{bundle.batch.batchId}</strong>
                <small>
                  {bundle.batch.cropName} ({tEnum('cropCategories', bundle.batch.cropCategory)})
                </small>
              </div>
              <div className="ot-sc-qty-cell">
                <span>{t('supplyChain.reconciliationTitle')}</span>
                <strong>
                  {formatNumber(
                    bundle.batch.availableQtyForDispatch ??
                      bundle.batch.retailerReceivedQty ??
                      bundle.batch.distributorReceivedQty ??
                      bundle.batch.quantity ??
                      0
                  )}{' '}
                  / {formatNumber(bundle.batch.quantity ?? 0)}{' '}
                  {tEnum('units', bundle.batch.unit || 'kg')}
                </strong>
                <small>{t('farmer.colQuantity')}</small>
              </div>
              <div className="ot-sc-qty-cell">
                <span>{t('admin.riskScoresTitle')}</span>
                <strong>
                  {formatNumber(bundle.batch.riskScore ?? 0)}/100 (
                  {tEnum('severity', bundle.batch.riskLevel || 'Low')})
                </strong>
                <small>
                  {tEnum('stages', bundle.batch.supplyChainStage, tEnum('status', bundle.batch.status))}
                </small>
              </div>
              <div className="ot-sc-qty-cell">
                <span>{t('farmer.certNameLabel')}</span>
                <strong>{bundle.batch.certificationName || t('common.notProvided')}</strong>
                <small>
                  {bundle.batch.certificationId || t('common.notProvided')} •{' '}
                  {tEnum('farmingMethods', bundle.batch.farmingMethod)}
                </small>
              </div>
            </div>

            {/* 2. Supply-Chain History */}
            <div>
              <h3 className="ot-cmd-section-title">
                {t('supplyChain.timelineTitle')} ({formatNumber(bundle.events.length)})
              </h3>
              {bundle.events.length === 0 ? (
                <p className="ot-sc-empty">{t('supplyChain.emptyTimeline')}</p>
              ) : (
                <div className="ot-f-table-wrap" style={{ display: 'block' }}>
                  <table className="ot-f-table">
                    <thead>
                      <tr>
                        <th>{t('verify.currentStageLabel')}</th>
                        <th>{t('auth.fullNameLabel')}</th>
                        <th>{t('farmer.colQuantity')}</th>
                        <th>{t('farmer.farmLocationLabel')}</th>
                        <th>{t('farmer.colCreatedDate')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bundle.events.map((ev) => (
                        <tr key={ev.eventId || `${ev.eventType}-${ev.eventTimestamp || ev.createdAt}`}>
                          <td><strong>{tEnum('stages', ev.eventType, ev.eventType)}</strong></td>
                          <td>{ev.responsibleUserName || ev.actorName || ev.responsibleRole || t('common.unavailable')}</td>
                          <td>
                            {ev.quantity !== undefined
                              ? `${formatNumber(ev.quantity)} ${tEnum('units', bundle.batch.unit || 'kg')}`
                              : t('common.unavailable')}
                          </td>
                          <td>{ev.location || t('common.unavailable')}</td>
                          <td>{formatDate(ev.eventTimestamp || ev.createdAt, true)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 3. Quantity Discrepancies */}
            <div>
              <h3 className="ot-cmd-section-title">
                {t('supplyChain.reconciliationTitle')} ({formatNumber(bundle.discrepancies.length)})
              </h3>
              {bundle.discrepancies.length === 0 ? (
                <p className="ot-sc-empty">{t('supplyChain.quantitiesReconciled')}</p>
              ) : (
                <div className="ot-f-table-wrap" style={{ display: 'block' }}>
                  <table className="ot-f-table">
                    <thead>
                      <tr>
                        <th>{t('verify.currentStageLabel')}</th>
                        <th>{t('farmer.colQuantity')}</th>
                        <th>{t('distributor.receivedQtyLabel')}</th>
                        <th>{t('supplyChain.discrepancyCount', { count: '' })}</th>
                        <th>{t('farmer.colCreatedDate')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bundle.discrepancies.map((d) => (
                        <tr key={d.id}>
                          <td>{tEnum('stages', d.stage, d.stage)}</td>
                          <td>{d.expectedQuantity ?? t('common.unavailable')}</td>
                          <td>{d.actualQuantity ?? t('common.unavailable')}</td>
                          <td>{d.difference ?? 0}</td>
                          <td>{formatDate(d.createdAt, true)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 4. Anomaly Summary & Investigation Status */}
            <div>
              <h3 className="ot-cmd-section-title">
                {t('admin.anomalyHeading')} ({formatNumber(bundle.alerts.length)})
              </h3>
              {bundle.alerts.length === 0 ? (
                <p className="ot-sc-empty">{t('farmer.noMatchingTitle')}</p>
              ) : (
                <div className="ot-f-table-wrap" style={{ display: 'block' }}>
                  <table className="ot-f-table">
                    <thead>
                      <tr>
                        <th>{t('farmer.colBatchId')}</th>
                        <th>{t('admin.chartAnomalyCat')}</th>
                        <th>{t('admin.chartSeverity')}</th>
                        <th>{t('farmer.colStatus')}</th>
                        <th>{t('farmer.notesLabel')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bundle.alerts.map((a) => (
                        <tr key={a.alertId}>
                          <td><span className="ot-f-batch-code">{a.alertId}</span></td>
                          <td>{tEnum('anomalyCategory', a.category, a.categoryLabel)}</td>
                          <td>{tEnum('severity', a.severity)}</td>
                          <td>{tEnum('resolutionStatus', a.resolutionStatus)}</td>
                          <td style={{ fontSize: '0.84rem' }}>
                            {a.resolutionNotes || t('common.notProvided')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
